-- =====================================================================
-- Várias contas demo por plano: Free 1, Pro 3, Max (e admin) 5. A primeira continua em demo_accounts, como sempre.
-- As demais ficam em demo_extra; a chave delas é o id da própria conexão, então demo_get/demo_put/demo_active servem às duas.
-- =====================================================================
create table if not exists public.demo_extra (conn_id uuid primary key references public.broker_connections(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade,
  state jsonb not null, version int not null default 1, active boolean not null default false, updated_at timestamptz not null default now());
create index if not exists demo_extra_user on public.demo_extra(user_id); create index if not exists demo_extra_active on public.demo_extra(updated_at) where active;
alter table public.demo_extra enable row level security; revoke all on public.demo_extra from anon, authenticated;

create or replace function public._demo_max(uid uuid) returns int language sql stable security definer set search_path = public as $$
  select case when public.is_admin(uid) then 5 else case public.current_plan(uid) when 'max' then 5 when 'pro' then 3 else 1 end end $$;
revoke execute on function public._demo_max(uuid) from public, anon, authenticated;

-- A primeira conta: agora só mexe nela (key_hint DEMO), mesmo que existam outras.
create or replace function public.demo_enable(secret text, p_key_enc text, p_secret_enc text, p_state jsonb) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); cid uuid; bal numeric := (p_state->>'balance')::numeric;
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not (bal >= 10 and bal <= 10000000) then raise exception 'invalid_balance' using errcode = '22023'; end if;
  select id into cid from public.broker_connections where user_id = uid and exchange = 'demo' and key_hint = 'DEMO';
  if cid is null then
    insert into public.broker_connections (user_id, exchange, env, label, key_hint, key_enc, secret_enc, permissions, can_trade, ip_restricted, last_checked_at, trading_enabled, max_order_risk_usd, max_orders_day, max_leverage)
    values (uid, 'demo', 'live', 'Conta demo', 'DEMO', p_key_enc, p_secret_enc, '{"read":true,"futuresTrade":true,"withdraw":false}'::jsonb, true, false, now(), true, least(100000, greatest(1, bal)), 200, 50)
    returning id into cid;
  else
    update public.broker_connections set status = 'active', last_error = null, key_enc = p_key_enc, secret_enc = p_secret_enc, max_order_risk_usd = least(100000, greatest(1, bal)) where id = cid;
  end if;
  update public.trade_bots set status = 'stopped', stop_reason = 'Conta demo reiniciada.', stopped_at = now() where connection_id = cid and status <> 'stopped';
  insert into public.demo_accounts (user_id, state, version, active) values (uid, p_state, 1, false)
    on conflict (user_id) do update set state = excluded.state, version = public.demo_accounts.version + 1, active = false, updated_at = now();
  return cid;
end $$;

-- Cria outra conta demo. O id vem do servidor porque a chave cifrada precisa dele. O limite é do plano e conferido aqui.
create or replace function public.demo_add(secret text, p_id uuid, p_label text, p_key_enc text, p_secret_enc text, p_state jsonb) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); bal numeric := (p_state->>'balance')::numeric; n int; h text;
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not (bal >= 10 and bal <= 10000000) then raise exception 'invalid_balance' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('demo_add:' || uid::text));
  select count(*) into n from public.broker_connections where user_id = uid and exchange = 'demo';
  if n = 0 then raise exception 'main_first' using errcode = '22023'; end if;
  if n >= public._demo_max(uid) then raise exception 'demo_limit' using errcode = '22023'; end if;
  select 'DEMO' || i into h from generate_series(2, 9) i where not exists (select 1 from public.broker_connections c where c.user_id = uid and c.exchange = 'demo' and c.key_hint = 'DEMO' || i) order by i limit 1;
  insert into public.broker_connections (id, user_id, exchange, env, label, key_hint, key_enc, secret_enc, permissions, can_trade, ip_restricted, last_checked_at, trading_enabled, max_order_risk_usd, max_orders_day, max_leverage)
  values (p_id, uid, 'demo', 'live', coalesce(nullif(left(btrim(p_label), 24), ''), 'Conta demo ' || right(h, 1)), h, p_key_enc, p_secret_enc, '{"read":true,"futuresTrade":true,"withdraw":false}'::jsonb, true, false, now(), true, least(100000, greatest(1, bal)), 200, 50);
  insert into public.demo_extra (conn_id, user_id, state) values (p_id, uid, p_state);
  return p_id;
