-- Calls VIP automáticas: com autorização do cliente, o TRADEON abre e fecha as calls na conta conectada dele. Uma linha por call e conexão.
alter table public.broker_connections add column if not exists vip_auto boolean not null default false, add column if not exists vip_auto_at timestamptz, add column if not exists vip_auto_seen_at timestamptz;
grant select (vip_auto, vip_auto_at, vip_auto_seen_at) on public.broker_connections to authenticated;
create table public.vip_auto_trades (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, connection_id uuid references public.broker_connections (id) on delete set null,
  call_id uuid not null references public.vip_calls (id) on delete cascade, symbol text not null, side text not null check (side in ('long','short')),
  status text not null default 'opening' check (status in ('opening','open','closing','closed','skipped','error')),
  client_id text not null unique, qty numeric, avg_price numeric, exit_price numeric, stop_loss numeric, take_profit numeric, reason text check (char_length(reason) <= 300), attempts integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), closed_at timestamptz, unique (connection_id, call_id));
create index vip_auto_trades_user on public.vip_auto_trades (user_id, created_at desc);
create index vip_auto_trades_live on public.vip_auto_trades (status) where status in ('opening','open','closing');
alter table public.vip_auto_trades enable row level security;
create policy "ve as proprias" on public.vip_auto_trades for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.vip_auto_trades from anon, authenticated; grant select on public.vip_auto_trades to authenticated;

-- Liga ou desliga (o próprio cliente). Ligar também libera o envio de ordens e grava a perda máxima por call. Uma conta por vez.
create function public.vip_auto_set(p_id uuid, p_on boolean, p_max_risk numeric default null) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); c record;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into c from public.broker_connections where id = p_id and user_id = uid for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_on is null or (p_max_risk is not null and (p_max_risk < 1 or p_max_risk > 100000)) then raise exception 'invalid' using errcode = '22023'; end if;
  if p_on then
    if c.status <> 'active' or not c.can_trade or coalesce((c.permissions->>'futuresTrade')::boolean, false) = false then raise exception 'trade_permission_required' using errcode = '22023'; end if;
    if public.current_plan(uid) not in ('pro', 'max') and not public.is_admin(uid) then raise exception 'plan_required' using errcode = '22023'; end if;
    update public.broker_connections set vip_auto = false where user_id = uid and id <> p_id and vip_auto;
    update public.broker_connections set vip_auto = true, vip_auto_at = case when vip_auto then vip_auto_at else now() end, vip_auto_seen_at = now(), trading_enabled = true, max_order_risk_usd = coalesce(p_max_risk, max_order_risk_usd) where id = p_id;
  else update public.broker_connections set vip_auto = false, vip_auto_seen_at = now() where id = p_id; end if;
end $$;
create function public.vip_auto_dismiss() returns void language sql volatile security definer set search_path = public as $$ update public.broker_connections set vip_auto_seen_at = now() where user_id = auth.uid() $$;

-- Só o servidor: o que falta abrir, ajustar e fechar. Call nova só vale para quem já tinha ligado antes dela, e por 10 minutos.
create function public.vip_auto_load(secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return jsonb_build_object(
    'open', coalesce((select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', c.max_order_risk_usd), 'call', to_jsonb(v) - 'created_by' - 'notes'))
      from public.vip_calls v join public.broker_connections c on c.vip_auto and c.trading_enabled and c.can_trade and c.status = 'active' and v.published_at > c.vip_auto_at
      where v.status = 'active' and v.market = 'crypto_futures' and v.published_at > now() - interval '10 minutes' and (public.current_plan(c.user_id) in ('pro', 'max') or public.is_admin(c.user_id))
        and not exists (select 1 from public.vip_auto_trades t where t.call_id = v.id and t.connection_id = c.id)), '[]'::jsonb),
    'live', coalesce((select jsonb_agg(jsonb_build_object('user_id', t.user_id, 'trade', to_jsonb(t), 'auto', c.vip_auto, 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', c.max_order_risk_usd, 'ok', c.trading_enabled and c.status = 'active'), 'call', to_jsonb(v) - 'created_by' - 'notes') order by t.updated_at)
      from public.vip_auto_trades t join public.vip_calls v on v.id = t.call_id join public.broker_connections c on c.id = t.connection_id
      where t.status = 'closing' or (t.status = 'opening' and t.updated_at < now() - interval '90 seconds') or (t.status = 'open' and (v.status in ('closed', 'canceled') or v.stop is distinct from t.stop_loss))), '[]'::jsonb));
end $$;
-- Reserva a call para esta conexão: só um processo consegue. Devolve null se alguém já pegou ou se foi desligada no meio.
create function public.vip_auto_claim(secret text, p_conn uuid, p_call uuid, p_client text, p_symbol text, p_side text, p_sl numeric, p_tp numeric) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare r uuid;
begin
  perform public._billing_auth(secret);
  insert into public.vip_auto_trades (user_id, connection_id, call_id, symbol, side, client_id, stop_loss, take_profit)
    select c.user_id, c.id, v.id, p_symbol, p_side, p_client, p_sl, p_tp from public.broker_connections c, public.vip_calls v where c.id = p_conn and c.vip_auto and c.trading_enabled and v.id = p_call and v.status = 'active'
    on conflict do nothing returning id into r;
  return r;
end $$;
create function public.vip_auto_save(secret text, p_id uuid, p jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  update public.vip_auto_trades set status = coalesce(p->>'status', status), qty = coalesce((p->>'qty')::numeric, qty), avg_price = coalesce((p->>'avg_price')::numeric, avg_price), exit_price = coalesce((p->>'exit_price')::numeric, exit_price),
    stop_loss = coalesce((p->>'stop_loss')::numeric, stop_loss), reason = coalesce(left(p->>'reason', 300), reason), attempts = attempts + case when (p->>'retry')::boolean then 1 else 0 end, updated_at = now(),
    closed_at = case when p->>'status' in ('closed', 'skipped', 'error') then now() else closed_at end where id = p_id;
end $$;
-- Admin: contas conectadas dos usuários da página (credenciais cifradas só saem com o segredo do servidor).
create function public.admin_user_accounts(secret text, p_users uuid[]) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret); perform public._require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'id', c.id, 'exchange', c.exchange, 'env', c.env, 'status', c.status, 'can_trade', c.can_trade, 'trading_enabled', c.trading_enabled, 'vip_auto', c.vip_auto, 'max_risk', c.max_order_risk_usd, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc) order by c.created_at)
    from public.broker_connections c where c.user_id = any (p_users[1:200])), '[]'::jsonb);
end $$;
revoke execute on function public.vip_auto_set(uuid, boolean, numeric), public.vip_auto_dismiss(), public.vip_auto_load(text), public.vip_auto_claim(text, uuid, uuid, text, text, text, numeric, numeric), public.vip_auto_save(text, uuid, jsonb), public.admin_user_accounts(text, uuid[]) from public, anon, authenticated;
grant execute on function public.vip_auto_set(uuid, boolean, numeric), public.vip_auto_dismiss(), public.admin_user_accounts(text, uuid[]) to authenticated;
grant execute on function public.vip_auto_load(text), public.vip_auto_claim(text, uuid, uuid, text, text, text, numeric, numeric), public.vip_auto_save(text, uuid, jsonb) to anon, authenticated;
