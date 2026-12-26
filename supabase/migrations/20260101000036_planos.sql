-- =====================================================================
-- Planos (dez/2026): FREE treina na demo; PRO conecta a corretora e opera manualmente, com 10 mensagens e 10 análises de IA por dia;
-- MAX tem IA sem limite diário, IA 24h ao vivo, robôs na conta real e o Radar no PC.
-- As cotas passam a ser POR DIA (horário de Brasília). messages_used continua somando o total da conta (aparece no Admin).
-- =====================================================================
alter table public.subscription_plans add column if not exists ai_analysis_limit integer;
update public.subscription_plans set ai_message_limit = 3,    ai_analysis_limit = 1,    features = '{"demo":true,"calls":false,"broker_api":false,"bots":false,"ai24_live":false,"radar":false}' where id = 'free';
update public.subscription_plans set ai_message_limit = 10,   ai_analysis_limit = 10,   features = '{"demo":true,"calls":true,"broker_api":true,"bots":false,"ai24_live":false,"radar":false}' where id = 'pro';
update public.subscription_plans set ai_message_limit = null, ai_analysis_limit = null, features = '{"demo":true,"calls":true,"broker_api":true,"bots":true,"ai24_live":true,"radar":true}' where id = 'max';

alter table public.ai_usage add column if not exists day date not null default (now() at time zone 'America/Sao_Paulo')::date,
  add column if not exists day_messages integer not null default 0 check (day_messages >= 0), add column if not exists day_analyses integer not null default 0 check (day_analyses >= 0);
create or replace function public._br_today() returns date language sql stable set search_path = public as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create or replace function public.ai_quota() returns table (plan text, used integer, msg_limit integer, remaining integer)
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); p text; lim integer; u integer;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  p := public.current_plan(uid);
  select ai_message_limit into lim from public.subscription_plans where id = p;
  select coalesce((select a.day_messages from public.ai_usage a where a.user_id = uid and a.day = public._br_today()), 0) into u;
  return query select p, u, lim, case when lim is null then null else greatest(lim - u, 0) end;
end $$;
create or replace function public.ai_analysis_quota() returns table (plan text, used integer, max_day integer, remaining integer)
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); p text; lim integer; u integer;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  p := public.current_plan(uid);
  select ai_analysis_limit into lim from public.subscription_plans where id = p;
  select coalesce((select a.day_analyses from public.ai_usage a where a.user_id = uid and a.day = public._br_today()), 0) into u;
  return query select p, u, lim, case when lim is null then null else greatest(lim - u, 0) end;
end $$;

-- Linha do dia travada para esta transação (vira o dia zerando as contagens). Só as funções abaixo usam.
create or replace function public._ai_usage_today(uid uuid) returns public.ai_usage language plpgsql volatile security definer set search_path = public as $$
declare r public.ai_usage;
begin
  insert into public.ai_usage (user_id) values (uid) on conflict (user_id) do nothing;
  select * into r from public.ai_usage where user_id = uid for update;
  if r.day <> public._br_today() then update public.ai_usage set day = public._br_today(), day_messages = 0, day_analyses = 0 where user_id = uid returning * into r; end if;
  return r;
end $$;
create or replace function public.ai_try_consume() returns table (allowed boolean, plan text, used integer, msg_limit integer, remaining integer)
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); p text; lim integer; u integer;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  u := (public._ai_usage_today(uid)).day_messages; p := public.current_plan(uid);
  select ai_message_limit into lim from public.subscription_plans where id = p;
  if lim is not null and u >= lim then return query select false, p, u, lim, 0; return; end if;
  update public.ai_usage a set messages_used = a.messages_used + 1, day_messages = a.day_messages + 1, last_message_at = now(), updated_at = now() where a.user_id = uid returning a.day_messages into u;
  return query select true, p, u, lim, case when lim is null then null else greatest(lim - u, 0) end;
