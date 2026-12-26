-- =====================================================================
-- Achador de calls: sinais automáticos de setups com entrada confirmada, acompanhados até alvo/stop.
--  * Só o servidor grava (RPCs protegidas pelo segredo do servidor — o mesmo de billing; sem service_role).
--  * Assinantes PRO/MAX (e admins) leem; cada um escolhe receber alerta no app e/ou no celular (web push).
--  * Resultado registrado de forma conservadora (stop antes de alvo quando ambos na mesma vela).
--  * Admin pode transformar um sinal em rascunho de Call VIP (revisão humana antes de publicar).
-- =====================================================================
create table if not exists public.call_signals (
  id uuid primary key default gen_random_uuid(),
  symbol text not null check (symbol ~ '^[A-Z0-9]{2,20}$'),
  display text not null check (display ~ '^[A-Z0-9]{1,12}/[A-Z0-9]{1,12}$'),
  side text not null check (side in ('long','short')),
  setup text not null check (setup in ('ob_retest','fvg_retest','bos_pullback','range_retest','sweep_choch')),
  htf_trend text not null check (htf_trend in ('up','down','range')),
  counter_trend boolean not null default false,
  entry numeric not null check (entry > 0),
  stop numeric not null check (stop > 0),
  targets numeric[] not null check (cardinality(targets) between 1 and 3),
  rr numeric not null check (rr > 0),
  risk_pct numeric not null check (risk_pct > 0),
  quality smallint not null check (quality between 0 and 100),
  evidence text[] not null default '{}' check (cardinality(evidence) <= 10),
  confirm_at timestamptz not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '72 hours',
  status text not null default 'active' check (status in ('active','target','partial','stopped','expired')),
  targets_hit smallint not null default 0 check (targets_hit between 0 and 3),
  exit_price numeric check (exit_price is null or exit_price > 0),
  last_price numeric check (last_price is null or last_price > 0),
  checked_at timestamptz,
  closed_at timestamptz,
  vip_call_id uuid references public.vip_calls(id) on delete set null,
  constraint call_signals_levels check (case side when 'long' then stop < entry and targets[1] > entry else stop > entry and targets[1] < entry end),
  unique (symbol, side, setup, confirm_at)
);
create index if not exists call_signals_created_idx on public.call_signals (created_at desc);
create index if not exists call_signals_active_idx on public.call_signals (status) where status = 'active';
alter table public.call_signals enable row level security;
create policy "call_signals_select_subscribers" on public.call_signals for select
  using (public.my_plan() in ('pro','max') or public.am_admin());
revoke all on public.call_signals from anon, authenticated;
grant select on public.call_signals to authenticated;

-- Execuções da varredura (transparência: "última varredura há X min", ativos analisados, falhas).
create table if not exists public.finder_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  scanned integer not null default 0, failed integer not null default 0, found integer not null default 0, tracked integer not null default 0,
  ms integer not null default 0, error text check (char_length(error) <= 120)
);
create index if not exists finder_runs_ran_idx on public.finder_runs (ran_at desc);
alter table public.finder_runs enable row level security;
create policy "finder_runs_select_subscribers" on public.finder_runs for select
  using (public.my_plan() in ('pro','max') or public.am_admin());
revoke all on public.finder_runs from anon, authenticated;
grant select on public.finder_runs to authenticated;

-- Preferências de alerta do usuário.
create table if not exists public.finder_alerts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  inapp boolean not null default true,
  push boolean not null default false,
  min_quality smallint not null default 60 check (min_quality between 55 and 100),
  updated_at timestamptz not null default now()
);
alter table public.finder_alerts enable row level security;
create policy "finder_alerts_own_select" on public.finder_alerts for select using (auth.uid() = user_id);
create policy "finder_alerts_own_insert" on public.finder_alerts for insert with check (auth.uid() = user_id);
create policy "finder_alerts_own_update" on public.finder_alerts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "finder_alerts_own_delete" on public.finder_alerts for delete using (auth.uid() = user_id);
revoke all on public.finder_alerts from anon, authenticated;
grant select, delete on public.finder_alerts to authenticated;
grant insert (user_id, inapp, push, min_quality) on public.finder_alerts to authenticated;
grant update (inapp, push, min_quality, updated_at) on public.finder_alerts to authenticated;

