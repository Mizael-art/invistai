-- =====================================================================
-- IA 24h: a cada 5 minutos lê o mercado, registra toda entrada confirmada (aprovada ou bloqueada pelo risco) e acompanha até alvo/stop.
-- É SIMULAÇÃO: nenhuma ordem é enviada. Só o servidor grava (segredo, o mesmo de _billing_auth); assinantes PRO/MAX e admins leem.
-- Substitui o Achador de calls. As tabelas antigas (call_signals, finder_*) ficam: avisos no celular e o histórico usam parte delas.
-- =====================================================================
create table if not exists public.ai24_trades (
  id uuid primary key default gen_random_uuid(),
  symbol text not null check (symbol ~ '^[A-Z0-9]{2,20}USDT$'), tf text not null check (tf in ('60','240')), side text not null check (side in ('long','short')),
  setup text not null check (setup in ('continuacao','reversao','lateral')),
  entry numeric not null check (entry > 0), stop numeric not null check (stop > 0), target numeric not null check (target > 0), rr numeric not null check (rr > 0),
  approved boolean not null, blocks text[] not null default '{}' check (cardinality(blocks) <= 8), confidence text not null check (confidence in ('alta','média','baixa')),
  analysis jsonb not null default '{}'::jsonb, comment text check (char_length(comment) <= 3000), comment_by text check (char_length(comment_by) <= 80),
  bar_t timestamptz not null, opened_at timestamptz not null default now(), max_until timestamptz not null, last_check timestamptz not null default now(),
  status text not null default 'open' check (status in ('open','target','stop','expired')), last_price numeric, best_r numeric not null default 0, worst_r numeric not null default 0,
  exit numeric, r numeric, closed_at timestamptz,
  qty numeric not null default 0 check (qty >= 0), risk_usd numeric not null default 0 check (risk_usd >= 0), margin_usd numeric not null default 0, pnl numeric, -- conta demo da IA (só as aprovadas têm tamanho)
  constraint ai24_levels check (case side when 'long' then stop < entry and target > entry else stop > entry and target < entry end),
  unique (symbol, tf, side, setup, bar_t));
create unique index if not exists ai24_one_open on public.ai24_trades (symbol) where status = 'open';
create index if not exists ai24_trades_opened on public.ai24_trades (opened_at desc);
create table if not exists public.ai24_runs (id bigint generated always as identity primary key, ran_at timestamptz not null default now(), scanned int not null default 0, read int not null default 0,
  failed int not null default 0, waiting int not null default 0, opened int not null default 0, closed int not null default 0, ms int not null default 0, error text check (char_length(error) <= 160));
