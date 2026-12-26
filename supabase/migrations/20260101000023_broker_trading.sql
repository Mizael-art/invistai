-- =====================================================================
-- Envio de ordens às corretoras (futuros perpétuos USDT). Desligado por padrão em cada conexão.
--  * Conexão: ambiente (real/testnet), envio habilitado (opt-in do dono), limites do dono: risco máximo por ordem,
--    ordens por dia e alavancagem máxima. Nenhum desses limites pode ser alterado pela IA (só pelo dono, via broker_trading_set).
--  * broker_orders: trilha de auditoria de cada ordem com ID idempotente (client_order_id único). Só o servidor escreve
--    (funções com o segredo de servidor); o dono lê as próprias.
-- =====================================================================
alter table public.broker_connections add column if not exists env text not null default 'live' check (env in ('live','testnet'));
alter table public.broker_connections add column if not exists trading_enabled boolean not null default false;
alter table public.broker_connections add column if not exists max_order_risk_usd numeric(12,2) not null default 20 check (max_order_risk_usd > 0 and max_order_risk_usd <= 100000);
alter table public.broker_connections add column if not exists max_orders_day int not null default 20 check (max_orders_day between 1 and 200);
alter table public.broker_connections add column if not exists max_leverage int not null default 10 check (max_leverage between 1 and 50);
alter table public.broker_connections drop constraint if exists broker_connections_user_id_exchange_key_hint_key;
alter table public.broker_connections add constraint broker_connections_user_ex_env_key unique (user_id, exchange, env, key_hint);
grant select (env, trading_enabled, max_order_risk_usd, max_orders_day, max_leverage) on public.broker_connections to authenticated;

create table if not exists public.broker_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid references public.broker_connections(id) on delete set null,
  exchange text not null check (exchange in ('bybit','binance')),
  env text not null check (env in ('live','testnet')),
  source text not null check (source in ('site','radar')),
  client_order_id text not null unique check (client_order_id ~ '^[a-f0-9]{32}$'),
  symbol text not null check (symbol ~ '^[A-Z0-9]{2,20}USDT$'),
  side text not null check (side in ('long','short')),
  order_type text not null check (order_type in ('market','limit')),
  qty numeric not null check (qty > 0), price numeric, stop_loss numeric not null, take_profit numeric,
  leverage int not null check (leverage between 1 and 50),
  est_loss_usd numeric not null check (est_loss_usd >= 0),
  status text not null default 'pending' check (status in ('pending','accepted','filled','partially_filled','rejected','cancelled','unknown')),
  exchange_order_id text, avg_price numeric, filled_qty numeric, protection text check (protection in ('attached','placed','failed')),
  error text check (char_length(error) <= 200),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists broker_orders_user_idx on public.broker_orders (user_id, created_at desc);
alter table public.broker_orders enable row level security;
create policy "orders_select_own" on public.broker_orders for select using (auth.uid() = user_id);
revoke all on public.broker_orders from anon, authenticated;
grant select on public.broker_orders to authenticated;

-- Conexão: o ambiente entra na chave única; reconectar/trocar a chave DESLIGA o envio.
drop function if exists public.broker_save(text, text, text, text, text, text, jsonb, boolean, boolean);
create or replace function public.broker_save(secret text, p_exchange text, p_label text, p_key_hint text, p_key_enc text, p_secret_enc text, p_permissions jsonb, p_can_trade boolean, p_ip_restricted boolean, p_env text default 'live')
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); cid uuid;
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if (p_permissions->>'withdraw')::boolean is true then raise exception 'withdraw_enabled' using errcode = '22023'; end if;
  if coalesce(p_env, 'live') not in ('live','testnet') then raise exception 'invalid_env' using errcode = '22023'; end if;
  if (select count(*) from public.broker_connections where user_id = uid) >= 5 then raise exception 'too_many_connections' using errcode = '22023'; end if;
  insert into public.broker_connections (user_id, exchange, env, label, key_hint, key_enc, secret_enc, permissions, can_trade, ip_restricted, last_checked_at)
  values (uid, p_exchange, coalesce(p_env, 'live'), left(coalesce(p_label, ''), 60), p_key_hint, p_key_enc, p_secret_enc, coalesce(p_permissions, '{}'::jsonb), coalesce(p_can_trade, false), coalesce(p_ip_restricted, false), now())
  on conflict (user_id, exchange, env, key_hint) do update set key_enc = excluded.key_enc, secret_enc = excluded.secret_enc, permissions = excluded.permissions,
    can_trade = excluded.can_trade, ip_restricted = excluded.ip_restricted, status = 'active', last_error = null, last_checked_at = now(), label = excluded.label, trading_enabled = false
  returning id into cid;
  return cid;
end $$;

