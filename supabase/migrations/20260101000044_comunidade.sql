-- Comunidade: conversa global e grupos (públicos ou por convite). As tabelas são fechadas; tudo passa por funções. Só o apelido aparece para os outros.
create table public.community_people (user_id uuid primary key references auth.users (id) on delete cascade, nick text not null check (nick ~ '^[A-Za-z0-9_.]{3,20}$'), banned_until timestamptz, bio text not null default '' check (char_length(bio) <= 160), private boolean not null default false, rules_at timestamptz not null default now(), created_at timestamptz not null default now());
create unique index community_people_nick on public.community_people (lower(nick));
create table public.community_rooms (id uuid primary key default gen_random_uuid(), kind text not null check (kind in ('global','group')), name text not null check (char_length(name) between 3 and 40), about text not null default '' check (char_length(about) <= 160), owner_id uuid references auth.users (id) on delete set null, is_public boolean not null default true,
  invite text not null unique default replace(gen_random_uuid()::text, '-', ''), created_at timestamptz not null default now(), last_at timestamptz not null default now());
create unique index community_one_global on public.community_rooms (kind) where kind = 'global';
create table public.community_members (room_id uuid not null references public.community_rooms (id) on delete cascade, user_id uuid not null references auth.users (id) on delete cascade, role text not null default 'member' check (role in ('owner','member','removed')), notify text not null default 'all' check (notify in ('all','mentions','none')), read_id bigint not null default 0, noticed_id bigint not null default 0, seen_at timestamptz, joined_at timestamptz not null default now(), primary key (room_id, user_id));
create index community_members_user on public.community_members (user_id);
create table public.community_messages (id bigint generated always as identity primary key, room_id uuid not null references public.community_rooms (id) on delete cascade, user_id uuid not null references auth.users (id) on delete cascade, body text not null check (char_length(body) between 1 and 1000), reply_to bigint references public.community_messages (id) on delete set null, created_at timestamptz not null default now(), deleted_at timestamptz, hidden boolean not null default false);
create index community_messages_room on public.community_messages (room_id, id desc); create index community_messages_user on public.community_messages (user_id, created_at desc);
create table public.community_reports (message_id bigint not null references public.community_messages (id) on delete cascade, user_id uuid not null references auth.users (id) on delete cascade, reason text not null check (reason in ('golpe','ofensa','spam','outro')), created_at timestamptz not null default now(), done boolean not null default false, primary key (message_id, user_id));
create table public.community_blocks (user_id uuid not null references auth.users (id) on delete cascade, blocked_id uuid not null references auth.users (id) on delete cascade, created_at timestamptz not null default now(), primary key (user_id, blocked_id), check (user_id <> blocked_id));
create table public.community_photos (user_id uuid primary key references auth.users (id) on delete cascade, v integer not null default 1, jpeg bytea not null check (octet_length(jpeg) <= 90000), updated_at timestamptz not null default now());
create table public.community_days (user_id uuid not null references auth.users (id) on delete cascade, day date not null, primary key (user_id, day));
-- Resultado por dia, calculado pelo servidor com o histórico da corretora. Em dinheiro só existe aqui dentro: as funções devolvem apenas %.
create table public.community_results (user_id uuid not null references auth.users (id) on delete cascade, source text not null check (source in ('real','demo')), conn uuid not null, day date not null, pnl numeric not null, base numeric not null check (base > 0), n integer not null check (n > 0), updated_at timestamptz not null default now(), primary key (user_id, conn, day));
create index community_results_day on public.community_results (source, day);
create table public.community_trades (user_id uuid not null references auth.users (id) on delete cascade, source text not null check (source in ('real','demo')), conn uuid not null, at timestamptz not null, symbol text not null check (symbol ~ '^[A-Z0-9]{2,30}$'), side text not null check (side in ('long','short')), pct numeric(8,2) not null, primary key (user_id, conn, at, symbol));
create index community_trades_at on public.community_trades (source, at);
create table public.community_person_reports (person_id uuid not null references auth.users (id) on delete cascade, user_id uuid not null references auth.users (id) on delete cascade, reason text not null check (reason in ('golpe','ofensa','spam','outro')), created_at timestamptz not null default now(), done boolean not null default false, primary key (person_id, user_id));
do $$ declare t text; begin foreach t in array array['community_photos','community_trades','community_days','community_results','community_person_reports','community_people','community_rooms','community_members','community_messages','community_reports','community_blocks'] loop execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t); end loop; end $$;
insert into public.community_rooms (kind, name, about) values ('global', 'Global', 'Todo mundo do TRADEON');

