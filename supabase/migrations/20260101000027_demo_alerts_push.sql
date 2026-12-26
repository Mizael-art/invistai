-- =====================================================================
-- Conta DEMO (troca de conta igual à corretora), alertas de preço, notificações de trade e push no celular.
-- =====================================================================
-- 1) A conta demo é uma "conexão" da própria TRADEON (exchange = 'demo'), sem chave de corretora; o estado fica em demo_accounts.
alter table public.broker_connections drop constraint if exists broker_connections_exchange_check;
alter table public.broker_connections add constraint broker_connections_exchange_check check (exchange in ('bybit','binance','demo'));
alter table public.broker_orders drop constraint if exists broker_orders_exchange_check;
alter table public.broker_orders add constraint broker_orders_exchange_check check (exchange in ('bybit','binance','demo'));

create table if not exists public.demo_accounts (user_id uuid primary key references auth.users(id) on delete cascade, state jsonb not null, version int not null default 1,
  active boolean not null default false, updated_at timestamptz not null default now());
alter table public.demo_accounts enable row level security; revoke all on public.demo_accounts from anon, authenticated;

-- Liga (ou reinicia) a conta demo do usuário logado com o saldo escolhido. Cria a conexão demo com envio de ordens ligado.
create or replace function public.demo_enable(secret text, p_key_enc text, p_secret_enc text, p_state jsonb) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); cid uuid; bal numeric := (p_state->>'balance')::numeric;
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not (bal >= 10 and bal <= 10000000) then raise exception 'invalid_balance' using errcode = '22023'; end if;
  select id into cid from public.broker_connections where user_id = uid and exchange = 'demo';
  if cid is null then
    insert into public.broker_connections (user_id, exchange, env, label, key_hint, key_enc, secret_enc, permissions, can_trade, ip_restricted, last_checked_at, trading_enabled, max_order_risk_usd, max_orders_day, max_leverage)
    values (uid, 'demo', 'live', 'Conta demo', 'DEMO', p_key_enc, p_secret_enc, '{"read":true,"futuresTrade":true,"withdraw":false}'::jsonb, true, false, now(), true, least(100000, greatest(1, bal)), 200, 50)
    returning id into cid;
  else
    update public.broker_connections set status = 'active', last_error = null, key_enc = p_key_enc, secret_enc = p_secret_enc, max_order_risk_usd = least(100000, greatest(1, bal)) where id = cid;
  end if;
  -- reiniciar a demo para robôs da demo e limpa o histórico de ordens dela
  update public.trade_bots set status = 'stopped', stop_reason = 'Conta demo reiniciada.', stopped_at = now() where connection_id = cid and status <> 'stopped';
  insert into public.demo_accounts (user_id, state, version, active) values (uid, p_state, 1, false)
    on conflict (user_id) do update set state = excluded.state, version = public.demo_accounts.version + 1, active = false, updated_at = now();
  return cid;
end $$;
create or replace function public.demo_get(secret text, p_user uuid) returns table (state jsonb, version int) language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); return query select d.state, d.version from public.demo_accounts d where d.user_id = p_user; end $$;
-- Gravação com controle de versão: só grava se ninguém gravou no meio (devolve false para tentar de novo).
create or replace function public.demo_put(secret text, p_user uuid, p_version int, p_state jsonb) returns boolean language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  perform public._billing_auth(secret);
  update public.demo_accounts set state = p_state, version = version + 1, updated_at = now(),
    active = jsonb_array_length(coalesce(p_state->'positions','[]')) > 0 or exists (select 1 from jsonb_array_elements(coalesce(p_state->'orders','[]')) o where o->>'status' = 'new')
  where user_id = p_user and version = p_version;
  get diagnostics n = row_count; return n = 1;
end $$;
-- Contas demo com posição ou ordem aberta (o agendador executa limites, stop e alvo mesmo com o app fechado).
create or replace function public.demo_active(secret text) returns setof uuid language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); return query select user_id from public.demo_accounts where active order by updated_at limit 500; end $$;

-- 2) Alertas de preço (ex.: BTC abaixo de 60 mil).
create table if not exists public.price_alerts (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null check (symbol ~ '^[A-Z0-9]{2,20}USDT$'), op text not null check (op in ('above','below')), price numeric not null check (price > 0),
  note text check (char_length(note) <= 80), repeat boolean not null default false, active boolean not null default true,
  created_at timestamptz not null default now(), triggered_at timestamptz, last_price numeric);
