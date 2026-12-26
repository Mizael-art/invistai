-- =====================================================================
-- Bot SIMULADO (paper trading). Nenhuma ordem real: só registra o que o bot faria, com custos estimados.
-- Escrita só pelo servidor com o segredo (mesmo de _billing_auth); leitura pelo dono/admin via bot_view().
-- =====================================================================
create table if not exists public.bot_accounts (
  id text primary key, name text not null, description text not null default '', validated boolean not null default false,
  start_equity numeric not null, equity numeric not null, peak numeric not null, paused boolean not null default false, pause_reason text,
  config jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.bot_positions (
  id uuid primary key default gen_random_uuid(), account_id text not null references public.bot_accounts(id) on delete cascade,
  strategy_id text not null, symbol text not null, side text not null check (side in ('long','short')), status text not null default 'open' check (status in ('open','closed')),
  entry numeric not null, qty numeric not null, stop numeric not null, initial_stop numeric not null, target numeric, trail_atr numeric, risk_usd numeric not null,
  opened_at timestamptz not null, signal_bar timestamptz not null, max_until timestamptz, last_check timestamptz not null,
  closed_at timestamptz, exit numeric, pnl numeric, r numeric, fees numeric, funding numeric, reason text, why text);
create unique index if not exists bot_positions_one_open on public.bot_positions(account_id, strategy_id, symbol) where status = 'open';
create index if not exists bot_positions_acc on public.bot_positions(account_id, status, opened_at desc);
create table if not exists public.bot_events (id bigserial primary key, at timestamptz not null default now(), account_id text, kind text not null, message text not null, data jsonb);
create index if not exists bot_events_at on public.bot_events(at desc);
create table if not exists public.bot_equity (account_id text not null references public.bot_accounts(id) on delete cascade, at timestamptz not null, equity numeric not null, open_positions int not null default 0, primary key (account_id, at));
create table if not exists public.bot_state (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
alter table public.bot_accounts enable row level security; alter table public.bot_positions enable row level security; alter table public.bot_events enable row level security;
alter table public.bot_equity enable row level security; alter table public.bot_state enable row level security;
revoke all on public.bot_accounts, public.bot_positions, public.bot_events, public.bot_equity, public.bot_state from anon, authenticated;

-- Leitura completa para o servidor do bot.
create or replace function public.bot_load(secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return jsonb_build_object(
    'accounts', coalesce((select jsonb_agg(to_jsonb(a)) from public.bot_accounts a), '[]'::jsonb),
    'open', coalesce((select jsonb_agg(to_jsonb(p)) from public.bot_positions p where p.status = 'open'), '[]'::jsonb),
    'state', coalesce((select jsonb_object_agg(key, value) from public.bot_state), '{}'::jsonb));
end $$;

-- Aplica um lote de mudanças (atômico): contas, posições abertas/fechadas/atualizadas, eventos, patrimônio e estado.
create or replace function public.bot_apply(secret text, ops jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
declare x jsonb;
begin
  perform public._billing_auth(secret);
  for x in select * from jsonb_array_elements(coalesce(ops->'accounts', '[]')) loop
    insert into public.bot_accounts (id, name, description, validated, start_equity, equity, peak, paused, pause_reason, config)
    values (x->>'id', x->>'name', coalesce(x->>'description',''), coalesce((x->>'validated')::boolean,false), (x->>'start_equity')::numeric, (x->>'equity')::numeric, (x->>'peak')::numeric, coalesce((x->>'paused')::boolean,false), x->>'pause_reason', coalesce(x->'config','{}'))
    on conflict (id) do update set name = excluded.name, description = excluded.description, validated = excluded.validated, equity = excluded.equity, peak = excluded.peak,
      paused = excluded.paused, pause_reason = excluded.pause_reason, config = excluded.config, updated_at = now();
  end loop;
  for x in select * from jsonb_array_elements(coalesce(ops->'open', '[]')) loop
    insert into public.bot_positions (id, account_id, strategy_id, symbol, side, entry, qty, stop, initial_stop, target, trail_atr, risk_usd, opened_at, signal_bar, max_until, last_check, why)
    values ((x->>'id')::uuid, x->>'account_id', x->>'strategy_id', x->>'symbol', x->>'side', (x->>'entry')::numeric, (x->>'qty')::numeric, (x->>'stop')::numeric, (x->>'stop')::numeric,
      nullif(x->>'target','')::numeric, nullif(x->>'trail_atr','')::numeric, (x->>'risk_usd')::numeric, (x->>'opened_at')::timestamptz, (x->>'signal_bar')::timestamptz, nullif(x->>'max_until','')::timestamptz, (x->>'last_check')::timestamptz, x->>'why')
    on conflict do nothing;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(ops->'update', '[]')) loop
    update public.bot_positions set stop = coalesce((x->>'stop')::numeric, stop), last_check = coalesce((x->>'last_check')::timestamptz, last_check),
      status = coalesce(x->>'status', status), closed_at = coalesce((x->>'closed_at')::timestamptz, closed_at), exit = coalesce((x->>'exit')::numeric, exit),
      pnl = coalesce((x->>'pnl')::numeric, pnl), r = coalesce((x->>'r')::numeric, r), fees = coalesce((x->>'fees')::numeric, fees), funding = coalesce((x->>'funding')::numeric, funding), reason = coalesce(x->>'reason', reason)
    where id = (x->>'id')::uuid and status = 'open';
  end loop;
  for x in select * from jsonb_array_elements(coalesce(ops->'events', '[]')) loop
    insert into public.bot_events (account_id, kind, message, data) values (x->>'account_id', x->>'kind', left(x->>'message', 500), x->'data');
  end loop;
  for x in select * from jsonb_array_elements(coalesce(ops->'equity', '[]')) loop
    insert into public.bot_equity (account_id, at, equity, open_positions) values (x->>'account_id', (x->>'at')::timestamptz, (x->>'equity')::numeric, coalesce((x->>'open_positions')::int,0)) on conflict do nothing;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(ops->'state', '[]')) loop
    insert into public.bot_state (key, value) values (x->>'key', x->'value') on conflict (key) do update set value = excluded.value, updated_at = now();
  end loop;
  delete from public.bot_events where at < now() - interval '90 days';
end $$;

-- Painel: só administradores (dono) leem. Tudo é simulação.
create or replace function public.bot_view() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_admin(auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'accounts', coalesce((select jsonb_agg(to_jsonb(a) order by a.validated desc, a.id) from public.bot_accounts a), '[]'::jsonb),
    'positions', coalesce((select jsonb_agg(to_jsonb(p) order by p.opened_at desc) from (select * from public.bot_positions order by opened_at desc limit 300) p), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(to_jsonb(e) order by e.at desc) from (select * from public.bot_events order by at desc limit 120) e), '[]'::jsonb),
    'equity', coalesce((select jsonb_agg(jsonb_build_array(q.account_id, q.at, q.equity) order by q.at) from public.bot_equity q where q.at > now() - interval '60 days'), '[]'::jsonb),
    'state', coalesce((select jsonb_object_agg(key, value) from public.bot_state where key like 'meta:%'), '{}'::jsonb));
end $$;
revoke execute on function public.bot_load(text), public.bot_apply(text, jsonb) from public;
grant execute on function public.bot_load(text), public.bot_apply(text, jsonb) to anon, authenticated;
revoke execute on function public.bot_view() from public, anon; grant execute on function public.bot_view() to authenticated;
