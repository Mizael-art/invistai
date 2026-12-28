-- Canal "Análises": só a equipe escreve; Pro e Max entram sozinhos e saem sozinhos quando o plano acaba.
alter table public.community_rooms drop constraint community_rooms_kind_check;
alter table public.community_rooms add constraint community_rooms_kind_check check (kind in ('global','group','channel'));
alter table public.community_messages drop constraint community_messages_body_check;
alter table public.community_messages add constraint community_messages_body_check check (char_length(body) between 1 and 2500);
create unique index community_one_channel on public.community_rooms (name) where kind = 'channel';
insert into public.community_rooms (kind, name, about, is_public) values ('channel', 'Análises', 'O mercado do dia e o que vale acompanhar. Só a equipe escreve aqui.', false);

create function public._cm_canal_ok(u uuid) returns boolean language sql stable security definer set search_path = public as $$ select public.is_admin(u) or public.current_plan(u) in ('pro','max') $$;
create function public._cm_canal_entra(u uuid) returns void language sql volatile security definer set search_path = public as $$
  insert into public.community_members (room_id, user_id, read_id) select r.id, u, coalesce((select max(m.id) from public.community_messages m where m.room_id = r.id), 0) from public.community_rooms r where r.kind = 'channel' and public._cm_canal_ok(u) on conflict do nothing $$;
create or replace function public._cm_in(p_room uuid, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.community_members m join public.community_rooms r on r.id = m.room_id where m.room_id = p_room and m.user_id = u and m.role <> 'removed' and (r.kind <> 'channel' or public._cm_canal_ok(u))) $$;
create or replace function public.community_rooms() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid();
begin
  perform public._cm_canal_entra(u);
  return jsonb_build_object(
    'mine', coalesce((select jsonb_agg(x order by case x->>'kind' when 'global' then 0 when 'channel' then 1 else 2 end, (x->>'last_at') desc) from (select jsonb_build_object('id', r.id, 'kind', r.kind, 'name', r.name, 'about', r.about, 'public', r.is_public, 'owner', r.owner_id = u, 'notify', m.notify, 'invite', case when r.kind = 'group' and (r.is_public or r.owner_id = u) then r.invite end, 'last_at', r.last_at, 'members', (select count(*) from public.community_members z where z.room_id = r.id and z.role <> 'removed'),
      'unread', (select count(*) from (select 1 from public.community_messages c where c.room_id = r.id and c.id > m.read_id and c.user_id <> u and c.deleted_at is null and not c.hidden limit 100) q),
      'last', (select jsonb_build_object('nick', p.nick, 'body', left(c.body, 80)) from public.community_messages c join public.community_people p on p.user_id = c.user_id where c.room_id = r.id and c.deleted_at is null and not c.hidden and not exists (select 1 from public.community_blocks b where b.user_id = u and b.blocked_id = c.user_id) order by c.id desc limit 1)) x
      from public.community_rooms r join public.community_members m on m.room_id = r.id and m.user_id = u and m.role <> 'removed' where r.kind <> 'channel' or public._cm_canal_ok(u)) s), '[]'::jsonb),
    'open', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'about', r.about, 'members', r.n) order by r.n desc, r.last_at desc) from (select r.*, (select count(*) from public.community_members z where z.room_id = r.id and z.role <> 'removed') n from public.community_rooms r where r.kind = 'group' and r.is_public and not exists (select 1 from public.community_members z where z.room_id = r.id and z.user_id = u) order by r.last_at desc limit 40) r), '[]'::jsonb));
end $$;
create or replace function public.community_send(secret text, p_room uuid, p_body text, p_reply bigint) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); b text := btrim(coalesce(p_body, '')); i bigint; me text; rm record; av jsonb;
begin
  perform public._billing_auth(secret); if not public._cm_in(p_room, u) then raise exception 'not_found' using errcode = 'P0002'; end if; if exists (select 1 from public.community_rooms where id = p_room and kind = 'channel') and not public.is_admin(u) then raise exception 'read_only' using errcode = '42501'; end if; if char_length(b) not between 1 and 1000 then raise exception 'invalid' using errcode = '22023'; end if;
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
create or replace function public.community_leave(p_room uuid) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); nx uuid;
begin
  if exists (select 1 from public.community_rooms where id = p_room and kind in ('global','channel')) then raise exception 'invalid' using errcode = '22023'; end if; delete from public.community_members where room_id = p_room and user_id = u and role <> 'removed'; if not found then return; end if;
  if exists (select 1 from public.community_rooms where id = p_room and owner_id = u) then select user_id into nx from public.community_members where room_id = p_room and role = 'member' order by joined_at limit 1;
    if nx is null then delete from public.community_rooms where id = p_room; else update public.community_rooms set owner_id = nx where id = p_room; update public.community_members set role = 'owner' where room_id = p_room and user_id = nx; end if; end if;