create function public._cm_uid() returns uuid language plpgsql stable security definer set search_path = public as $$
declare u uuid := auth.uid(); b timestamptz;
begin
  if u is null then raise exception 'not_authenticated' using errcode = '28000'; end if; select banned_until into b from public.community_people where user_id = u; if not found then raise exception 'no_nick' using errcode = '22023'; end if;
  if b > now() then raise exception 'banned' using errcode = '42501'; end if; return u;
end $$;
create function public._cm_in(p_room uuid, u uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.community_members where room_id = p_room and user_id = u and role <> 'removed') $$;
-- O que os outros veem de uma pessoa: apelido, versão da foto, dias de uso e plano. Nunca nome, e-mail ou saldo.
create function public._cm_card(u uuid) returns jsonb language sql stable security definer set search_path = public as $$ select jsonb_build_object('nick', p.nick, 'photo', (select v from public.community_photos f where f.user_id = u), 'days', (select count(*) from public.community_days d where d.user_id = u), 'staff', public.is_admin(u), 'plan', case when public.is_admin(u) then 'max' else public.current_plan(u) end) from public.community_people p where p.user_id = u $$;
create function public.community_me() returns jsonb language sql stable security definer set search_path = public as $$ select case when auth.uid() is null then null else jsonb_build_object('id', auth.uid(), 'nick', (select nick from public.community_people where user_id = auth.uid()), 'banned_until', (select banned_until from public.community_people where user_id = auth.uid() and banned_until > now()), 'admin', public.is_admin(auth.uid()), 'card', public._cm_card(auth.uid())) end $$;
create function public.community_join(p_nick text) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'not_authenticated' using errcode = '28000'; end if; if p_nick is null or p_nick !~ '^[A-Za-z0-9_.]{3,20}$' then raise exception 'bad_nick' using errcode = '22023'; end if;
  if lower(p_nick) ~ '(admin|tradeon|suporte|support|equipe|moderador|oficial)' and not public.is_admin(u) then raise exception 'reserved_nick' using errcode = '22023'; end if;
  if exists (select 1 from public.community_people where user_id = u) then raise exception 'has_nick' using errcode = '22023'; end if;
  begin insert into public.community_people (user_id, nick) values (u, p_nick); exception when unique_violation then raise exception 'taken' using errcode = '22023'; end;
  insert into public.community_members (room_id, user_id, notify, read_id) select id, u, 'mentions', coalesce((select max(m.id) from public.community_messages m where m.room_id = r.id), 0) from public.community_rooms r where kind = 'global' on conflict do nothing;
  insert into public.community_days (user_id, day) values (u, public._br_today()) on conflict do nothing;
end $$;
create function public.community_rooms() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid();
begin
  return jsonb_build_object(
    'mine', coalesce((select jsonb_agg(x order by x->>'kind', (x->>'last_at') desc) from (select jsonb_build_object('id', r.id, 'kind', r.kind, 'name', r.name, 'about', r.about, 'public', r.is_public, 'owner', r.owner_id = u, 'notify', m.notify, 'invite', case when r.kind = 'group' and (r.is_public or r.owner_id = u) then r.invite end, 'last_at', r.last_at, 'members', (select count(*) from public.community_members z where z.room_id = r.id and z.role <> 'removed'),
      'unread', (select count(*) from (select 1 from public.community_messages c where c.room_id = r.id and c.id > m.read_id and c.user_id <> u and c.deleted_at is null and not c.hidden limit 100) q),
      'last', (select jsonb_build_object('nick', p.nick, 'body', left(c.body, 80)) from public.community_messages c join public.community_people p on p.user_id = c.user_id where c.room_id = r.id and c.deleted_at is null and not c.hidden and not exists (select 1 from public.community_blocks b where b.user_id = u and b.blocked_id = c.user_id) order by c.id desc limit 1)) x
      from public.community_rooms r join public.community_members m on m.room_id = r.id and m.user_id = u and m.role <> 'removed') s), '[]'::jsonb),
    'open', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'about', r.about, 'members', r.n) order by r.n desc, r.last_at desc) from (select r.*, (select count(*) from public.community_members z where z.room_id = r.id and z.role <> 'removed') n from public.community_rooms r where r.kind = 'group' and r.is_public and not exists (select 1 from public.community_members z where z.room_id = r.id and z.user_id = u) order by r.last_at desc limit 40) r), '[]'::jsonb));