create index if not exists ai24_runs_ran on public.ai24_runs (ran_at desc);
create table if not exists public.ai24_state (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
alter table public.ai24_trades enable row level security; alter table public.ai24_runs enable row level security; alter table public.ai24_state enable row level security;
create policy "ai24_trades_select_subscribers" on public.ai24_trades for select using (public.my_plan() in ('pro','max') or public.am_admin());
create policy "ai24_runs_select_subscribers" on public.ai24_runs for select using (public.my_plan() in ('pro','max') or public.am_admin());
create policy "ai24_state_select_subscribers" on public.ai24_state for select using (public.my_plan() in ('pro','max') or public.am_admin());
revoke all on public.ai24_trades, public.ai24_runs, public.ai24_state from anon, authenticated;
grant select on public.ai24_trades, public.ai24_runs, public.ai24_state to authenticated;

create or replace function public.ai24_load(secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return jsonb_build_object(
    'open', coalesce((select jsonb_agg(to_jsonb(t)) from public.ai24_trades t where t.status = 'open'), '[]'::jsonb),
    'uncommented', coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.ai24_trades where comment is null and opened_at > now() - interval '1 hour' order by approved desc, opened_at desc limit 4) t), '[]'::jsonb),
    'today_r', coalesce((select sum(r) from public.ai24_trades where approved and closed_at >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'), 0),
    'pnl', coalesce((select sum(pnl) from public.ai24_trades where approved), 0),
    'pnl_month', coalesce((select sum(pnl) from public.ai24_trades where approved and closed_at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'), 0),
    'state', coalesce((select jsonb_object_agg(key, value) from public.ai24_state), '{}'::jsonb));
end $$;

-- Aviso na central do app: quem é PRO/MAX (ou admin) e não desligou os avisos. Só operações aprovadas avisam.
create or replace function public._ai24_notify(p_kind text, p_title text, p_msg text, p_id uuid) returns void language sql volatile security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, category, title, message, target)
  select u.id, p_kind, 'market', left(p_title, 200), left(p_msg, 1000), '/ia-24h?s=' || p_id from auth.users u left join public.finder_alerts a on a.user_id = u.id
  where coalesce(a.inapp, true) and (public.current_plan(u.id) in ('pro','max') or public.is_admin(u.id));
$$;

-- Aplica um ciclo inteiro (atômico). Devolve os trades que entraram de fato.
create or replace function public.ai24_apply(secret text, ops jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare x jsonb; t public.ai24_trades; added jsonb := '[]'::jsonb; lbl text;
begin
  perform public._billing_auth(secret);
  for x in select * from jsonb_array_elements(coalesce(ops->'update', '[]')) loop
    update public.ai24_trades set last_check = coalesce((x->>'last_check')::timestamptz, last_check), last_price = coalesce((x->>'last_price')::numeric, last_price),
      best_r = greatest(best_r, coalesce((x->>'best_r')::numeric, best_r)), worst_r = least(worst_r, coalesce((x->>'worst_r')::numeric, worst_r)),
      status = coalesce(x->>'status', status), exit = (x->>'exit')::numeric, r = (x->>'r')::numeric, closed_at = (x->>'closed_at')::timestamptz,
      pnl = case when approved and x->>'r' is not null then round((x->>'r')::numeric * risk_usd, 6) end
    where id = (x->>'id')::uuid and status = 'open' returning * into t;
    if t.id is not null and t.status <> 'open' and t.approved then
      lbl := case t.status when 'target' then 'bateu o alvo' when 'stop' then 'foi no stop' else 'encerrou no prazo' end;
      perform public._ai24_notify('ai24_close', format('IA 24h: %s %s', t.symbol, lbl), format('%s %s · resultado %s USDT (%sR) já com taxas, na conta demo da IA.', case t.side when 'long' then 'Long' else 'Short' end, t.symbol, replace(to_char(t.pnl, 'FMS9990D00'), '.', ','), replace(to_char(t.r, 'FMS90D00'), '.', ',')), t.id);
    end if;
    t := null;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(ops->'open', '[]')) loop
    insert into public.ai24_trades (symbol, tf, side, setup, entry, stop, target, rr, approved, blocks, confidence, analysis, bar_t, opened_at, max_until, last_check, last_price, qty, risk_usd, margin_usd)
    values (x->>'symbol', x->>'tf', x->>'side', x->>'setup', (x->>'entry')::numeric, (x->>'stop')::numeric, (x->>'target')::numeric, (x->>'rr')::numeric, (x->>'approved')::boolean,
      coalesce((select array_agg(left(b, 200)) from jsonb_array_elements_text(x->'blocks') b), '{}'), x->>'confidence', coalesce(x->'analysis', '{}'::jsonb), (x->>'bar_t')::timestamptz, (x->>'opened_at')::timestamptz,
      (x->>'max_until')::timestamptz, (x->>'opened_at')::timestamptz, (x->>'entry')::numeric,
      coalesce((x->>'qty')::numeric, 0), coalesce((x->>'risk_usd')::numeric, 0), coalesce((x->>'margin_usd')::numeric, 0))
    on conflict do nothing returning * into t;
    if t.id is not null then
      added := added || to_jsonb(t);
      if t.approved then perform public._ai24_notify('ai24_open', format('IA 24h: %s em %s', case t.side when 'long' then 'LONG' else 'SHORT' end, t.symbol),
        format('Entrada %s · Stop %s · Alvo %s (simulação).', trim_scale(t.entry), trim_scale(t.stop), trim_scale(t.target)), t.id); end if;
    end if;
    t := null;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(ops->'state', '[]')) loop
    insert into public.ai24_state (key, value) values (x->>'key', x->'value') on conflict (key) do update set value = excluded.value, updated_at = now();
  end loop;
  if ops ? 'run' then x := ops->'run';
    insert into public.ai24_runs (scanned, read, failed, waiting, opened, closed, ms, error) values (coalesce((x->>'scanned')::int,0), coalesce((x->>'read')::int,0), coalesce((x->>'failed')::int,0),
      coalesce((x->>'waiting')::int,0), jsonb_array_length(added), coalesce((x->>'closed')::int,0), coalesce((x->>'ms')::int,0), left(x->>'error', 160));
    delete from public.ai24_runs where ran_at < now() - interval '7 days';
  end if;
  return added;
end $$;
create or replace function public.ai24_comment(secret text, p_id uuid, p_text text, p_by text) returns void language plpgsql volatile security definer set search_path = public as $$
begin perform public._billing_auth(secret); update public.ai24_trades set comment = left(p_text, 3000), comment_by = left(p_by, 80) where id = p_id and comment is null; end $$;
revoke execute on function public._ai24_notify(text, text, text, uuid), public.ai24_load(text), public.ai24_apply(text, jsonb), public.ai24_comment(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.ai24_load(text), public.ai24_apply(text, jsonb), public.ai24_comment(text, uuid, text, text) to anon, authenticated;
-- Agendamento (aplicado em produção; reaproveita a chamada do bot, então o segredo não aparece aqui):
-- select cron.schedule('tradeon-ai24-tick', '2-59/5 * * * *', replace(command, '/api/bot/tick', '/api/ai24/tick')) from cron.job where jobname = 'tradeon-bot-tick';
