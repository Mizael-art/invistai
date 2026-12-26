-- =====================================================================
-- Confiança: vitrine de robôs só com histórico mínimo (7 dias) + curva e pior queda; histórico público das análises da IA.
-- =====================================================================
create or replace function public.tb_public(p_type text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'type', b.type, 'symbol', b.symbol, 'symbols', b.symbols, 'params', b.params, 'leverage', b.leverage,
      'title', b.title, 'owner', b.owner_name, 'status', b.status, 'copies', b.copies, 'started_at', b.started_at, 'stopped_at', b.stopped_at,
      'roi', round(((b.realized + b.unrealized) / nullif(b.investment, 0)) * 100, 2), 'pnl', round(b.realized + b.unrealized, 4), 'min_investment', b.investment,
      'maxdd', coalesce((b.state->>'maxdd')::numeric, 0), 'pnl_source', coalesce(b.state->>'pnl_source', 'estimado'),
      'curve', coalesce((select jsonb_agg(c.v order by c.i) from jsonb_array_elements(coalesce(b.state->'curve', '[]'::jsonb)) with ordinality as c(v, i) where c.i % 6 = 0 or c.i = jsonb_array_length(b.state->'curve')), '[]'::jsonb))
    order by (b.status in ('running','starting')) desc, b.copies desc, b.created_at desc), '[]'::jsonb)
  from (select * from public.trade_bots where public and (p_type is null or type = p_type) and status <> 'error'
          and started_at <= now() - interval '7 days' and (stopped_at is null or stopped_at - started_at >= interval '7 days')
        order by copies desc, created_at desc limit 60) b;
$$;

create table if not exists public.ai_calls (id uuid primary key default gen_random_uuid(), symbol text not null check (symbol ~ '^[A-Z0-9]{2,20}USDT$'),
  side text not null check (side in ('long','short')), mode text not null check (mode in ('scalp','day','swing','hold')), entry numeric not null check (entry > 0),
  entry_type text not null check (entry_type in ('mercado','limite')), stop numeric not null check (stop > 0), target numeric not null check (target > 0), rr numeric,
  quality smallint, fallback boolean not null default false, created_at timestamptz not null default now(), expires_at timestamptz not null,
  status text not null default 'open' check (status in ('open','filled','target','stop','expired','not_filled')), filled_at timestamptz, exit numeric, r numeric, closed_at timestamptz);
create index if not exists ai_calls_open on public.ai_calls(created_at) where status in ('open','filled');
create index if not exists ai_calls_recent on public.ai_calls(created_at desc);
alter table public.ai_calls enable row level security; revoke all on public.ai_calls from anon, authenticated;
-- Registra as análises entregues (uma por contrato/lado/modo a cada 4 h, para não contar repetição).
create or replace function public.ai_call_record(secret text, p_rows jsonb) returns int language plpgsql volatile security definer set search_path = public as $$
declare x jsonb; n int := 0;
begin perform public._billing_auth(secret);
  for x in select * from jsonb_array_elements(coalesce(p_rows,'[]')) loop
    if exists (select 1 from public.ai_calls where symbol = x->>'symbol' and side = x->>'side' and mode = x->>'mode' and created_at > now() - interval '4 hours') then continue; end if;
    insert into public.ai_calls (symbol, side, mode, entry, entry_type, stop, target, rr, quality, fallback, expires_at)
    values (x->>'symbol', x->>'side', x->>'mode', (x->>'entry')::numeric, x->>'entry_type', (x->>'stop')::numeric, (x->>'target')::numeric, (x->>'rr')::numeric, (x->>'quality')::smallint, coalesce((x->>'fallback')::boolean, false), (x->>'expires_at')::timestamptz);
    n := n + 1;
  end loop; return n; end $$;
create or replace function public.ai_calls_open(secret text) returns setof public.ai_calls language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); return query select * from public.ai_calls where status in ('open','filled') order by created_at limit 300; end $$;
create or replace function public.ai_calls_update(secret text, ops jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
declare x jsonb;
begin perform public._billing_auth(secret);
  for x in select * from jsonb_array_elements(coalesce(ops,'[]')) loop
    update public.ai_calls set status = x->>'status', filled_at = coalesce((x->>'filled_at')::timestamptz, filled_at), exit = coalesce((x->>'exit')::numeric, exit), r = coalesce((x->>'r')::numeric, r),
      closed_at = case when x->>'status' in ('target','stop','expired','not_filled') then now() else closed_at end where id = (x->>'id')::uuid and status in ('open','filled');
  end loop; end $$;
-- Público: números e as últimas 60 análises (todas, inclusive as perdedoras).
create or replace function public.ai_perf() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'since', (select min(created_at) from public.ai_calls),
    'total', (select count(*) from public.ai_calls),
    'by_mode', coalesce((select jsonb_object_agg(mode, jsonb_build_object('closed', closed, 'wins', wins, 'losses', losses, 'avg_r', avg_r, 'sum_r', sum_r)) from (
        select mode, count(*) filter (where status in ('target','stop','expired')) closed, count(*) filter (where status = 'target') wins, count(*) filter (where status = 'stop') losses,
          round(avg(r) filter (where status in ('target','stop','expired')), 3) avg_r, round(sum(r) filter (where status in ('target','stop','expired')), 2) sum_r from public.ai_calls group by mode) m), '{}'::jsonb),
    'open', (select count(*) from public.ai_calls where status in ('open','filled')),
    'not_filled', (select count(*) from public.ai_calls where status = 'not_filled'),
    'recent', coalesce((select jsonb_agg(to_jsonb(c) - 'id' order by c.created_at desc) from (select * from public.ai_calls order by created_at desc limit 60) c), '[]'::jsonb));
$$;
revoke execute on function public.ai_call_record(text, jsonb), public.ai_calls_open(text), public.ai_calls_update(text, jsonb), public.ai_perf() from public, anon;
grant execute on function public.ai_call_record(text, jsonb), public.ai_calls_open(text), public.ai_calls_update(text, jsonb) to anon, authenticated;
grant execute on function public.ai_perf() to anon, authenticated;