end $$;
create or replace function public.ai_analysis_try_consume() returns table (allowed boolean, plan text, used integer, max_day integer, remaining integer)
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); p text; lim integer; u integer;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  u := (public._ai_usage_today(uid)).day_analyses; p := public.current_plan(uid);
  select ai_analysis_limit into lim from public.subscription_plans where id = p;
  if lim is not null and u >= lim then return query select false, p, u, lim, 0; return; end if;
  update public.ai_usage a set day_analyses = a.day_analyses + 1, updated_at = now() where a.user_id = uid returning a.day_analyses into u;
  return query select true, p, u, lim, case when lim is null then null else greatest(lim - u, 0) end;
end $$;
create or replace function public.ai_release(secret text) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  update public.ai_usage set messages_used = greatest(messages_used - 1, 0), day_messages = greatest(day_messages - 1, 0), updated_at = now() where user_id = uid;
end $$;
revoke execute on function public._br_today(), public._ai_usage_today(uuid) from public, anon, authenticated;
revoke execute on function public.ai_analysis_quota(), public.ai_analysis_try_consume() from public, anon;
grant execute on function public.ai_analysis_quota(), public.ai_analysis_try_consume() to authenticated;

-- IA 24h: histórico (operações encerradas) para quem tem conta; ao vivo só MAX e admins.
drop policy if exists "ai24_trades_select_subscribers" on public.ai24_trades;
drop policy if exists "ai24_runs_select_subscribers" on public.ai24_runs;
drop policy if exists "ai24_state_select_subscribers" on public.ai24_state;
create policy "ai24_trades_select" on public.ai24_trades for select to authenticated using (status <> 'open' or public.my_plan() = 'max' or public.am_admin());
create policy "ai24_runs_select_max" on public.ai24_runs for select to authenticated using (public.my_plan() = 'max' or public.am_admin());
create policy "ai24_state_select_max" on public.ai24_state for select to authenticated using (public.my_plan() = 'max' or public.am_admin());
create or replace function public._ai24_notify(p_kind text, p_title text, p_msg text, p_id uuid) returns void language sql volatile security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, category, title, message, target)
  select u.id, p_kind, 'market', left(p_title, 200), left(p_msg, 1000), '/ia-24h?s=' || p_id from auth.users u left join public.finder_alerts a on a.user_id = u.id
  where coalesce(a.inapp, true) and (public.current_plan(u.id) = 'max' or public.is_admin(u.id));
$$;
create or replace function public.finder_push_targets(secret text, p_quality smallint) returns table (endpoint text, p256dh text, auth text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return query select s.endpoint, s.p256dh, s.auth from public.push_subscriptions s join public.finder_alerts a on a.user_id = s.user_id
    where a.push and p_quality >= a.min_quality and (public.current_plan(s.user_id) = 'max' or public.is_admin(s.user_id));
end $$;

-- Radar (app do PC): só MAX (admins continuam).
drop policy if exists "app_downloads_insert_own_vip" on public.app_downloads;
create policy "app_downloads_insert_own_vip" on public.app_downloads for insert to authenticated with check (user_id = auth.uid() and (public.my_plan() = 'max' or public.am_admin()));
do $$ begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    drop policy if exists "apps_read_vip" on storage.objects;
    create policy "apps_read_vip" on storage.objects for select to authenticated using (bucket_id = 'apps' and (public.my_plan() = 'max' or public.am_admin()));
  end if;
end $$;

-- Robôs: conta real e publicar na vitrine são do MAX; na conta demo todos criam.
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
  if c.exchange <> 'demo' and public.current_plan(uid) <> 'max' and not public.is_admin(uid) then raise exception 'bots_plan' using errcode = '42501'; end if;
  if pub and public.current_plan(uid) <> 'max' and not public.is_admin(uid) then raise exception 'publish_plan' using errcode = '42501'; end if;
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
  if p_public and public.current_plan(auth.uid()) <> 'max' and not public.is_admin(auth.uid()) then raise exception 'publish_plan' using errcode = '42501'; end if;
  update public.trade_bots set public = p_public, title = coalesce(nullif(left(btrim(coalesce(p_title,'')), 60), ''), title), updated_at = now() where id = p_id and user_id = auth.uid();
end $$;
