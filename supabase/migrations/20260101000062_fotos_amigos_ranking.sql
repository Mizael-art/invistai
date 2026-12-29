-- Pedido do dono, 29/12/2026: foto nas conversas; amigo só pelo ID da conta (a busca não lista ninguém); ranking só entre amigos.
-- 1) ID da conta: 8 números sorteados, para a pessoa passar a quem quiser. Não diz nada sobre ela.
alter table public.community_people add column code text unique check (code ~ '^[1-9][0-9]{7}$');
create function public._cm_codigo() returns text language plpgsql volatile set search_path = public as $$
declare k text; begin loop k := (10000000 + floor(random() * 89999999))::bigint::text; exit when not exists (select 1 from public.community_people where code = k); end loop; return k; end $$;
update public.community_people set code = public._cm_codigo() where code is null;
create function public._cm_codigo_novo() returns trigger language plpgsql security definer set search_path = public as $$ begin new.code := coalesce(new.code, public._cm_codigo()); return new; end $$;
create trigger community_people_codigo before insert on public.community_people for each row execute function public._cm_codigo_novo();
alter table public.community_people alter column code set not null;
create table public.community_code_tries (user_id uuid not null references auth.users (id) on delete cascade, at timestamptz not null default now());
create index community_code_tries_u on public.community_code_tries (user_id, at); alter table public.community_code_tries enable row level security; revoke all on public.community_code_tries from anon, authenticated;
create function public.community_code() returns text language sql stable security definer set search_path = public as $$ select code from public.community_people where user_id = public._cm_uid() $$;
-- Convite pelo ID. No máximo 15 tentativas por hora, para ninguém descobrir contas chutando números.
create function public.community_friend_code(p_code text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); k text := regexp_replace(coalesce(p_code, ''), '\D', '', 'g'); t record;
begin
  if (select count(*) from public.community_code_tries where user_id = u and at > now() - interval '1 hour') >= 15 then return jsonb_build_object('error', 'slow_code'); end if;
  insert into public.community_code_tries (user_id) values (u); delete from public.community_code_tries where at < now() - interval '1 day';
  select * into t from public.community_people where code = k; if not found then return jsonb_build_object('error', 'no_code'); end if; if t.user_id = u then return jsonb_build_object('error', 'own_code'); end if;
  return jsonb_build_object('state', public.community_friend(t.nick, 'add'), 'name', public._cm_nome(t.user_id));
end $$;
-- 2) A busca não mostra mais ninguém: só o administrador procura por nome.
create or replace function public.community_search(p_q text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid(); q text := public._cm_liso(p_q);
begin if not public.is_admin(u) or q = '' then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(public._cm_card(x.user_id) || jsonb_build_object('bio', x.bio)) from (select p.user_id, p.bio from public.community_people p where position(q in public._cm_liso(p.nick)) > 0 or position(q in public._cm_liso(public._cm_nome(p.user_id))) > 0 order by lower(p.nick) limit 30) x), '[]'::jsonb); end $$;
-- 3) Ranking: a pessoa e os amigos aceitos. Perfil fechado continua fora.
create function public._cm_roda(u uuid) returns setof uuid language sql stable security definer set search_path = public as $$ select u union select case when f.a = u then f.b else f.a end from public.community_friends f where f.ok and (f.a = u or f.b = u) $$;
create or replace function public.community_rank(p_source text, p_days integer) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid(); j jsonb;
begin
  if p_source not in ('real','demo') or p_days not in (1, 7, 30, 36500) then raise exception 'invalid' using errcode = '22023'; end if;
  with r as (select x.user_id, x.pct, x.n, row_number() over (order by x.pct desc, x.n desc, x.user_id) pos from public._cm_pct(p_source, p_days) x join public.community_people p on p.user_id = x.user_id where x.user_id in (select public._cm_roda(u)) and x.n >= 1 and (not p.private or p.user_id = u) and (p.banned_until is null or p.banned_until < now()))
  select jsonb_build_object('friends', (select count(*) - 1 from public._cm_roda(u)), 'top', coalesce((select jsonb_agg(public._cm_card(t.user_id) || jsonb_build_object('pos', t.pos, 'pct', t.pct, 'n', t.n, 'me', t.user_id = u) order by t.pos) from (select * from r order by pos limit 50) t), '[]'::jsonb), 'me', (select jsonb_build_object('pos', pos, 'pct', pct, 'n', n) from r where user_id = u)) into j; return j;