end $$;
create function public.community_create(p_name text, p_about text, p_public boolean) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); r uuid; n text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if char_length(n) not between 3 and 40 or char_length(coalesce(p_about, '')) > 160 or n ~* '(tradeon|suporte|oficial|https?:|www\.|t\.me)' and not public.is_admin(u) then raise exception 'bad_name' using errcode = '22023'; end if;
  if (select count(*) from public.community_rooms where owner_id = u) >= 5 then raise exception 'too_many' using errcode = '22023'; end if;
  insert into public.community_rooms (kind, name, about, owner_id, is_public) values ('group', n, btrim(coalesce(p_about, '')), u, coalesce(p_public, true)) returning id into r; insert into public.community_members (room_id, user_id, role) values (r, u, 'owner'); return r;
end $$;
-- Entra num grupo público pelo id, ou em qualquer grupo pelo convite. Quem foi removido não volta.
create function public.community_enter(p_room uuid, p_invite text) returns uuid language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); r record;
begin
  select * into r from public.community_rooms where kind = 'group' and ((p_invite is not null and invite = p_invite) or (p_invite is null and id = p_room and is_public)); if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.community_members where room_id = r.id and user_id = u and role = 'removed') then raise exception 'removed' using errcode = '42501'; end if;
  if (select count(*) from public.community_members where room_id = r.id and role <> 'removed') >= 500 then raise exception 'full' using errcode = '22023'; end if;
  insert into public.community_members (room_id, user_id, read_id) values (r.id, u, coalesce((select max(id) from public.community_messages where room_id = r.id), 0)) on conflict do nothing; return r.id;
end $$;
-- Dono que sai: o grupo passa para o membro mais antigo; sem ninguém, acaba.
create function public.community_leave(p_room uuid) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); nx uuid;
begin
  if exists (select 1 from public.community_rooms where id = p_room and kind = 'global') then raise exception 'invalid' using errcode = '22023'; end if; delete from public.community_members where room_id = p_room and user_id = u and role <> 'removed'; if not found then return; end if;
  if exists (select 1 from public.community_rooms where id = p_room and owner_id = u) then select user_id into nx from public.community_members where room_id = p_room and role = 'member' order by joined_at limit 1;
    if nx is null then delete from public.community_rooms where id = p_room; else update public.community_rooms set owner_id = nx where id = p_room; update public.community_members set role = 'owner' where room_id = p_room and user_id = nx; end if; end if;
end $$;
create function public.community_read(p_room uuid, p_after bigint, p_before bigint) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); j jsonb;
begin
  if not public._cm_in(p_room, u) then raise exception 'not_found' using errcode = 'P0002'; end if;
  select coalesce(jsonb_agg(x order by (x->>'id')::bigint), '[]'::jsonb) into j from (select jsonb_build_object('id', c.id, 'nick', p.nick, 'mine', c.user_id = u, 'staff', public.is_admin(c.user_id), 'at', c.created_at, 'gone', c.deleted_at is not null or c.hidden, 'body', case when c.deleted_at is null and not c.hidden then c.body else '' end,
      'reply', (select jsonb_build_object('nick', q.nick, 'body', case when o.deleted_at is null and not o.hidden then left(o.body, 90) else 'Mensagem apagada' end) from public.community_messages o join public.community_people q on q.user_id = o.user_id where o.id = c.reply_to)) x
    from public.community_messages c join public.community_people p on p.user_id = c.user_id where c.room_id = p_room and (p_after is null or c.id > p_after) and (p_before is null or c.id < p_before) and not exists (select 1 from public.community_blocks b where b.user_id = u and b.blocked_id = c.user_id) order by c.id desc limit 50) s;
  if p_before is null then update public.community_members m set read_id = greatest(read_id, coalesce((select max(id) from public.community_messages where room_id = p_room), 0)) where m.room_id = p_room and m.user_id = u and read_id < coalesce((select max(id) from public.community_messages where room_id = p_room), 0); end if;
  if p_before is null then
    update public.community_members set seen_at = now() where room_id = p_room and user_id = u and (seen_at is null or seen_at < now() - interval '8 seconds');
    update public.notifications set read_at = now() where user_id = u and read_at is null and target = '/comunidade?g=' || p_room::text;
  end if;
  -- apagadas ou escondidas há pouco, para sumirem de quem já estava com a tela aberta
  return jsonb_build_object('items', j, 'people', coalesce((select jsonb_object_agg(q.nick, public._cm_card(q.user_id)) from (select distinct p.user_id, p.nick from jsonb_array_elements(j) e join public.community_people p on p.nick = e->>'nick') q), '{}'::jsonb), 'gone', coalesce((select jsonb_agg(id) from (select id from public.community_messages where room_id = p_room and (deleted_at > now() - interval '2 minutes' or hidden) order by id desc limit 50) g), '[]'::jsonb));
