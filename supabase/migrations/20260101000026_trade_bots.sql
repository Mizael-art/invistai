-- =====================================================================
-- Robôs de trade na conta REAL (Grid, DCA/Martingale e Combo), estilo Bybit, com cópia de robôs públicos.
-- Segurança: criar só pelo servidor (segredo + usuário logado) depois de validar parâmetros na corretora;
-- o motor (agendador) lê credenciais só com o segredo; dono lê/para os próprios; lista pública sem dados pessoais.
-- =====================================================================
create table if not exists public.trade_bots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid references public.broker_connections(id) on delete set null,
  type text not null check (type in ('grid','dca','combo')),
  symbol text not null check (symbol ~ '^[A-Z0-9]{2,20}USDT$'),
  symbols text[] not null,
  params jsonb not null,
  investment numeric not null check (investment > 0 and investment <= 1000000),
  leverage int not null check (leverage between 1 and 125),
  status text not null default 'starting' check (status in ('starting','running','stopping','stopped','error')),
  state jsonb not null default '{}'::jsonb,
  realized numeric not null default 0, unrealized numeric not null default 0,
  error text, stop_reason text,
  public boolean not null default false,
  title text check (char_length(title) <= 60),
  owner_name text check (char_length(owner_name) <= 40),
  copied_from uuid references public.trade_bots(id) on delete set null,
  copies int not null default 0,
  created_at timestamptz not null default now(), started_at timestamptz, stopped_at timestamptz,
  last_tick_at timestamptz, updated_at timestamptz not null default now());
create index if not exists trade_bots_user on public.trade_bots(user_id, created_at desc);
create index if not exists trade_bots_active on public.trade_bots(status, last_tick_at) where status in ('starting','running','stopping');
create index if not exists trade_bots_public on public.trade_bots(type, copies desc) where public;
create table if not exists public.trade_bot_events (id bigserial primary key, bot_id uuid not null references public.trade_bots(id) on delete cascade, at timestamptz not null default now(), kind text not null, message text not null, data jsonb);
create index if not exists trade_bot_events_bot on public.trade_bot_events(bot_id, at desc);
alter table public.trade_bots enable row level security; alter table public.trade_bot_events enable row level security;
revoke all on public.trade_bots, public.trade_bot_events from anon, authenticated;

-- Criação (o servidor já validou os parâmetros na corretora). Regras do banco: conexão do próprio usuário, ativa e com envio ligado;
-- alavancagem ≤ limite da conexão; até 10 robôs ativos; um robô por contrato em cada conexão (modo de posição única);
-- publicar só para assinantes VIP (pro) e MAX.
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
  if pub and public.current_plan(uid) not in ('pro','max') and not public.is_admin(uid) then raise exception 'publish_plan' using errcode = '42501'; end if;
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

-- Parar (dono): o motor cancela as ordens do robô e fecha a posição dele no próximo ciclo.
create or replace function public.tb_stop(p_id uuid) returns int language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  update public.trade_bots set status = 'stopping', stop_reason = 'Parado pelo usuário.', updated_at = now()
    where user_id = auth.uid() and status in ('starting','running','error') and (p_id is null or id = p_id);
  get diagnostics n = row_count; return n;
end $$;
-- Publicar / deixar privado (dono, VIP/MAX).
create or replace function public.tb_publish(p_id uuid, p_public boolean, p_title text) returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if p_public and public.current_plan(auth.uid()) not in ('pro','max') and not public.is_admin(auth.uid()) then raise exception 'publish_plan' using errcode = '42501'; end if;
  update public.trade_bots set public = p_public, title = coalesce(nullif(left(btrim(coalesce(p_title,'')), 60), ''), title), updated_at = now() where id = p_id and user_id = auth.uid();
end $$;
-- Meus robôs com o registro recente.
create or replace function public.tb_mine() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('bot', to_jsonb(b) - 'state' - 'user_id' || jsonb_build_object('summary', b.state->'summary'),
      'events', coalesce((select jsonb_agg(to_jsonb(e) - 'bot_id' order by e.at desc) from (select * from public.trade_bot_events where bot_id = b.id order by at desc limit 30) e), '[]'::jsonb)) order by b.created_at desc)
    from (select * from public.trade_bots where user_id = auth.uid() order by created_at desc limit 50) b), '[]'::jsonb);
