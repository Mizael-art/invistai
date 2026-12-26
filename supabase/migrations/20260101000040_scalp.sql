-- Aba Scalp: trades simulados dos robôs (escritos pelo motor, fora deste repositório) e cópia automática na conta demo de quem ligar.
create table public.scalp_robots (robot text primary key check (robot in ('nasdaq','ouro')), since timestamptz not null, low numeric not null, fee numeric not null, updated_at timestamptz not null default now());
create table public.scalp_signals (id uuid primary key default gen_random_uuid(), robot text not null check (robot in ('nasdaq','ouro')), symbol text not null, side text not null check (side in ('long','short')), entry numeric not null check (entry > 0), stop numeric,
  status text not null default 'active' check (status in ('active','closed')), opened_at timestamptz not null, closed_at timestamptz, exit_price numeric, reason text, pnl_low numeric, pnl_fee numeric, created_at timestamptz not null default now(), unique (robot, opened_at));
create index scalp_signals_time on public.scalp_signals (opened_at desc);
alter table public.scalp_robots enable row level security; alter table public.scalp_signals enable row level security;
create policy "todos veem" on public.scalp_robots for select to anon, authenticated using (true); create policy "todos veem" on public.scalp_signals for select to anon, authenticated using (true);
revoke all on public.scalp_robots, public.scalp_signals from anon, authenticated; grant select on public.scalp_robots, public.scalp_signals to anon, authenticated;

alter table public.broker_connections add column if not exists scalp_auto boolean not null default false, add column if not exists scalp_auto_at timestamptz, add column if not exists scalp_risk numeric not null default 10 check (scalp_risk between 1 and 100000);
grant select (scalp_auto, scalp_auto_at, scalp_risk) on public.broker_connections to authenticated;
alter table public.vip_auto_trades alter column call_id drop not null, add column if not exists signal_id uuid references public.scalp_signals (id) on delete cascade;
alter table public.vip_auto_trades add constraint vip_auto_origem check ((call_id is null) <> (signal_id is null)), add constraint vip_auto_scalp_unico unique (connection_id, signal_id);

-- Liga na conta demo. Conta real fica travada até os robôs provarem resultado com a taxa da corretora.
create function public.scalp_auto_set(p_id uuid, p_on boolean, p_max_risk numeric default null) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); c record;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into c from public.broker_connections where id = p_id and user_id = uid for update; if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_on is null or (p_max_risk is not null and (p_max_risk < 1 or p_max_risk > 100000)) then raise exception 'invalid' using errcode = '22023'; end if;
  if p_on and c.exchange <> 'demo' then raise exception 'scalp_real_locked' using errcode = '22023'; end if;
  update public.broker_connections set scalp_auto = p_on, scalp_auto_at = case when p_on and not scalp_auto then now() else scalp_auto_at end, scalp_risk = coalesce(p_max_risk, scalp_risk), trading_enabled = trading_enabled or p_on where id = p_id;
end $$;
create function public.scalp_auto_load(secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return jsonb_build_object(
    'open', coalesce((select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', c.scalp_risk), 'call', to_jsonb(v)))
      from public.scalp_signals v join public.broker_connections c on c.scalp_auto and c.exchange = 'demo' and c.trading_enabled and c.status = 'active' and v.opened_at > c.scalp_auto_at
      where v.status = 'active' and v.stop is not null and v.opened_at > now() - interval '6 minutes' and not exists (select 1 from public.vip_auto_trades t where t.signal_id = v.id and t.connection_id = c.id)), '[]'::jsonb),
    'live', coalesce((select jsonb_agg(jsonb_build_object('user_id', t.user_id, 'trade', to_jsonb(t), 'auto', c.scalp_auto, 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', c.scalp_risk, 'ok', c.trading_enabled and c.status = 'active'), 'call', to_jsonb(v) || jsonb_build_object('stop', coalesce(v.stop, t.stop_loss))) order by t.updated_at)
      from public.vip_auto_trades t join public.scalp_signals v on v.id = t.signal_id join public.broker_connections c on c.id = t.connection_id
      where t.status = 'closing' or (t.status = 'opening' and t.updated_at < now() - interval '90 seconds') or (t.status = 'open' and v.status = 'closed')), '[]'::jsonb));
end $$;
create function public.scalp_auto_claim(secret text, p_conn uuid, p_call uuid, p_client text, p_symbol text, p_side text, p_sl numeric, p_tp numeric) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare r uuid;
begin
  perform public._billing_auth(secret);
  insert into public.vip_auto_trades (user_id, connection_id, signal_id, symbol, side, client_id, stop_loss, take_profit)
    select c.user_id, c.id, v.id, p_symbol, p_side, p_client, p_sl, p_tp from public.broker_connections c, public.scalp_signals v where c.id = p_conn and c.scalp_auto and c.exchange = 'demo' and c.trading_enabled and v.id = p_call and v.status = 'active'
    on conflict do nothing returning id into r; return r;
end $$;
-- Admin e calls VIP automáticas: na demo liga direto; na conta real só reabre o convite (quem liga é o dono do dinheiro). Desligar pode sempre.
create function public.admin_vip_auto(p_id uuid, p_on boolean) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); c record; r text;
begin
  select * into c from public.broker_connections where id = p_id for update; if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not p_on then update public.broker_connections set vip_auto = false where id = p_id; r := 'off';
  elsif c.exchange = 'demo' then
    if public.current_plan(c.user_id) not in ('pro', 'max') and not public.is_admin(c.user_id) then raise exception 'plan_required' using errcode = '22023'; end if;
    update public.broker_connections set vip_auto = false where user_id = c.user_id and id <> p_id and vip_auto and exchange = 'demo';
    if exists (select 1 from public.broker_connections where user_id = c.user_id and vip_auto and id <> p_id) then raise exception 'invalid_reason' using errcode = '22023'; end if;
    update public.broker_connections set vip_auto = true, vip_auto_at = case when vip_auto then vip_auto_at else now() end, vip_auto_seen_at = now(), trading_enabled = true where id = p_id; r := 'on';
  else update public.broker_connections set vip_auto_seen_at = null where id = p_id; r := 'invited'; end if;
  perform public._audit(uid, 'vip_auto.' || r, 'broker_connection', p_id::text, null);
  return jsonb_build_object('result', r, 'user_id', c.user_id);
end $$;
create or replace function public.admin_user_accounts(secret text, p_users uuid[]) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret); perform public._require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'id', c.id, 'exchange', c.exchange, 'env', c.env, 'status', c.status, 'can_trade', c.can_trade, 'futures', coalesce((c.permissions->>'futuresTrade')::boolean, false), 'trading_enabled', c.trading_enabled, 'vip_auto', c.vip_auto, 'scalp_auto', c.scalp_auto, 'max_risk', c.max_order_risk_usd, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc) order by c.created_at)
    from public.broker_connections c where c.user_id = any (p_users[1:200])), '[]'::jsonb);
end $$;
revoke execute on function public.scalp_auto_set(uuid, boolean, numeric), public.scalp_auto_load(text), public.scalp_auto_claim(text, uuid, uuid, text, text, text, numeric, numeric), public.admin_vip_auto(uuid, boolean) from public, anon, authenticated;
grant execute on function public.scalp_auto_set(uuid, boolean, numeric), public.admin_vip_auto(uuid, boolean) to authenticated;
grant execute on function public.scalp_auto_load(text), public.scalp_auto_claim(text, uuid, uuid, text, text, text, numeric, numeric) to anon, authenticated;
