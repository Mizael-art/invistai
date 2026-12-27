-- =====================================================================
-- Créditos de IA (27/12/2026) no lugar das cotas de mensagem e análise. Mensagem custa 5, análise custa 15.
-- FREE 30 por dia; PRO 300 por dia e até 1.200 por semana; MAX 500 por dia e até 2.500 por semana. Dia vira à meia-noite e a semana na segunda-feira (Brasília).
-- Calls VIP ao vivo e qualquer método automático (Calls VIP, Bot, Claude, IA 24h), até na demo: só MAX. O PRO vê o histórico e cria, opera e publica robôs.
-- =====================================================================
alter table public.subscription_plans add column if not exists credits_day integer, add column if not exists credits_week integer;
update public.subscription_plans set credits_day = 30,  credits_week = null, features = '{"demo":true,"calls":false,"calls_history":false,"finder":false,"broker_api":false,"bots":false,"auto":false,"ai24_live":false,"radar":false}' where id = 'free';
update public.subscription_plans set credits_day = 300, credits_week = 1200, features = '{"demo":true,"calls":false,"calls_history":true,"finder":true,"broker_api":true,"bots":true,"auto":false,"ai24_live":false,"radar":false}' where id = 'pro';
update public.subscription_plans set credits_day = 500, credits_week = 2500, features = '{"demo":true,"calls":true,"calls_history":true,"finder":true,"broker_api":true,"bots":true,"auto":true,"ai24_live":true,"radar":true}' where id = 'max';

create or replace function public._br_week() returns date language sql stable set search_path = public as $$ select date_trunc('week', public._br_today())::date $$;
alter table public.ai_usage add column if not exists day_credits integer not null default 0 check (day_credits >= 0),
  add column if not exists week date not null default date_trunc('week', (now() at time zone 'America/Sao_Paulo'))::date, add column if not exists week_credits integer not null default 0 check (week_credits >= 0);

create or replace function public._ai_usage_today(uid uuid) returns public.ai_usage
language plpgsql security definer set search_path = public as $$
declare r public.ai_usage;
begin
  insert into public.ai_usage (user_id) values (uid) on conflict (user_id) do nothing;
  select * into r from public.ai_usage where user_id = uid for update;
  if r.day <> public._br_today() then update public.ai_usage set day = public._br_today(), day_messages = 0, day_analyses = 0, day_credits = 0 where user_id = uid returning * into r; end if;
  if r.week <> public._br_week() then update public.ai_usage set week = public._br_week(), week_credits = 0 where user_id = uid returning * into r; end if;
  return r;
end $$;

create or replace function public._ai_credits_view(uid uuid, d integer, w integer) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('plan', p.id, 'day_used', d, 'day_max', p.credits_day, 'day_left', greatest(p.credits_day - d, 0), 'week_used', w, 'week_max', p.credits_week,
    'week_left', case when p.credits_week is null then null else greatest(p.credits_week - w, 0) end, 'left', greatest(least(p.credits_day - d, coalesce(p.credits_week - w, p.credits_day - d)), 0))
  from public.subscription_plans p where p.id = public.current_plan(uid);
$$;

create or replace function public.ai_credits() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); r public.ai_usage;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into r from public.ai_usage where user_id = uid;
  return public._ai_credits_view(uid, case when r.day = public._br_today() then r.day_credits else 0 end, case when r.week = public._br_week() then r.week_credits else 0 end);
end $$;