end $$;
-- Publica no canal com a conta do Fundador e avisa no sino quem tem Pro ou Max. Só o próprio banco chama (sem permissão para ninguém de fora).
create function public._cm_canal_publica(p_name text, p_body text) returns bigint language plpgsql volatile security definer set search_path = public as $$
declare f uuid; n text; r uuid; i bigint;
begin
  select a.user_id into f from public.app_admins a order by a.created_at, a.user_id limit 1; select nick into n from public.community_people where user_id = f; select id into r from public.community_rooms where kind = 'channel' and name = p_name;
  if n is null or r is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform public._cm_canal_entra(u.id) from auth.users u;
  insert into public.community_messages (room_id, user_id, body) values (r, f, btrim(p_body)) returning id into i; update public.community_rooms set last_at = now() where id = r;
  insert into public.notifications (user_id, kind, category, title, message, target) select m.user_id, 'community_new', 'account', 'Mensagem nova em ' || p_name, left(regexp_replace(btrim(p_body), '\s+', ' ', 'g'), 120), '/comunidade?g=' || r::text from public.community_members m where m.room_id = r and m.user_id <> f and m.notify = 'all' and m.role <> 'removed' and public._cm_canal_ok(m.user_id);
  return i;
end $$;
revoke execute on function public._cm_canal_ok(uuid), public._cm_canal_entra(uuid), public._cm_canal_publica(text, text) from public, anon, authenticated;

-- Respostas de quem cancela. Tudo opcional; só a equipe lê.
create table public.cancel_feedback (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, plan_id text not null, reason text check (reason in ('preco','uso','falta','dificil','erro','pausa','outro_app','outro')), score smallint check (score between 0 and 10), detail text check (char_length(detail) <= 1000), message text check (char_length(message) <= 1000), created_at timestamptz not null default now(), check (reason is not null or score is not null or detail is not null or message is not null));
create index cancel_feedback_at on public.cancel_feedback (created_at desc); create index cancel_feedback_user on public.cancel_feedback (user_id);
alter table public.cancel_feedback enable row level security; revoke all on public.cancel_feedback from anon, authenticated;
create function public.cancel_feedback_send(p_reason text, p_score integer, p_detail text, p_message text) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'not_authenticated' using errcode = '28000'; end if; if (select count(*) from public.cancel_feedback where user_id = u and created_at > now() - interval '1 day') >= 5 then raise exception 'slow_down' using errcode = '22023'; end if;
  insert into public.cancel_feedback (user_id, plan_id, reason, score, detail, message) values (u, public.current_plan(u), p_reason, p_score, nullif(btrim(p_detail), ''), nullif(btrim(p_message), ''));
end $$;
create function public.admin_cancel_feedback() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_admin();
  return jsonb_build_object('n', (select count(*) from public.cancel_feedback), 'score', (select round(avg(score), 1) from public.cancel_feedback), 'reasons', coalesce((select jsonb_object_agg(reason, n) from (select reason, count(*) n from public.cancel_feedback where reason is not null group by 1) x), '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'email', u.email, 'plan', c.plan_id, 'reason', c.reason, 'score', c.score, 'detail', c.detail, 'message', c.message, 'at', c.created_at) order by c.created_at desc) from (select * from public.cancel_feedback order by created_at desc limit 50) c join auth.users u on u.id = c.user_id), '[]'::jsonb));
end $$;
revoke execute on function public.cancel_feedback_send(text, integer, text, text), public.admin_cancel_feedback() from public, anon; grant execute on function public.cancel_feedback_send(text, integer, text, text), public.admin_cancel_feedback() to authenticated;