end $$;
-- O servidor confere o texto antes (link, telefone, segredo), por isso exige o segredo. Devolve quem deve ser avisado.
create function public.community_send(secret text, p_room uuid, p_body text, p_reply bigint) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); b text := btrim(coalesce(p_body, '')); i bigint; me text; rm record; av jsonb;
begin
  perform public._billing_auth(secret); if not public._cm_in(p_room, u) then raise exception 'not_found' using errcode = 'P0002'; end if; if char_length(b) not between 1 and 1000 then raise exception 'invalid' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('cm:' || u::text, 0)); if (select count(*) from public.community_messages where user_id = u and created_at > now() - interval '1 minute') >= 8 then raise exception 'slow_down' using errcode = '22023'; end if;
  if exists (select 1 from public.community_messages where user_id = u and body = b and created_at > now() - interval '2 minutes') then raise exception 'repeated' using errcode = '22023'; end if;
  if p_reply is not null and not exists (select 1 from public.community_messages where id = p_reply and room_id = p_room) then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.community_messages (room_id, user_id, body, reply_to) values (p_room, u, b, p_reply) returning id into i; update public.community_rooms set last_at = now() where id = p_room returning * into rm; select nick into me from public.community_people where user_id = u;
  with alvo as (select m.user_id, m.notify, m.read_id, m.noticed_id, m.user_id = (select user_id from public.community_messages where id = p_reply) as resp, b ~* ('(^|[^A-Za-z0-9_.])@' || replace(p.nick, '.', '\.') || '($|[^A-Za-z0-9_])') as menc from public.community_members m join public.community_people p on p.user_id = m.user_id where m.room_id = p_room and m.user_id <> u and m.role <> 'removed' and m.notify <> 'none' and (m.seen_at is null or m.seen_at < now() - interval '20 seconds') and not exists (select 1 from public.community_blocks x where x.user_id = m.user_id and x.blocked_id = u)),
    quem as (select user_id, case when coalesce(resp, false) then 'reply' when menc then 'mention' else 'new' end k from alvo where coalesce(resp, false) or menc or (notify = 'all' and noticed_id <= read_id) limit 200),
    marca as (update public.community_members m set noticed_id = i from quem q where m.room_id = p_room and m.user_id = q.user_id returning 1)
  select coalesce(jsonb_agg(jsonb_build_object('user', user_id, 'kind', k)), '[]'::jsonb) into av from quem;
  return jsonb_build_object('id', i, 'nick', me, 'room', rm.name, 'notify', av);
end $$;
create function public.community_delete(p_id bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid();
begin update public.community_messages c set deleted_at = now() where c.id = p_id and c.deleted_at is null and (c.user_id = u or public.is_admin(u) or exists (select 1 from public.community_rooms r where r.id = c.room_id and r.owner_id = u)); if not found then raise exception 'not_found' using errcode = 'P0002'; end if; end $$;
-- 3 pessoas diferentes denunciaram: a mensagem some até o administrador olhar.
create function public.community_report(p_id bigint, p_reason text) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); m record;
begin
  select * into m from public.community_messages where id = p_id; if not found or m.user_id = u or not public._cm_in(m.room_id, u) then raise exception 'not_found' using errcode = 'P0002'; end if; if (select count(*) from public.community_reports where user_id = u and created_at > now() - interval '1 day') >= 20 then raise exception 'slow_down' using errcode = '22023'; end if;
  insert into public.community_reports (message_id, user_id, reason) values (p_id, u, p_reason) on conflict do nothing; if (select count(*) from public.community_reports where message_id = p_id and not done) >= 3 then update public.community_messages set hidden = true where id = p_id; end if;