end $$;
-- Reinicia uma conta extra.
create or replace function public.demo_extra_reset(secret text, p_id uuid, p_state jsonb) returns boolean language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); bal numeric := (p_state->>'balance')::numeric; n int;
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not (bal >= 10 and bal <= 10000000) then raise exception 'invalid_balance' using errcode = '22023'; end if;
  update public.demo_extra set state = p_state, version = version + 1, active = false, updated_at = now() where conn_id = p_id and user_id = uid; get diagnostics n = row_count; if n = 0 then return false; end if;
  update public.broker_connections set status = 'active', last_error = null, max_order_risk_usd = least(100000, greatest(1, bal)) where id = p_id and user_id = uid;
  update public.trade_bots set status = 'stopped', stop_reason = 'Conta demo reiniciada.', stopped_at = now() where connection_id = p_id and status <> 'stopped';
  return true;
end $$;

-- "Tem algo aberto": cripto, ordens e, agora, CFD/Forex (um livro por mercado).
create or replace function public._demo_open(s jsonb) returns boolean language sql immutable set search_path = public as $$
  select jsonb_array_length(coalesce(s->'positions','[]')) > 0 or exists (select 1 from jsonb_array_elements(coalesce(s->'orders','[]')) o where o->>'status' = 'new')
    or exists (select 1 from jsonb_each(coalesce(s->'cfd'->'mk','{}')) k where jsonb_array_length(coalesce(k.value->'positions','[]')) > 0 or jsonb_array_length(coalesce(k.value->'orders','[]')) > 0) $$;
create or replace function public.demo_get(secret text, p_user uuid) returns table (state jsonb, version int) language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); return query select d.state, d.version from public.demo_accounts d where d.user_id = p_user union all select e.state, e.version from public.demo_extra e where e.conn_id = p_user limit 1; end $$;
create or replace function public.demo_put(secret text, p_user uuid, p_version int, p_state jsonb) returns boolean language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  perform public._billing_auth(secret);
  update public.demo_accounts d set state = p_state, version = d.version + 1, updated_at = now(), active = public._demo_open(p_state) where d.user_id = p_user and d.version = p_version; get diagnostics n = row_count; if n = 1 then return true; end if;
  update public.demo_extra e set state = p_state, version = e.version + 1, updated_at = now(), active = public._demo_open(p_state) where e.conn_id = p_user and e.version = p_version; get diagnostics n = row_count; return n = 1;
end $$;
create or replace function public.demo_active(secret text) returns setof uuid language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); return query select x.k from (select user_id k, updated_at u from public.demo_accounts where active union all select conn_id, updated_at from public.demo_extra where active) x order by x.u limit 500; end $$;
-- De quem é a conta (para avisar a pessoa certa).
create or replace function public.demo_owner(secret text, p_key uuid) returns uuid language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); return coalesce((select user_id from public.demo_extra where conn_id = p_key), p_key); end $$;

-- As demos não gastam as 5 vagas de corretora de verdade.
create or replace function public.broker_save(secret text, p_exchange text, p_label text, p_key_hint text, p_key_enc text, p_secret_enc text, p_permissions jsonb, p_can_trade boolean, p_ip_restricted boolean, p_env text default 'live')
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); cid uuid;
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if (p_permissions->>'withdraw')::boolean is true then raise exception 'withdraw_enabled' using errcode = '22023'; end if;
  if coalesce(p_env, 'live') not in ('live','testnet') then raise exception 'invalid_env' using errcode = '22023'; end if;
  if (select count(*) from public.broker_connections where user_id = uid and exchange <> 'demo') >= 5 then raise exception 'too_many_connections' using errcode = '22023'; end if;
  insert into public.broker_connections (user_id, exchange, env, label, key_hint, key_enc, secret_enc, permissions, can_trade, ip_restricted, last_checked_at)
  values (uid, p_exchange, coalesce(p_env, 'live'), left(coalesce(p_label, ''), 60), p_key_hint, p_key_enc, p_secret_enc, coalesce(p_permissions, '{}'::jsonb), coalesce(p_can_trade, false), coalesce(p_ip_restricted, false), now())
  on conflict (user_id, exchange, env, key_hint) do update set key_enc = excluded.key_enc, secret_enc = excluded.secret_enc, permissions = excluded.permissions,
    can_trade = excluded.can_trade, ip_restricted = excluded.ip_restricted, status = 'active', last_error = null, last_checked_at = now(), label = excluded.label, trading_enabled = false
  returning id into cid;
  return cid;
end $$;

revoke execute on function public.demo_add(text, uuid, text, text, text, jsonb), public.demo_extra_reset(text, uuid, jsonb), public.demo_owner(text, uuid), public._demo_open(jsonb) from public, anon, authenticated;
grant execute on function public.demo_add(text, uuid, text, text, text, jsonb), public.demo_extra_reset(text, uuid, jsonb) to authenticated;
grant execute on function public.demo_owner(text, uuid) to anon, authenticated;