-- Inscrições de notificação no celular/navegador (Web Push). Chaves públicas do navegador; o usuário só vê/apaga as dele.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 800),
  p256dh text not null check (char_length(p256dh) between 40 and 200),
  auth text not null check (char_length(auth) between 10 and 100),
  user_agent text check (char_length(user_agent) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy "push_own_select" on public.push_subscriptions for select using (auth.uid() = user_id);
create policy "push_own_insert" on public.push_subscriptions for insert with check (auth.uid() = user_id);
create policy "push_own_delete" on public.push_subscriptions for delete using (auth.uid() = user_id);
revoke all on public.push_subscriptions from anon, authenticated;
grant select (id, user_id, endpoint, user_agent, created_at), delete on public.push_subscriptions to authenticated;
grant insert (user_id, endpoint, p256dh, auth, user_agent) on public.push_subscriptions to authenticated;

-- ---------------- RPCs do servidor (segredo) ----------------
create or replace function public.finder_state(secret text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'symbol', symbol, 'side', side, 'stop', stop, 'targets', targets, 'targets_hit', targets_hit,
    'created_at', created_at, 'confirm_at', confirm_at, 'expires_at', expires_at, 'checked_at', checked_at)) from public.call_signals where status = 'active'), '[]'::jsonb);
end $$;

-- Grava o sinal (idempotente por símbolo/lado/setup/vela de confirmação; um sinal ativo por símbolo) e avisa no app quem pediu.
create or replace function public.finder_insert(secret text, p jsonb) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare sid uuid; q smallint := (p->>'quality')::smallint; tg numeric[];
begin
  perform public._billing_auth(secret);
  if exists (select 1 from public.call_signals where symbol = p->>'symbol' and status = 'active') then return null; end if;
  select array_agg(x::numeric) into tg from jsonb_array_elements_text(p->'targets') x;
  insert into public.call_signals (symbol, display, side, setup, htf_trend, counter_trend, entry, stop, targets, rr, risk_pct, quality, evidence, confirm_at, last_price, checked_at)
  values (p->>'symbol', p->>'display', p->>'side', p->>'setup', p->>'htf_trend', coalesce((p->>'counter_trend')::boolean, false), (p->>'entry')::numeric, (p->>'stop')::numeric, tg,
    (p->>'rr')::numeric, (p->>'risk_pct')::numeric, q, coalesce((select array_agg(left(x, 300)) from jsonb_array_elements_text(p->'evidence') x), '{}'), (p->>'confirm_at')::timestamptz,
    (p->>'entry')::numeric, now())
  on conflict (symbol, side, setup, confirm_at) do nothing returning id into sid;
  if sid is null then return null; end if;
  insert into public.notifications (user_id, kind, category, title, message, target)
  select u.id, 'call_signal', 'market',
    left(format('Achador: %s %s confirmado', case p->>'side' when 'long' then 'COMPRA' else 'VENDA' end, p->>'display'), 200),
    left(format('Entrada %s · Stop %s · Alvo %s · R:R %s', p->>'entry', p->>'stop', tg[cardinality(tg)], p->>'rr'), 1000), '/achador?s=' || sid
  from auth.users u left join public.finder_alerts a on a.user_id = u.id     -- sem preferência salva = aviso no app ligado (qualidade mínima 60)
  where coalesce(a.inapp, true) and q >= coalesce(a.min_quality, 60) and (public.current_plan(u.id) in ('pro','max') or public.is_admin(u.id));
  return sid;
end $$;

