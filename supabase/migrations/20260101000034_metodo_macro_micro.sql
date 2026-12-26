-- IA 24h com a regra nova (macro/micro): setup "recuo" e stop móvel gravado em cada passada. Registros antigos continuam com alvo fixo.
alter table public.ai24_trades drop constraint if exists ai24_trades_setup_check;
alter table public.ai24_trades add constraint ai24_trades_setup_check check (setup in ('recuo','continuacao','reversao','lateral'));
alter table public.ai24_trades add column if not exists trail numeric check (trail > 0);

create or replace function public.ai24_apply(secret text, ops jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare x jsonb; t public.ai24_trades; added jsonb := '[]'::jsonb; lbl text;
begin
  perform public._billing_auth(secret);
  for x in select * from jsonb_array_elements(coalesce(ops->'update', '[]')) loop
    update public.ai24_trades set last_check = coalesce((x->>'last_check')::timestamptz, last_check), last_price = coalesce((x->>'last_price')::numeric, last_price),
      best_r = greatest(best_r, coalesce((x->>'best_r')::numeric, best_r)), worst_r = least(worst_r, coalesce((x->>'worst_r')::numeric, worst_r)),
      status = coalesce(x->>'status', status), trail = coalesce((x->>'trail')::numeric, trail), exit = (x->>'exit')::numeric, r = (x->>'r')::numeric, closed_at = (x->>'closed_at')::timestamptz,
      pnl = case when approved and x->>'r' is not null then round((x->>'r')::numeric * risk_usd, 6) end
    where id = (x->>'id')::uuid and status = 'open' returning * into t;
    if t.id is not null and t.status <> 'open' and t.approved then
      lbl := case t.status when 'target' then 'bateu o alvo' when 'stop' then case when t.r > 0 then 'saiu no lucro pelo stop móvel' else 'foi no stop' end else 'encerrou no prazo' end;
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
        format('Entrada %s · Stop %s · sai por stop móvel, objetivo %s (simulação).', trim_scale(t.entry), trim_scale(t.stop), trim_scale(t.target)), t.id); end if;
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
