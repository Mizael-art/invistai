-- Painel Automático: o cliente liga Calls VIP, Bot, Claude e IA 24h na conta dele e o capital é dividido em partes iguais entre os ligados.
-- Bot, Claude e IA 24h são simulados e ainda sem histórico ao vivo: por enquanto só copiam na conta demo. Calls VIP seguem como antes (demo ou real).
create table public.auto_signals (id uuid primary key default gen_random_uuid(), strategy text not null check (strategy in ('bot','claude','ia24')), symbol text not null check (symbol ~ '^[A-Z0-9]{2,20}USDT$'), side text not null check (side in ('long','short')),
  entry numeric not null check (entry > 0), stop numeric not null check (stop > 0), frac numeric not null check (frac > 0 and frac <= 2), leverage numeric not null default 5 check (leverage between 1 and 50),
  status text not null default 'active' check (status in ('active','closed')), opened_at timestamptz not null, closed_at timestamptz, exit_price numeric, reason text, created_at timestamptz not null default now(), unique (strategy, symbol, opened_at));
comment on column public.auto_signals.frac is 'Tamanho da posição de origem sobre a conta de origem (valor / patrimônio). A cópia usa a mesma proporção sobre a parte do cliente.';
create index auto_signals_live on public.auto_signals (strategy, opened_at desc);
alter table public.auto_signals enable row level security; revoke all on public.auto_signals from anon, authenticated;
create table public.auto_choices (connection_id uuid not null references public.broker_connections (id) on delete cascade, user_id uuid not null references auth.users (id) on delete cascade, strategy text not null check (strategy in ('bot','claude','ia24')), on_at timestamptz not null default now(), primary key (connection_id, strategy));
create index auto_choices_user on public.auto_choices (user_id);
alter table public.auto_choices enable row level security; create policy "ve as proprias" on public.auto_choices for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.auto_choices from anon, authenticated; grant select on public.auto_choices to authenticated;
alter table public.broker_connections add column auto_capital numeric check (auto_capital between 5 and 100000000), add column vip_auto_split boolean not null default false;
grant select (auto_capital, vip_auto_split) on public.broker_connections to authenticated;
alter table public.vip_auto_trades add column auto_id uuid references public.auto_signals (id) on delete cascade, add column strategy text;
alter table public.vip_auto_trades drop constraint vip_auto_origem;
alter table public.vip_auto_trades add constraint vip_auto_origem check (num_nonnulls(call_id, signal_id, auto_id) = 1), add constraint vip_auto_auto_unico unique (connection_id, auto_id);

-- Em quantas partes o capital desta conta é dividido.
create function public._auto_split(p_conn uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('n', greatest(1, c.vip_auto::int + (select count(*) from public.auto_choices a where a.connection_id = c.id)), 'capital', c.auto_capital) from public.broker_connections c where c.id = p_conn $$;
-- Salva o painel inteiro de uma vez: o que não vier na lista fica desligado.
create function public.auto_set(p_id uuid, p_strategies text[], p_capital numeric default null) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); c record; s text[] := coalesce(p_strategies, '{}');
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into c from public.broker_connections where id = p_id and user_id = uid for update; if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not s <@ array['vip','bot','claude','ia24'] or cardinality(s) > 4 or (p_capital is not null and (p_capital < 5 or p_capital > 100000000)) then raise exception 'invalid' using errcode = '22023'; end if;
  if cardinality(s) > 0 and (c.status <> 'active' or not c.can_trade or coalesce((c.permissions->>'futuresTrade')::boolean, false) = false) then raise exception 'trade_permission_required' using errcode = '22023'; end if;
  if c.exchange <> 'demo' and s && array['bot','claude','ia24'] then raise exception 'auto_real_locked' using errcode = '22023'; end if;
  if s && array['vip','ia24'] and public.current_plan(uid) not in ('pro', 'max') and not public.is_admin(uid) then raise exception 'plan_required' using errcode = '22023'; end if;
  if 'vip' = any (s) then
    update public.broker_connections set vip_auto = false where user_id = uid and id <> p_id and vip_auto;
    update public.broker_connections set vip_auto = true, vip_auto_split = true, vip_auto_at = case when vip_auto then vip_auto_at else now() end, vip_auto_seen_at = now() where id = p_id;
  else update public.broker_connections set vip_auto = false, vip_auto_split = false where id = p_id; end if;
  delete from public.auto_choices where connection_id = p_id and not strategy = any (s);
  insert into public.auto_choices (connection_id, user_id, strategy) select p_id, uid, x from unnest(s) x where x <> 'vip' on conflict do nothing;
  update public.broker_connections set auto_capital = p_capital, trading_enabled = trading_enabled or cardinality(s) > 0 where id = p_id;
end $$;
-- A tela antiga das calls continua valendo: quem liga por ela usa a perda máxima em dólar, sem dividir.
create or replace function public.vip_auto_set(p_id uuid, p_on boolean, p_max_risk numeric default null) returns void language plpgsql volatile security definer set search_path = public as $$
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
    update public.broker_connections set vip_auto = true, vip_auto_split = false, vip_auto_at = case when vip_auto then vip_auto_at else now() end, vip_auto_seen_at = now(), trading_enabled = true, max_order_risk_usd = coalesce(p_max_risk, max_order_risk_usd) where id = p_id;
  else update public.broker_connections set vip_auto = false, vip_auto_split = false, vip_auto_seen_at = now() where id = p_id; end if;