create index if not exists price_alerts_active on public.price_alerts(symbol) where active;
create index if not exists price_alerts_user on public.price_alerts(user_id, created_at desc);
alter table public.price_alerts enable row level security;
create policy "alerts_select_own" on public.price_alerts for select using (auth.uid() = user_id);
create policy "alerts_delete_own" on public.price_alerts for delete using (auth.uid() = user_id);
revoke all on public.price_alerts from anon, authenticated; grant select, delete on public.price_alerts to authenticated;
create or replace function public.alert_create(p_symbol text, p_op text, p_price numeric, p_note text, p_repeat boolean) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); nid uuid;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if (select count(*) from public.price_alerts where user_id = uid and active) >= 50 then raise exception 'too_many_alerts' using errcode = '22023'; end if;
  insert into public.price_alerts (user_id, symbol, op, price, note, repeat) values (uid, p_symbol, p_op, p_price, nullif(left(btrim(coalesce(p_note,'')), 80), ''), coalesce(p_repeat, false)) returning id into nid;
  return nid;
end $$;
create or replace function public.alerts_active(secret text) returns table (id uuid, user_id uuid, symbol text, op text, price numeric, note text, repeat boolean, last_price numeric) language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); return query select a.id, a.user_id, a.symbol, a.op, a.price, a.note, a.repeat, a.last_price from public.price_alerts a where a.active limit 5000; end $$;
-- Marca disparos e guarda o último preço visto (alertas repetidos só disparam de novo depois de o preço voltar ao outro lado).
create or replace function public.alerts_update(secret text, ops jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
declare x jsonb;
begin
  perform public._billing_auth(secret);
  for x in select * from jsonb_array_elements(coalesce(ops,'[]')) loop
    update public.price_alerts set last_price = (x->>'last')::numeric,
      triggered_at = case when (x->>'fired')::boolean then now() else triggered_at end,
      active = case when (x->>'fired')::boolean and not repeat then false else active end
    where id = (x->>'id')::uuid;
  end loop;
end $$;

-- 3) Notificação criada pelo servidor (ordem executada, alvo, stop, alerta de preço, robô).
create or replace function public.notify_user(secret text, p_user uuid, p_kind text, p_category text, p_title text, p_message text, p_target text) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare nid uuid;
begin
  perform public._billing_auth(secret);
  insert into public.notifications (user_id, kind, category, title, message, target) values (p_user, left(p_kind, 60), p_category, left(p_title, 200), left(p_message, 1000), p_target) returning id into nid;
  return nid;
end $$;

-- 4) Push no celular/navegador: reaproveita push_subscriptions (migração 17); o servidor lê os aparelhos de um usuário só com o segredo.
create or replace function public.push_list(secret text, p_user uuid) returns table (endpoint text, p256dh text, auth text) language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); return query select s.endpoint, s.p256dh, s.auth from public.push_subscriptions s where s.user_id = p_user; end $$;

-- 5) Vigia da conta REAL: o servidor compara posições/ordens a cada minuto para avisar execução, alvo e stop.
create table if not exists public.broker_watch (connection_id uuid primary key references public.broker_connections(id) on delete cascade, state jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
alter table public.broker_watch enable row level security; revoke all on public.broker_watch from anon, authenticated;
create or replace function public.watch_load(secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'user_id', c.user_id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'state', coalesce(w.state, '{}'::jsonb)))
    from public.broker_connections c left join public.broker_watch w on w.connection_id = c.id
    where c.exchange <> 'demo' and c.status = 'active' and c.trading_enabled limit 200), '[]'::jsonb);
end $$;
create or replace function public.watch_save(secret text, p_id uuid, p_state jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
begin perform public._billing_auth(secret); insert into public.broker_watch (connection_id, state) values (p_id, p_state) on conflict (connection_id) do update set state = excluded.state, updated_at = now(); end $$;

revoke execute on function public.demo_enable(text, text, text, jsonb), public.demo_get(text, uuid), public.demo_put(text, uuid, int, jsonb), public.demo_active(text),
  public.alert_create(text, text, numeric, text, boolean), public.alerts_active(text), public.alerts_update(text, jsonb), public.notify_user(text, uuid, text, text, text, text, text),
  public.push_list(text, uuid), public.watch_load(text), public.watch_save(text, uuid, jsonb) from public, anon;
grant execute on function public.demo_enable(text, text, text, jsonb), public.alert_create(text, text, numeric, text, boolean) to authenticated;
grant execute on function public.demo_get(text, uuid), public.demo_put(text, uuid, int, jsonb), public.demo_active(text), public.alerts_active(text), public.alerts_update(text, jsonb),
  public.notify_user(text, uuid, text, text, text, text, text), public.push_list(text, uuid), public.watch_load(text), public.watch_save(text, uuid, jsonb) to anon, authenticated;