end $$;
-- Vitrine pública (qualquer visitante): sem usuário, conexão, estado nem capital exato — só desempenho e parâmetros para copiar.
create or replace function public.tb_public(p_type text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'type', b.type, 'symbol', b.symbol, 'symbols', b.symbols, 'params', b.params, 'leverage', b.leverage,
      'title', b.title, 'owner', b.owner_name, 'status', b.status, 'copies', b.copies, 'started_at', b.started_at, 'stopped_at', b.stopped_at,
      'roi', round(((b.realized + b.unrealized) / nullif(b.investment, 0)) * 100, 2), 'pnl', round(b.realized + b.unrealized, 4), 'min_investment', b.investment)
    order by (b.status in ('running','starting')) desc, b.copies desc, b.created_at desc), '[]'::jsonb)
  from (select * from public.trade_bots where public and (p_type is null or type = p_type) and status <> 'error' order by copies desc, created_at desc limit 60) b;
$$;

-- Motor: carrega robôs ativos com as credenciais cifradas da conexão (só com o segredo).
create or replace function public.tb_load(secret text, p_limit int) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return coalesce((select jsonb_agg(jsonb_build_object('bot', to_jsonb(b), 'conn', case when c.id is null then null else jsonb_build_object('exchange', c.exchange, 'env', c.env, 'key_enc', c.key_enc,
      'secret_enc', c.secret_enc, 'trading_enabled', c.trading_enabled, 'status', c.status, 'max_leverage', c.max_leverage) end))
    from (select * from public.trade_bots where status in ('starting','running','stopping') order by last_tick_at nulls first limit greatest(1, least(p_limit, 200))) b
    left join public.broker_connections c on c.id = b.connection_id), '[]'::jsonb);
end $$;
-- Motor: grava o resultado de cada robô e o registro.
create or replace function public.tb_save(secret text, ops jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
declare x jsonb; e jsonb;
begin
  perform public._billing_auth(secret);
  for x in select * from jsonb_array_elements(coalesce(ops, '[]')) loop
    update public.trade_bots set
      status = case when status = 'stopping' and x->>'status' in ('running','starting') then status else x->>'status' end,   -- "parar" pedido no meio do ciclo prevalece
      state = coalesce(x->'state', state), realized = realized + coalesce((x->>'realized_delta')::numeric, 0), unrealized = coalesce((x->>'unrealized')::numeric, unrealized),
      error = x->>'error', stop_reason = coalesce(x->>'stop_reason', stop_reason), last_tick_at = now(), updated_at = now(),
      stopped_at = case when x->>'status' = 'stopped' then now() else stopped_at end
    where id = (x->>'id')::uuid;
    for e in select * from jsonb_array_elements(coalesce(x->'events', '[]')) loop
      insert into public.trade_bot_events (bot_id, kind, message, data) values ((x->>'id')::uuid, left(e->>'kind', 20), left(e->>'message', 500), e->'data');
    end loop;
  end loop;
  delete from public.trade_bot_events where at < now() - interval '120 days';
end $$;

revoke execute on function public.tb_create(text, jsonb), public.tb_stop(uuid), public.tb_publish(uuid, boolean, text), public.tb_mine(), public.tb_public(text), public.tb_load(text, int), public.tb_save(text, jsonb) from public, anon;
grant execute on function public.tb_create(text, jsonb), public.tb_stop(uuid), public.tb_publish(uuid, boolean, text), public.tb_mine() to authenticated;
grant execute on function public.tb_public(text) to anon, authenticated;
grant execute on function public.tb_load(text, int), public.tb_save(text, jsonb) to anon, authenticated;

-- Agendador: a cada minuto (o segredo é colocado direto no banco de produção, fora do repositório).
-- select cron.schedule('tradeon-tradebots-tick', '* * * * *', $$select net.http_get(url := 'https://tradeon-coral.vercel.app/api/tradebots/tick?k=SEGREDO', timeout_milliseconds := 60000)$$);