end $$;
create function public.community_block(p_id bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); m record; begin select * into m from public.community_messages where id = p_id; if not found or m.user_id = u or not public._cm_in(m.room_id, u) then raise exception 'not_found' using errcode = 'P0002'; end if; insert into public.community_blocks (user_id, blocked_id) values (u, m.user_id) on conflict do nothing; end $$;
create function public.community_unblock_all() returns void language plpgsql volatile security definer set search_path = public as $$ declare u uuid := public._cm_uid(); begin delete from public.community_blocks where user_id = u; end $$;
create function public.community_notify(p_room uuid, p_mode text) returns void language plpgsql volatile security definer set search_path = public as $$ declare u uuid := public._cm_uid(); begin update public.community_members set notify = p_mode where room_id = p_room and user_id = u and role <> 'removed'; if not found then raise exception 'not_found' using errcode = 'P0002'; end if; end $$;
-- Dono do grupo remove alguém do grupo dele; administrador suspende da comunidade inteira (0 dias = libera).
create function public.community_kick(p_id bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); m record;
begin select c.*, r.owner_id into m from public.community_messages c join public.community_rooms r on r.id = c.room_id where c.id = p_id and r.kind = 'group'; if not found or m.owner_id is distinct from u or m.user_id = u then raise exception 'not_found' using errcode = 'P0002'; end if; update public.community_members set role = 'removed' where room_id = m.room_id and user_id = m.user_id; end $$;
create function public.community_ban(p_id bigint, p_days integer) returns void language plpgsql volatile security definer set search_path = public as $$
declare a uuid := public._require_admin(); t uuid;
begin select user_id into t from public.community_messages where id = p_id; if t is null or t = a or p_days not between 0 and 3650 then raise exception 'invalid' using errcode = '22023'; end if; update public.community_people set banned_until = case when p_days > 0 then now() + make_interval(days => p_days) end where user_id = t; perform public._audit(a, 'community.ban', 'user', t::text, null); end $$;
create function public.community_queue() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform public._require_admin(); return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nick', p.nick, 'room', r.name, 'body', c.body, 'hidden', c.hidden, 'n', q.n, 'reasons', q.rs) order by q.n desc, c.id desc) from (select message_id, count(*) n, array_agg(distinct reason) rs from public.community_reports where not done group by 1 order by 2 desc limit 50) q join public.community_messages c on c.id = q.message_id join public.community_people p on p.user_id = c.user_id join public.community_rooms r on r.id = c.room_id where c.deleted_at is null), '[]'::jsonb); end $$;
create function public.community_review(p_id bigint, p_ok boolean) returns void language plpgsql volatile security definer set search_path = public as $$
begin perform public._require_admin(); update public.community_reports set done = true where message_id = p_id; update public.community_messages set hidden = false, deleted_at = case when p_ok then deleted_at else now() end where id = p_id; end $$;
-- Perfil, dias de uso, foto, busca e ranking
create function public.community_day() returns integer language plpgsql volatile security definer set search_path = public as $$ declare u uuid := public._cm_uid(); begin insert into public.community_days (user_id, day) values (u, public._br_today()) on conflict do nothing; return (select count(*) from public.community_days where user_id = u); end $$;
create function public.community_profile_set(secret text, p_bio text, p_private boolean) returns void language plpgsql volatile security definer set search_path = public as $$ declare u uuid := public._cm_uid(); begin perform public._billing_auth(secret); update public.community_people set bio = left(btrim(coalesce(p_bio, '')), 160), private = coalesce(p_private, false) where user_id = u; end $$;
create function public.community_photo_set(secret text, p_b64 text) returns integer language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); r integer;
begin
  perform public._billing_auth(secret); if p_b64 is null then delete from public.community_photos where user_id = u; return null; end if;
  insert into public.community_photos as f (user_id, v, jpeg) values (u, (extract(epoch from now()))::integer, decode(p_b64, 'base64')) on conflict (user_id) do update set v = greatest(f.v + 1, excluded.v), jpeg = excluded.jpeg, updated_at = now() returning v into r; return r;