drop function if exists public.broker_credentials(text, uuid);
create or replace function public.broker_credentials(secret text, p_id uuid) returns table (exchange text, env text, key_enc text, secret_enc text, trading_enabled boolean, max_order_risk_usd numeric, max_orders_day int, max_leverage int, status text, can_trade boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return query select c.exchange, c.env, c.key_enc, c.secret_enc, c.trading_enabled, c.max_order_risk_usd, c.max_orders_day, c.max_leverage, c.status, c.can_trade
    from public.broker_connections c where c.id = p_id and c.user_id = auth.uid();
end $$;

-- Chave inválida ou sem permissão de negociação → envio desligado automaticamente.
create or replace function public.broker_mark(secret text, p_id uuid, p_status text, p_permissions jsonb, p_error text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  update public.broker_connections set status = p_status, permissions = coalesce(p_permissions, permissions), last_error = left(p_error, 80), last_checked_at = now(),
    can_trade = coalesce((p_permissions->>'spotTrade')::boolean or (p_permissions->>'futuresTrade')::boolean, can_trade),
    bots_allowed = case when p_status = 'invalid' then false else bots_allowed end,
    trading_enabled = case when p_status = 'invalid' or (p_permissions is not null and coalesce((p_permissions->>'futuresTrade')::boolean, false) = false) then false else trading_enabled end
  where id = p_id and user_id = auth.uid();
end $$;

-- Configuração de envio: só o dono. Ligar exige conexão ativa com permissão de negociação.
create or replace function public.broker_trading_set(p_id uuid, p_enabled boolean, p_max_risk numeric, p_max_orders int, p_max_leverage int) returns void
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); c record;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into c from public.broker_connections where id = p_id and user_id = uid for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_enabled and (c.status <> 'active' or not c.can_trade or coalesce((c.permissions->>'futuresTrade')::boolean, false) = false) then raise exception 'trade_permission_required' using errcode = '22023'; end if;
  if p_max_risk is not null and (p_max_risk <= 0 or p_max_risk > 100000) then raise exception 'invalid' using errcode = '22023'; end if;
  if p_max_orders is not null and (p_max_orders < 1 or p_max_orders > 200) then raise exception 'invalid' using errcode = '22023'; end if;
  if p_max_leverage is not null and (p_max_leverage < 1 or p_max_leverage > 50) then raise exception 'invalid' using errcode = '22023'; end if;
  update public.broker_connections set trading_enabled = coalesce(p_enabled, trading_enabled), max_order_risk_usd = coalesce(p_max_risk, max_order_risk_usd),
    max_orders_day = coalesce(p_max_orders, max_orders_day), max_leverage = coalesce(p_max_leverage, max_leverage) where id = p_id;
end $$;

-- Abre o registro da ordem ANTES de enviar. Idempotente pelo client_order_id: repetir devolve o registro existente (existing = true).
create or replace function public.broker_order_begin(secret text, p_conn uuid, p_client_id text, p_source text, p_symbol text, p_side text, p_type text, p_qty numeric, p_price numeric,
  p_sl numeric, p_tp numeric, p_leverage int, p_est_loss numeric)
returns table (id uuid, existing boolean, status text, exchange_order_id text, error text)
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); c record; o record; n int;
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into o from public.broker_orders bo where bo.client_order_id = p_client_id;
  if found then
    if o.user_id <> uid then raise exception 'conflict' using errcode = '23505'; end if;
    return query select o.id, true, o.status, o.exchange_order_id, o.error; return;
  end if;
  select * into c from public.broker_connections bc where bc.id = p_conn and bc.user_id = uid for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.status <> 'active' or not c.can_trade then raise exception 'trade_permission_required' using errcode = '22023'; end if;
  if not c.trading_enabled then raise exception 'trading_disabled' using errcode = '22023'; end if;
  if p_est_loss > c.max_order_risk_usd * 1.02 then raise exception 'risk_limit' using errcode = '22023'; end if;
  if p_leverage > c.max_leverage then raise exception 'leverage_limit' using errcode = '22023'; end if;
  select count(*) into n from public.broker_orders bo where bo.user_id = uid and bo.connection_id = p_conn and bo.created_at > now() - interval '24 hours';
  if n >= c.max_orders_day then raise exception 'daily_limit' using errcode = '22023'; end if;
  insert into public.broker_orders (user_id, connection_id, exchange, env, source, client_order_id, symbol, side, order_type, qty, price, stop_loss, take_profit, leverage, est_loss_usd)
  values (uid, p_conn, c.exchange, c.env, p_source, p_client_id, p_symbol, p_side, p_type, p_qty, p_price, p_sl, p_tp, p_leverage, p_est_loss) returning * into o;
  return query select o.id, false, o.status, o.exchange_order_id, o.error;
end $$;

create or replace function public.broker_order_update(secret text, p_id uuid, p_status text, p_exchange_order_id text, p_avg numeric, p_filled numeric, p_protection text, p_error text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  update public.broker_orders set status = p_status, exchange_order_id = coalesce(p_exchange_order_id, exchange_order_id), avg_price = coalesce(p_avg, avg_price),
    filled_qty = coalesce(p_filled, filled_qty), protection = coalesce(p_protection, protection), error = left(p_error, 200), updated_at = now()
  where id = p_id and user_id = auth.uid();
end $$;

revoke execute on function public.broker_save(text, text, text, text, text, text, jsonb, boolean, boolean, text), public.broker_credentials(text, uuid), public.broker_mark(text, uuid, text, jsonb, text),
  public.broker_trading_set(uuid, boolean, numeric, int, int), public.broker_order_begin(text, uuid, text, text, text, text, text, numeric, numeric, numeric, numeric, int, numeric),
  public.broker_order_update(text, uuid, text, text, numeric, numeric, text, text) from public, anon;
grant execute on function public.broker_save(text, text, text, text, text, text, jsonb, boolean, boolean, text), public.broker_credentials(text, uuid), public.broker_mark(text, uuid, text, jsonb, text),
  public.broker_trading_set(uuid, boolean, numeric, int, int), public.broker_order_begin(text, uuid, text, text, text, text, text, numeric, numeric, numeric, numeric, int, numeric),
  public.broker_order_update(text, uuid, text, text, numeric, numeric, text, text) to authenticated;