end $$;
create or replace function public.vip_auto_load(secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return jsonb_build_object(
    'open', coalesce((select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', c.max_order_risk_usd, 'split', case when c.vip_auto_split then public._auto_split(c.id) end), 'call', to_jsonb(v) - 'created_by' - 'notes'))
      from public.vip_calls v join public.broker_connections c on c.vip_auto and c.trading_enabled and c.can_trade and c.status = 'active' and v.published_at > c.vip_auto_at
      where v.status = 'active' and v.market = 'crypto_futures' and v.published_at > now() - interval '10 minutes' and (public.current_plan(c.user_id) in ('pro', 'max') or public.is_admin(c.user_id))
        and not exists (select 1 from public.vip_auto_trades t where t.call_id = v.id and t.connection_id = c.id)), '[]'::jsonb),
    'live', coalesce((select jsonb_agg(jsonb_build_object('user_id', t.user_id, 'trade', to_jsonb(t), 'auto', c.vip_auto, 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', c.max_order_risk_usd, 'ok', c.trading_enabled and c.status = 'active'), 'call', to_jsonb(v) - 'created_by' - 'notes') order by t.updated_at)
      from public.vip_auto_trades t join public.vip_calls v on v.id = t.call_id join public.broker_connections c on c.id = t.connection_id
      where t.status = 'closing' or (t.status = 'opening' and t.updated_at < now() - interval '90 seconds') or (t.status = 'open' and (v.status in ('closed', 'canceled') or v.stop is distinct from t.stop_loss))), '[]'::jsonb));
end $$;
-- Só o servidor: o que falta abrir, ajustar e fechar dos sinais de bot, Claude e IA 24h. Só sinal novo, de até 10 minutos, e só na conta demo.
create function public.auto_load(secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return jsonb_build_object(
    'open', coalesce((select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', 0, 'split', public._auto_split(c.id)), 'call', to_jsonb(v)) order by v.opened_at)
      from public.auto_signals v join public.auto_choices a on a.strategy = v.strategy and v.opened_at > a.on_at join public.broker_connections c on c.id = a.connection_id and c.exchange = 'demo' and c.trading_enabled and c.status = 'active'
      where v.status = 'active' and v.opened_at > now() - interval '10 minutes' and (v.strategy <> 'ia24' or public.current_plan(c.user_id) in ('pro', 'max') or public.is_admin(c.user_id))
        and not exists (select 1 from public.vip_auto_trades t where t.auto_id = v.id and t.connection_id = c.id)), '[]'::jsonb),
    'live', coalesce((select jsonb_agg(jsonb_build_object('user_id', t.user_id, 'trade', to_jsonb(t), 'auto', exists (select 1 from public.auto_choices a where a.connection_id = c.id and a.strategy = v.strategy), 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', 0, 'ok', c.trading_enabled and c.status = 'active'), 'call', to_jsonb(v)) order by t.updated_at)
      from public.vip_auto_trades t join public.auto_signals v on v.id = t.auto_id join public.broker_connections c on c.id = t.connection_id
      where t.status = 'closing' or (t.status = 'opening' and t.updated_at < now() - interval '90 seconds') or (t.status = 'open' and (v.status = 'closed' or v.stop is distinct from t.stop_loss))), '[]'::jsonb));
end $$;
create function public.auto_claim(secret text, p_conn uuid, p_call uuid, p_client text, p_symbol text, p_side text, p_sl numeric, p_tp numeric) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare r uuid;
begin
  perform public._billing_auth(secret);
  insert into public.vip_auto_trades (user_id, connection_id, auto_id, strategy, symbol, side, client_id, stop_loss, take_profit)
    select c.user_id, c.id, v.id, v.strategy, p_symbol, p_side, p_client, p_sl, p_tp from public.auto_signals v join public.auto_choices a on a.strategy = v.strategy and a.connection_id = p_conn join public.broker_connections c on c.id = a.connection_id and c.exchange = 'demo' and c.trading_enabled where v.id = p_call and v.status = 'active'
    on conflict do nothing returning id into r; return r;
end $$;
-- IA 24h: cada operação aprovada vira sinal; o stop móvel e o fechamento seguem juntos. Nunca derruba a IA.
create function public._auto_from_ai24() returns trigger language plpgsql security definer set search_path = public as $$
declare eq numeric;
begin
  if not new.approved then return null; end if;
  if new.status = 'open' then
    if tg_op = 'INSERT' and new.qty > 0 then
      select 1000 + coalesce(sum(pnl), 0) into eq from public.ai24_trades where approved;
      insert into public.auto_signals (strategy, symbol, side, entry, stop, frac, leverage, opened_at) values ('ia24', new.symbol, new.side, new.entry, new.stop, least(0.5, new.qty * new.entry / greatest(eq, 1)), 5, new.opened_at) on conflict do nothing;
    elsif tg_op = 'UPDATE' then update public.auto_signals set stop = coalesce(new.trail, new.stop) where strategy = 'ia24' and symbol = new.symbol and opened_at = new.opened_at and status = 'active' and stop is distinct from coalesce(new.trail, new.stop); end if;
  else update public.auto_signals set status = 'closed', closed_at = coalesce(new.closed_at, now()), exit_price = new.exit, reason = new.status where strategy = 'ia24' and symbol = new.symbol and opened_at = new.opened_at and status = 'active'; end if;
  return null;
exception when others then return null;
end $$;
create trigger auto_from_ai24 after insert or update on public.ai24_trades for each row execute function public._auto_from_ai24();
revoke execute on function public._auto_split(uuid), public._auto_from_ai24(), public.auto_set(uuid, text[], numeric), public.auto_load(text), public.auto_claim(text, uuid, uuid, text, text, text, numeric, numeric) from public, anon, authenticated;
grant execute on function public.auto_set(uuid, text[], numeric) to authenticated;
grant execute on function public.auto_load(text), public.auto_claim(text, uuid, uuid, text, text, text, numeric, numeric) to anon, authenticated;