-- Desconta de forma atômica (a linha fica travada): dois pedidos ao mesmo tempo nunca passam do limite.
create or replace function public.ai_spend(p_kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r public.ai_usage; v jsonb; cost integer := case p_kind when 'message' then 5 when 'analysis' then 15 end;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if cost is null then raise exception 'invalid' using errcode = '22023'; end if;
  r := public._ai_usage_today(uid); v := public._ai_credits_view(uid, r.day_credits, r.week_credits);
  if (v->>'left')::integer < cost then return v || '{"allowed":false}'::jsonb; end if;
  update public.ai_usage a set day_credits = a.day_credits + cost, week_credits = a.week_credits + cost, updated_at = now(),
    messages_used = a.messages_used + (p_kind = 'message')::integer, day_messages = a.day_messages + (p_kind = 'message')::integer, day_analyses = a.day_analyses + (p_kind = 'analysis')::integer,
    last_message_at = case when p_kind = 'message' then now() else a.last_message_at end where a.user_id = uid returning * into r;
  return public._ai_credits_view(uid, r.day_credits, r.week_credits) || '{"allowed":true}'::jsonb;
end $$;

-- Devolve os créditos quando a IA falha. Só o servidor chama (segredo).
create or replace function public.ai_refund(secret text, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cost integer := case p_kind when 'message' then 5 when 'analysis' then 15 end;
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if cost is null then raise exception 'invalid' using errcode = '22023'; end if;
  update public.ai_usage a set day_credits = greatest(a.day_credits - cost, 0), week_credits = greatest(a.week_credits - cost, 0), updated_at = now(),
    messages_used = greatest(a.messages_used - (p_kind = 'message')::integer, 0), day_messages = greatest(a.day_messages - (p_kind = 'message')::integer, 0), day_analyses = greatest(a.day_analyses - (p_kind = 'analysis')::integer, 0) where a.user_id = uid;
end $$;

revoke all on function public._br_week(), public._ai_usage_today(uuid), public._ai_credits_view(uuid, integer, integer), public.ai_credits(), public.ai_spend(text), public.ai_refund(text, text) from public, anon, authenticated;
grant execute on function public.ai_credits(), public.ai_spend(text), public.ai_refund(text, text) to authenticated;

-- Calls VIP: o MAX vê tudo; o PRO só as que já terminaram.
alter policy vip_calls_read on public.vip_calls using (public.am_admin() or (status <> 'draft' and public.my_plan() = 'max') or (status in ('closed', 'canceled') and public.my_plan() = 'pro'));
alter policy vip_call_events_read on public.vip_call_events using (public.am_admin() or (type <> 'created' and exists (select 1 from public.vip_calls c where c.id = vip_call_events.call_id and ((c.status <> 'draft' and public.my_plan() = 'max') or (c.status in ('closed', 'canceled') and public.my_plan() = 'pro')))));

create or replace function public.auto_set(p_id uuid, p_strategies text[], p_capital numeric default null) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); c record; s text[] := coalesce(p_strategies, '{}');
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into c from public.broker_connections where id = p_id and user_id = uid for update; if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not s <@ array['vip','bot','claude','ia24'] or cardinality(s) > 4 or (p_capital is not null and (p_capital < 5 or p_capital > 100000000)) then raise exception 'invalid' using errcode = '22023'; end if;
  if cardinality(s) > 0 and (c.status <> 'active' or not c.can_trade or coalesce((c.permissions->>'futuresTrade')::boolean, false) = false) then raise exception 'trade_permission_required' using errcode = '22023'; end if;
  if c.exchange <> 'demo' and s && array['bot','claude','ia24'] then raise exception 'auto_real_locked' using errcode = '22023'; end if;
  if cardinality(s) > 0 and public.current_plan(uid) <> 'max' and not public.is_admin(uid) then raise exception 'plan_required' using errcode = '22023'; end if;
  if 'vip' = any (s) then
    update public.broker_connections set vip_auto = false where user_id = uid and id <> p_id and vip_auto;
    update public.broker_connections set vip_auto = true, vip_auto_split = true, vip_auto_at = case when vip_auto then vip_auto_at else now() end, vip_auto_seen_at = now() where id = p_id;
  else update public.broker_connections set vip_auto = false, vip_auto_split = false where id = p_id; end if;
  delete from public.auto_choices where connection_id = p_id and not strategy = any (s);
  insert into public.auto_choices (connection_id, user_id, strategy) select p_id, uid, x from unnest(s) x where x <> 'vip' on conflict do nothing;
  update public.broker_connections set auto_capital = p_capital, trading_enabled = trading_enabled or cardinality(s) > 0 where id = p_id;
end $$;

create or replace function public.auto_load(secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return jsonb_build_object(
    'open', coalesce((select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', 0, 'split', public._auto_split(c.id)), 'call', to_jsonb(v)) order by v.opened_at)
      from public.auto_signals v join public.auto_choices a on a.strategy = v.strategy and v.opened_at > a.on_at join public.broker_connections c on c.id = a.connection_id and c.exchange = 'demo' and c.trading_enabled and c.status = 'active'
      where v.status = 'active' and v.opened_at > now() - interval '10 minutes' and (public.current_plan(c.user_id) = 'max' or public.is_admin(c.user_id))
        and not exists (select 1 from public.vip_auto_trades t where t.auto_id = v.id and t.connection_id = c.id)), '[]'::jsonb),
    'live', coalesce((select jsonb_agg(jsonb_build_object('user_id', t.user_id, 'trade', to_jsonb(t), 'auto', exists (select 1 from public.auto_choices a where a.connection_id = c.id and a.strategy = v.strategy), 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', 0, 'ok', c.trading_enabled and c.status = 'active'), 'call', to_jsonb(v)) order by t.updated_at)
      from public.vip_auto_trades t join public.auto_signals v on v.id = t.auto_id join public.broker_connections c on c.id = t.connection_id
      where t.status = 'closing' or (t.status = 'opening' and t.updated_at < now() - interval '90 seconds') or (t.status = 'open' and (v.status = 'closed' or v.stop is distinct from t.stop_loss))), '[]'::jsonb));
end $$;

create or replace function public.vip_auto_set(p_id uuid, p_on boolean, p_max_risk numeric default null) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); c record;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into c from public.broker_connections where id = p_id and user_id = uid for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_on is null or (p_max_risk is not null and (p_max_risk < 1 or p_max_risk > 100000)) then raise exception 'invalid' using errcode = '22023'; end if;
  if p_on then
    if c.status <> 'active' or not c.can_trade or coalesce((c.permissions->>'futuresTrade')::boolean, false) = false then raise exception 'trade_permission_required' using errcode = '22023'; end if;
    if public.current_plan(uid) <> 'max' and not public.is_admin(uid) then raise exception 'plan_required' using errcode = '22023'; end if;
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
      where v.status = 'active' and v.market = 'crypto_futures' and v.published_at > now() - interval '10 minutes' and (public.current_plan(c.user_id) = 'max' or public.is_admin(c.user_id))
        and not exists (select 1 from public.vip_auto_trades t where t.call_id = v.id and t.connection_id = c.id)), '[]'::jsonb),
    'live', coalesce((select jsonb_agg(jsonb_build_object('user_id', t.user_id, 'trade', to_jsonb(t), 'auto', c.vip_auto, 'conn', jsonb_build_object('id', c.id, 'exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc, 'secret_enc', c.secret_enc, 'max_risk', c.max_order_risk_usd, 'ok', c.trading_enabled and c.status = 'active'), 'call', to_jsonb(v) - 'created_by' - 'notes') order by t.updated_at)
      from public.vip_auto_trades t join public.vip_calls v on v.id = t.call_id join public.broker_connections c on c.id = t.connection_id
      where t.status = 'closing' or (t.status = 'opening' and t.updated_at < now() - interval '90 seconds') or (t.status = 'open' and (v.status in ('closed', 'canceled') or v.stop is distinct from t.stop_loss))), '[]'::jsonb));
end $$;

create or replace function public.admin_vip_auto(p_id uuid, p_on boolean) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); c record; r text;
begin
  select * into c from public.broker_connections where id = p_id for update; if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not p_on then update public.broker_connections set vip_auto = false where id = p_id; r := 'off';
  elsif c.exchange = 'demo' then
    if public.current_plan(c.user_id) <> 'max' and not public.is_admin(c.user_id) then raise exception 'plan_required' using errcode = '22023'; end if;
    update public.broker_connections set vip_auto = false where user_id = c.user_id and id <> p_id and vip_auto and exchange = 'demo';
    if exists (select 1 from public.broker_connections where user_id = c.user_id and vip_auto and id <> p_id) then raise exception 'invalid_reason' using errcode = '22023'; end if;
    update public.broker_connections set vip_auto = true, vip_auto_at = case when vip_auto then vip_auto_at else now() end, vip_auto_seen_at = now(), trading_enabled = true where id = p_id; r := 'on';
  else update public.broker_connections set vip_auto_seen_at = null where id = p_id; r := 'invited'; end if;
  perform public._audit(uid, 'vip_auto.' || r, 'broker_connection', p_id::text, null);
  return jsonb_build_object('result', r, 'user_id', c.user_id);
end $$;

create or replace function public.admin_publish_call(p_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); c public.vip_calls;
begin
  select * into c from public.vip_calls where id = p_id for update;
  if c.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.status <> 'draft' then raise exception 'not_draft' using errcode = '22023'; end if;
  update public.vip_calls set status = 'active', published_at = now(), updated_at = now() where id = p_id;
  insert into public.vip_call_events (call_id, type, price, created_by) values (p_id, 'published', c.entry, uid);
  -- Notifica os assinantes com plano PRO/MAX vigente (mesma regra de current_plan).
  insert into public.notifications (user_id, kind, category, title, message, target)
  select u.id, 'vip_call', 'market', left(format('Nova call: %s %s', upper(c.direction), c.symbol), 200),
    left(format('Entrada %s · Stop %s · TP1 %s', c.entry, c.stop, c.tp1), 1000), '/calls/' || p_id
  from auth.users u where public.current_plan(u.id) = 'max';
  perform public._audit(uid, 'vip_call.publish', 'vip_call', p_id::text, null);
end $$;

create or replace function public.tb_create(secret text, p jsonb) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); c record; new_id uuid; syms text[]; pub boolean := coalesce((p->>'public')::boolean, false); src uuid := nullif(p->>'copied_from','')::uuid; nm text;
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into c from public.broker_connections where id = (p->>'connection_id')::uuid and user_id = uid;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.status <> 'active' then raise exception 'invalid_key' using errcode = '22023'; end if;
  if not c.trading_enabled then raise exception 'trading_disabled' using errcode = '22023'; end if;
  if (p->>'leverage')::int > c.max_leverage then raise exception 'leverage_too_high' using errcode = '22023'; end if;
  if c.exchange <> 'demo' and public.current_plan(uid) = 'free' and not public.is_admin(uid) then raise exception 'bots_plan' using errcode = '42501'; end if;
  if pub and public.current_plan(uid) = 'free' and not public.is_admin(uid) then raise exception 'publish_plan' using errcode = '42501'; end if;
  if (select count(*) from public.trade_bots where user_id = uid and status in ('starting','running','stopping')) >= 10 then raise exception 'too_many_bots' using errcode = '22023'; end if;
  syms := array(select jsonb_array_elements_text(p->'symbols'));
  if exists (select 1 from public.trade_bots b where b.connection_id = c.id and b.status in ('starting','running','stopping','error') and b.symbols && syms) then raise exception 'symbol_busy' using errcode = '22023'; end if;
  if src is not null and not exists (select 1 from public.trade_bots where id = src and public) then src := null; end if;
  select left(coalesce(nullif(split_part(btrim(pr.name), ' ', 1), ''), 'Trader'), 40) into nm from public.profiles pr where pr.id = uid;
  insert into public.trade_bots (user_id, connection_id, type, symbol, symbols, params, investment, leverage, public, title, owner_name, copied_from, started_at)
  values (uid, c.id, p->>'type', p->>'symbol', syms, p->'params', (p->>'investment')::numeric, (p->>'leverage')::int, pub, nullif(left(btrim(coalesce(p->>'title','')), 60), ''), coalesce(nm, 'Trader'), src, now())
  returning id into new_id;
  if src is not null then update public.trade_bots set copies = copies + 1 where id = src; end if;
  insert into public.trade_bot_events (bot_id, kind, message) values (new_id, 'created', case when src is null then 'Robô criado.' else 'Robô copiado de um robô público.' end);
  return new_id;
end $$;

create or replace function public.tb_publish(p_id uuid, p_public boolean, p_title text) returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if p_public and public.current_plan(auth.uid()) = 'free' and not public.is_admin(auth.uid()) then raise exception 'publish_plan' using errcode = '42501'; end if;
  update public.trade_bots set public = p_public, title = coalesce(nullif(left(btrim(coalesce(p_title,'')), 60), ''), title), updated_at = now() where id = p_id and user_id = auth.uid();
end $$;
