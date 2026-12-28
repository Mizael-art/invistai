-- Imagem nas mensagens do canal. Só quem lê a conversa vê a imagem; só o próprio banco publica.
create table public.community_images (message_id bigint primary key references public.community_messages (id) on delete cascade, jpeg bytea not null check (octet_length(jpeg) between 200 and 600000));
alter table public.community_images enable row level security; revoke all on public.community_images from anon, authenticated;
create function public.community_image(p_id bigint) returns text language sql stable security definer set search_path = public as $$
  select translate(encode(g.jpeg, 'base64'), E'\n', '') from public.community_images g join public.community_messages c on c.id = g.message_id where g.message_id = p_id and c.deleted_at is null and not c.hidden and public._cm_in(c.room_id, auth.uid()) $$;
revoke execute on function public.community_image(bigint) from public, anon; grant execute on function public.community_image(bigint) to authenticated;
create or replace function public.community_read(p_room uuid, p_after bigint, p_before bigint) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); j jsonb;
begin
  if not public._cm_in(p_room, u) then raise exception 'not_found' using errcode = 'P0002'; end if;
  select coalesce(jsonb_agg(x order by (x->>'id')::bigint), '[]'::jsonb) into j from (select jsonb_build_object('id', c.id, 'nick', p.nick, 'mine', c.user_id = u, 'staff', public.is_admin(c.user_id), 'at', c.created_at, 'gone', c.deleted_at is not null or c.hidden, 'body', case when c.deleted_at is null and not c.hidden then c.body else '' end, 'img', c.deleted_at is null and not c.hidden and exists (select 1 from public.community_images g where g.message_id = c.id),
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
drop function public._cm_canal_publica(text, text);
create function public._cm_canal_publica(p_name text, p_body text, p_jpeg bytea default null, p_reply bigint default null) returns bigint language plpgsql volatile security definer set search_path = public as $$
declare f uuid; n text; r uuid; i bigint;
begin
  select a.user_id into f from public.app_admins a order by a.created_at, a.user_id limit 1; select nick into n from public.community_people where user_id = f; select id into r from public.community_rooms where kind = 'channel' and name = p_name;
  if n is null or r is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform public._cm_canal_entra(u.id) from auth.users u;
  insert into public.community_messages (room_id, user_id, body, reply_to) values (r, f, btrim(p_body), (select m.id from public.community_messages m where m.id = p_reply and m.room_id = r)) returning id into i; update public.community_rooms set last_at = now() where id = r;
  if p_jpeg is not null then insert into public.community_images (message_id, jpeg) values (i, p_jpeg); end if;
  insert into public.notifications (user_id, kind, category, title, message, target) select m.user_id, 'community_new', 'account', 'Mensagem nova em ' || p_name, left(regexp_replace(btrim(p_body), '\s+', ' ', 'g'), 120), '/comunidade?g=' || r::text from public.community_members m where m.room_id = r and m.user_id <> f and m.notify = 'all' and m.role <> 'removed' and public._cm_canal_ok(m.user_id);
  return i;
end $$;
revoke execute on function public._cm_canal_publica(text, text, bytea, bigint) from public, anon, authenticated;
