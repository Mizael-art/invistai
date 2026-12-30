-- App de PC: documentos da pessoa (estratégias, scripts, áreas de trabalho, diário) e alertas de estratégia que funcionam com o app fechado. Só acrescenta; nada existente muda.
create table if not exists public.pc_docs (user_id uuid not null references auth.users(id) on delete cascade, kind text not null check (kind in ('strategy','script','workspace','journal','experiment','monitor','scan','risk')),
  id text not null check (char_length(id) between 1 and 60), data jsonb not null, at bigint not null, primary key (user_id, kind, id));
alter table public.pc_docs enable row level security;
create policy "pc_docs_own" on public.pc_docs for select using (auth.uid() = user_id);
revoke all on public.pc_docs from anon, authenticated; grant select on public.pc_docs to authenticated;
-- Grava ou apaga documentos da própria pessoa. A versão mais nova vence. Os limites por tipo ficam aqui, não no aparelho.
create or replace function public.pc_docs_put(p_docs jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); x jsonb; k text; lim int;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if jsonb_typeof(p_docs) is distinct from 'array' or jsonb_array_length(p_docs) > 50 then raise exception 'invalid' using errcode = '22023'; end if;
  for x in select * from jsonb_array_elements(p_docs) loop
    k := x->>'kind';
    if (x->>'del')::boolean then delete from public.pc_docs where user_id = uid and kind = k and id = x->>'id' and at <= (x->>'at')::bigint; continue; end if;
    if pg_column_size(x->'data') > 260000 then raise exception 'too_big' using errcode = '22023'; end if;
    insert into public.pc_docs as d (user_id, kind, id, data, at) values (uid, k, x->>'id', coalesce(x->'data', 'null'::jsonb), (x->>'at')::bigint)
      on conflict (user_id, kind, id) do update set data = excluded.data, at = excluded.at where excluded.at > d.at;
  end loop;
  for k, lim in select * from (values ('strategy',400),('script',100),('workspace',60),('journal',3000),('experiment',300),('monitor',60),('scan',60),('risk',1)) v(a,b) loop
    if (select count(*) from public.pc_docs where user_id = uid and kind = k) > lim then raise exception 'too_many' using errcode = '22023'; end if;
  end loop;
end $$;
revoke all on function public.pc_docs_put(jsonb) from public, anon; grant execute on function public.pc_docs_put(jsonb) to authenticated;

create table if not exists public.strategy_alerts (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, name text not null check (char_length(name) between 1 and 80),
  strategy jsonb not null, symbols text[] not null check (cardinality(symbols) between 1 and 20), iv text not null check (iv in ('5','15','30','60','120','240','D','W')), active boolean not null default true, repeat boolean not null default true,
  expires_at timestamptz, created_at timestamptz not null default now(), last_at timestamptz, last_text text, state jsonb not null default '{}'::jsonb);
create index if not exists strategy_alerts_active on public.strategy_alerts(iv) where active;
create index if not exists strategy_alerts_user on public.strategy_alerts(user_id, created_at desc);
alter table public.strategy_alerts enable row level security;
create policy "strategy_alerts_own" on public.strategy_alerts for select using (auth.uid() = user_id);
create policy "strategy_alerts_drop" on public.strategy_alerts for delete using (auth.uid() = user_id);
revoke all on public.strategy_alerts from anon, authenticated; grant select, delete on public.strategy_alerts to authenticated;
create or replace function public.strategy_alert_create(p_name text, p_strategy jsonb, p_symbols text[], p_iv text, p_repeat boolean, p_expires timestamptz) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); nid uuid;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if (select count(*) from public.strategy_alerts where user_id = uid and active) >= 20 then raise exception 'too_many_alerts' using errcode = '22023'; end if;
  if pg_column_size(p_strategy) > 20000 or exists (select 1 from unnest(p_symbols) s where s !~ '^[A-Z0-9]{2,20}USDT$') then raise exception 'invalid' using errcode = '22023'; end if;
  insert into public.strategy_alerts (user_id, name, strategy, symbols, iv, repeat, expires_at) values (uid, left(btrim(p_name), 80), p_strategy, p_symbols, p_iv, coalesce(p_repeat, true), p_expires) returning id into nid; return nid;
end $$;
revoke all on function public.strategy_alert_create(text, jsonb, text[], text, boolean, timestamptz) from public, anon; grant execute on function public.strategy_alert_create(text, jsonb, text[], text, boolean, timestamptz) to authenticated;
-- Só o servidor, com o segredo, lê os alertas de todos e marca o que já avisou.
create or replace function public.strategy_alerts_load(secret text, p_ivs text[]) returns table (id uuid, user_id uuid, name text, strategy jsonb, symbols text[], iv text, repeat boolean, state jsonb, created_at timestamptz) language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); return query select a.id, a.user_id, a.name, a.strategy, a.symbols, a.iv, a.repeat, a.state, a.created_at from public.strategy_alerts a where a.active and a.iv = any(p_ivs) and (a.expires_at is null or a.expires_at > now()) order by a.last_at nulls first limit 400; end $$;
create or replace function public.strategy_alerts_save(secret text, ops jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
declare x jsonb;
begin
  perform public._billing_auth(secret);
  for x in select * from jsonb_array_elements(coalesce(ops,'[]')) loop
    update public.strategy_alerts set state = x->'state', last_at = case when (x->>'fired')::boolean then now() else last_at end, last_text = coalesce(left(x->>'text', 300), last_text), active = case when (x->>'fired')::boolean and not repeat then false else active end where id = (x->>'id')::uuid;
  end loop;
end $$;
revoke all on function public.strategy_alerts_load(text, text[]) from public; revoke all on function public.strategy_alerts_save(text, jsonb) from public;
grant execute on function public.strategy_alerts_load(text, text[]) to anon, authenticated; grant execute on function public.strategy_alerts_save(text, jsonb) to anon, authenticated;