end $$;
create or replace function public.community_best(p_source text, p_days integer) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid();
begin
  if p_source not in ('real','demo') or p_days not in (1, 7, 30, 36500) then raise exception 'invalid' using errcode = '22023'; end if;
  return coalesce((select jsonb_agg(public._cm_card(t.user_id) || jsonb_build_object('pos', t.pos, 'pct', t.pct, 'symbol', t.symbol, 'side', t.side, 'at', t.at) order by t.pos) from (select x.*, row_number() over (order by x.pct desc, x.at desc) pos from public.community_trades x join public.community_people p on p.user_id = x.user_id where x.user_id in (select public._cm_roda(u)) and x.source = p_source and x.at > now() - make_interval(days => p_days) and x.pct > 0 and (not p.private or p.user_id = u) and (p.banned_until is null or p.banned_until < now()) order by x.pct desc, x.at desc limit 30) t), '[]'::jsonb);
end $$;
-- 4) Foto na mensagem. Texto pode faltar (vira "Foto"); no canal, a equipe pode escrever até 2.400 letras. Quem não é da equipe: 6 fotos por hora.
do $m$ declare d text; r record; begin
  select pg_get_functiondef('public.community_send(text,uuid,text,bigint)'::regprocedure) into d;
  for r in select * from (values
    ('p_reply bigint)', 'p_reply bigint, p_img text DEFAULT NULL::text)'),
    ($a$b text := btrim(coalesce(p_body, ''));$a$, $a$b text := btrim(coalesce(p_body, '')); g bytea := case when p_img is not null then decode(p_img, 'base64') end; canal boolean := exists (select 1 from public.community_rooms where id = p_room and kind = 'channel');$a$),
    ($a$if char_length(b) not between 1 and 1000 then$a$, $a$if g is not null and b = '' then b := 'Foto'; end if; if g is not null and (octet_length(g) not between 200 and 600000 or substr(g, 1, 2) <> '\xffd8'::bytea) then raise exception 'invalid' using errcode = '22023'; end if;
  if g is not null and not public.is_admin(u) and (select count(*) from public.community_images x join public.community_messages y on y.id = x.message_id where y.user_id = u and y.created_at > now() - interval '1 hour') >= 6 then raise exception 'too_many_photos' using errcode = '22023'; end if; if char_length(b) not between 1 and (case when canal then 2400 else 1000 end) then$a$),
    ('if exists (select 1 from public.community_messages where user_id = u and body = b and', 'if g is null and exists (select 1 from public.community_messages where user_id = u and body = b and'),
    ('values (p_room, u, b, p_reply) returning id into i;', 'values (p_room, u, b, p_reply) returning id into i; if g is not null then insert into public.community_images (message_id, jpeg) values (i, g); end if;')
  ) x(de, para) loop if (length(d) - length(replace(d, r.de, ''))) / length(r.de) <> 1 then raise exception 'trecho nao achado uma vez: %', r.de; end if; d := replace(d, r.de, r.para); end loop;
  drop function public.community_send(text, uuid, text, bigint); execute d;
end $m$;
revoke all on function public.community_send(text, uuid, text, bigint, text) from public, anon; grant execute on function public.community_send(text, uuid, text, bigint, text) to authenticated;
-- Apagou a mensagem, a foto some do banco.
create function public._cm_foto_some() returns trigger language plpgsql security definer set search_path = public as $$ begin delete from public.community_images where message_id = new.id; return null; end $$;
create trigger community_foto_some after update of deleted_at on public.community_messages for each row when (new.deleted_at is not null and old.deleted_at is null) execute function public._cm_foto_some();
-- A fila de denúncias mostra se tem foto.
do $m$ declare d text; a text := $a$'body', c.body, 'hidden'$a$; begin select pg_get_functiondef('public.community_queue()'::regprocedure) into d; if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'community_queue mudou'; end if; execute replace(d, a, $a$'body', c.body, 'img', exists (select 1 from public.community_images g where g.message_id = c.id), 'hidden'$a$); end $m$;
revoke all on function public._cm_codigo(), public._cm_codigo_novo(), public._cm_roda(uuid), public._cm_foto_some(), public.community_code(), public.community_friend_code(text) from public, anon, authenticated;
grant execute on function public.community_code(), public.community_friend_code(text) to authenticated;