end $$;
create function public.community_photo(p_nick text) returns text language plpgsql stable security definer set search_path = public as $$ begin perform public._cm_uid(); return (select encode(f.jpeg, 'base64') from public.community_photos f join public.community_people p on p.user_id = f.user_id where lower(p.nick) = lower(p_nick)); end $$;
-- Um dia com menos trades do que já foi visto não substitui o anterior; a base é sempre a maior já vista (sacar depois não infla o %).
create function public.community_results_save(secret text, p_source text, p_conn uuid, p_days jsonb, p_trades jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  perform public._billing_auth(secret); if not exists (select 1 from public.community_people where user_id = u) or not exists (select 1 from public.broker_connections where id = p_conn and user_id = u) then return; end if;
  insert into public.community_results as c (user_id, source, conn, day, pnl, base, n) select u, p_source, p_conn, (d->>'day')::date, (d->>'pnl')::numeric, (d->>'base')::numeric, (d->>'n')::integer from jsonb_array_elements(p_days) d where (d->>'base')::numeric > 0 and (d->>'day')::date between public._br_today() - 8 and public._br_today() limit 9
  on conflict (user_id, conn, day) do update set pnl = case when excluded.n >= c.n then excluded.pnl else c.pnl end, n = greatest(c.n, excluded.n), base = greatest(c.base, excluded.base), updated_at = now();
  -- cada trade em % da conta no começo do dia; conta abaixo de US$ 50 não entra; o que já foi gravado não muda
  insert into public.community_trades (user_id, source, conn, at, symbol, side, pct) select u, p_source, p_conn, (t->>'at')::timestamptz, t->>'symbol', t->>'side', greatest(-999, least(9999, round((t->>'pnl')::numeric / c.base * 100, 2))) from jsonb_array_elements(p_trades) t join public.community_results c on c.user_id = u and c.conn = p_conn and c.day = (t->>'day')::date where c.base >= 50 and t->>'symbol' ~ '^[A-Z0-9]{2,30}$' and (t->>'at')::timestamptz between now() - interval '9 days' and now() + interval '5 minutes' limit 200 on conflict do nothing;
end $$;
-- % composto dos dias. Entra no resultado só o dia com pelo menos US$ 50 de conta.
create function public._cm_pct(p_source text, p_days integer) returns table (user_id uuid, pct numeric, n bigint) language sql stable security definer set search_path = public as $$
  select d.user_id, round(((exp(sum(ln(greatest(0.01, 1 + d.p))))) - 1) * 100, 2), sum(d.n)::bigint from (select r.user_id, r.day, sum(r.pnl) / sum(r.base) p, sum(r.n) n from public.community_results r where r.source = p_source and r.day > public._br_today() - p_days group by 1, 2 having sum(r.base) >= 50) d group by 1 $$;
create function public.community_profile(p_nick text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid(); t record; aberto boolean;
begin
  select * into t from public.community_people where lower(nick) = lower(p_nick); if not found then raise exception 'not_found' using errcode = 'P0002'; end if; aberto := not t.private or t.user_id = u or public.is_admin(u);
  return public._cm_card(t.user_id) || jsonb_build_object('me', t.user_id = u, 'private', t.private, 'open', aberto, 'since', t.created_at, 'bio', case when aberto then t.bio else '' end, 'results', case when aberto then (select jsonb_object_agg(s, jsonb_build_object('d7', (select jsonb_build_object('pct', pct, 'n', n) from public._cm_pct(s, 7) x where x.user_id = t.user_id), 'd30', (select jsonb_build_object('pct', pct, 'n', n) from public._cm_pct(s, 30) x where x.user_id = t.user_id), 'all', (select jsonb_build_object('pct', pct, 'n', n) from public._cm_pct(s, 36500) x where x.user_id = t.user_id))) from unnest(array['real','demo']) s) end);
end $$;
create function public.community_search(p_q text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid(); q text := lower(regexp_replace(coalesce(p_q, ''), '[^A-Za-z0-9_.]', '', 'g'));
begin return coalesce((select jsonb_agg(public._cm_card(x.user_id) || jsonb_build_object('bio', x.bio)) from (select p.user_id, p.bio from public.community_people p where not p.private and (p.banned_until is null or p.banned_until < now()) and (q = '' or position(q in lower(p.nick)) > 0) order by (position(q in lower(p.nick)) = 1) desc, (select count(*) from public.community_days d where d.user_id = p.user_id) desc, lower(p.nick) limit 30) x), '[]'::jsonb); end $$;
-- Ranking: só perfis abertos com 3 trades ou mais no período. Devolve % e número de trades, nunca dinheiro.
create function public.community_rank(p_source text, p_days integer) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid(); j jsonb;
begin
  if p_source not in ('real','demo') or p_days not in (1, 7, 30, 36500) then raise exception 'invalid' using errcode = '22023'; end if;
  with r as (select x.user_id, x.pct, x.n, row_number() over (order by x.pct desc, x.n desc, x.user_id) pos from public._cm_pct(p_source, p_days) x join public.community_people p on p.user_id = x.user_id where x.n >= 3 and not p.private and (p.banned_until is null or p.banned_until < now()))
  select jsonb_build_object('top', coalesce((select jsonb_agg(public._cm_card(t.user_id) || jsonb_build_object('pos', t.pos, 'pct', t.pct, 'n', t.n) order by t.pos) from (select * from r order by pos limit 50) t), '[]'::jsonb), 'me', (select jsonb_build_object('pos', pos, 'pct', pct, 'n', n) from r where user_id = u)) into j; return j;
end $$;
create function public.community_best(p_source text, p_days integer) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid();
begin
  if p_source not in ('real','demo') or p_days not in (1, 7, 30, 36500) then raise exception 'invalid' using errcode = '22023'; end if;
  return coalesce((select jsonb_agg(public._cm_card(t.user_id) || jsonb_build_object('pos', t.pos, 'pct', t.pct, 'symbol', t.symbol, 'side', t.side, 'at', t.at) order by t.pos) from (select x.*, row_number() over (order by x.pct desc, x.at desc) pos from public.community_trades x join public.community_people p on p.user_id = x.user_id where x.source = p_source and x.at > now() - make_interval(days => p_days) and x.pct > 0 and not p.private and (p.banned_until is null or p.banned_until < now()) order by x.pct desc, x.at desc limit 30) t), '[]'::jsonb);
end $$;
create function public.community_report_person(p_nick text, p_reason text) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); t uuid; begin select user_id into t from public.community_people where lower(nick) = lower(p_nick); if t is null or t = u then raise exception 'not_found' using errcode = 'P0002'; end if; insert into public.community_person_reports (person_id, user_id, reason) values (t, u, p_reason) on conflict do nothing; end $$;
create function public.community_people_queue() returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform public._require_admin(); return coalesce((select jsonb_agg(public._cm_card(x.person_id) || jsonb_build_object('n', x.n, 'bio', p.bio)) from (select person_id, count(*) n from public.community_person_reports where not done group by 1 order by 2 desc limit 50) x join public.community_people p on p.user_id = x.person_id), '[]'::jsonb); end $$;
-- Administrador: mantém, ou apaga foto e descrição.
create function public.community_review_person(p_nick text, p_ok boolean) returns void language plpgsql volatile security definer set search_path = public as $$
declare a uuid := public._require_admin(); t uuid; begin select user_id into t from public.community_people where lower(nick) = lower(p_nick); if t is null then raise exception 'not_found' using errcode = 'P0002'; end if; update public.community_person_reports set done = true where person_id = t; if not p_ok then delete from public.community_photos where user_id = t; update public.community_people set bio = '' where user_id = t; perform public._audit(a, 'community.clean_profile', 'user', t::text, null); end if; end $$;
do $$ declare f record; begin for f in select p.oid::regprocedure as s, p.proname as n from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'community\_%' or p.proname like '\_cm\_%') loop execute format('revoke execute on function %s from public, anon, authenticated', f.s); if f.n like 'community%' then execute format('grant execute on function %s to authenticated', f.s); end if; end loop; end $$;