create or replace function public.finder_update(secret text, p_id uuid, p_status text, p_targets_hit smallint, p_exit numeric, p_last numeric) returns void
language plpgsql volatile security definer set search_path = public as $$
declare c public.call_signals;
begin
  perform public._billing_auth(secret);
  if p_status not in ('active','target','partial','stopped','expired') then raise exception 'invalid_status' using errcode = '22023'; end if;
  select * into c from public.call_signals where id = p_id for update;
  if c.id is null or c.status <> 'active' then return; end if;
  update public.call_signals set status = p_status, targets_hit = greatest(targets_hit, least(coalesce(p_targets_hit, 0), cardinality(targets))),
    exit_price = case when p_status <> 'active' then p_exit else null end, last_price = coalesce(p_last, last_price), checked_at = now(),
    closed_at = case when p_status <> 'active' then now() else null end
  where id = p_id;
  if p_status in ('target','partial','stopped') then
    insert into public.notifications (user_id, kind, category, title, message, target)
    select u.id, 'call_signal_result', 'market',
      left(format('Achador: %s %s — %s', case c.side when 'long' then 'COMPRA' else 'VENDA' end, c.display,
        case p_status when 'target' then 'alvo final atingido' when 'partial' then format('%s alvo(s) e depois stop', greatest(c.targets_hit, p_targets_hit)) else 'stop atingido' end), 200),
      null, '/achador?s=' || c.id
    from auth.users u left join public.finder_alerts a on a.user_id = u.id
    where coalesce(a.inapp, true) and c.quality >= coalesce(a.min_quality, 60) and (public.current_plan(u.id) in ('pro','max') or public.is_admin(u.id));
  end if;
end $$;

create or replace function public.finder_push_targets(secret text, p_quality smallint) returns table (endpoint text, p256dh text, auth text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return query select s.endpoint, s.p256dh, s.auth from public.push_subscriptions s join public.finder_alerts a on a.user_id = s.user_id
    where a.push and p_quality >= a.min_quality and (public.current_plan(s.user_id) in ('pro','max') or public.is_admin(s.user_id));
end $$;

create or replace function public.finder_push_gone(secret text, p_endpoint text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  delete from public.push_subscriptions where endpoint = p_endpoint;
end $$;

create or replace function public.finder_log_run(secret text, p_scanned integer, p_failed integer, p_found integer, p_tracked integer, p_ms integer, p_error text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  insert into public.finder_runs (scanned, failed, found, tracked, ms, error) values (p_scanned, p_failed, p_found, p_tracked, p_ms, left(p_error, 120));
  delete from public.finder_runs where ran_at < now() - interval '7 days';
end $$;

-- Admin: transforma o sinal em RASCUNHO de Call VIP (o admin revisa e publica pelo fluxo normal).
create or replace function public.admin_signal_to_call(p_signal uuid) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := public._require_admin(); s public.call_signals; cid uuid;
begin
  select * into s from public.call_signals where id = p_signal for update;
  if s.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if s.vip_call_id is not null then return s.vip_call_id; end if;
  insert into public.vip_calls (market, symbol, direction, entry, stop, tp1, tp2, tp3, notes, analyst, created_by)
  values ('crypto_futures', s.display, s.side, s.entry, s.stop, s.targets[1], s.targets[2], s.targets[3],
    left('Gerada pelo Achador de calls (' || s.setup || ', qualidade ' || s.quality || '). ' || array_to_string(s.evidence, ' · '), 2000), 'Achador TRADEON (automático, revisado pelo admin)', uid)
  returning id into cid;
  update public.call_signals set vip_call_id = cid where id = p_signal;
  perform public._audit(uid, 'signal.to_call', 'call_signal', p_signal::text, jsonb_build_object('call', cid));
  return cid;
end $$;

revoke execute on function public.finder_state(text), public.finder_insert(text, jsonb), public.finder_update(text, uuid, text, smallint, numeric, numeric),
  public.finder_push_targets(text, smallint), public.finder_push_gone(text, text), public.finder_log_run(text, integer, integer, integer, integer, integer, text),
  public.admin_signal_to_call(uuid) from public;
-- chamadas pelo servidor sem sessão (agendador): o segredo é a proteção
grant execute on function public.finder_state(text), public.finder_insert(text, jsonb), public.finder_update(text, uuid, text, smallint, numeric, numeric),
  public.finder_push_targets(text, smallint), public.finder_push_gone(text, text), public.finder_log_run(text, integer, integer, integer, integer, integer, text) to anon, authenticated;
revoke execute on function public.admin_signal_to_call(uuid) from anon;
grant execute on function public.admin_signal_to_call(uuid) to authenticated;
