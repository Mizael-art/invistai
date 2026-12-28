-- Comunidade sem cadastro à parte: criou a conta, já está dentro. Nome e foto vêm do perfil. `nick` vira só o código interno da pessoa (link, busca, @).
alter table public.community_people alter column rules_at drop not null, alter column rules_at drop default, add column nome_ok boolean not null default true;
-- Texto liso para comparar: sem acento, sem espaço, e números que imitam letras viram letras.
create function public._cm_liso(t text) returns text language sql immutable set search_path = public as $$ select regexp_replace(translate(lower(coalesce(t, '')), 'áàâãäåéèêëíìîïóòôõöúùûüçñ01345', 'aaaaaaeeeeiiiiooooouuuucnoieas'), '[^a-z0-9]', '', 'g') $$;
create function public._cm_reservado(t text) returns boolean language sql immutable set search_path = public as $$ select public._cm_liso(t) ~ '(admin|tradeon|suporte|support|equipe|moderador|oficial|fundador)' $$;
-- Nome que os outros veem: o do perfil. Nome que imita a equipe, com link, telefone ou letra estranha não passa: aparece o código. Quem entrou antes de saber que o nome apareceria sai abreviado até salvar o nome de novo.
create function public._cm_nome(u uuid) returns text language sql stable security definer set search_path = public as $$
  select case when n is null or (not public.is_admin(u) and (n !~ '^[A-Za-zÀ-ÖØ-öø-ÿ0-9 .''_-]{2,120}$' or public._cm_reservado(n) or length(regexp_replace(n, '[^0-9]', '', 'g')) > 5 or n ~* '\.(com|net|org|io|me|app|xyz|top|vip|site|online|br|gg)($|[^a-z])')) then nick
    when nome_ok or position(' ' in n) = 0 then left(n, 40) else left(initcap(split_part(n, ' ', 1)), 30) || ' ' || upper(left(regexp_replace(n, '^.* ', ''), 1)) || '.' end
  from (select c.nick, c.nome_ok, nullif(btrim(regexp_replace(p.name, '\s+', ' ', 'g')), '') n from public.community_people c left join public.profiles p on p.id = c.user_id where c.user_id = u) x $$;
-- Coloca a pessoa na comunidade e no Global. Começa com o resultado escondido; quem quiser mostra.
create function public._cm_garante(u uuid) returns void language plpgsql volatile security definer set search_path = public as $$
declare b text; i integer := 0;
begin
  if u is null or exists (select 1 from public.community_people where user_id = u) then return; end if;
  select left(public._cm_liso(split_part(btrim(coalesce(p.name, '')), ' ', 1)), 12) into b from auth.users a left join public.profiles p on p.id = a.id where a.id = u; if not found then return; end if;
  if b is null or length(b) < 2 or public._cm_reservado(b) then b := 'trader'; end if;
  loop i := i + 1;
    begin insert into public.community_people (user_id, nick, private, created_at) select u, b || (1000 + floor(random() * case when i < 5 then 9000 else 9000000 end))::integer, true, coalesce(a.created_at, now()) from auth.users a where a.id = u; exit;
    exception when unique_violation then if exists (select 1 from public.community_people where user_id = u) then exit; end if; if i > 20 then raise; end if; end;
  end loop;
  insert into public.community_members (room_id, user_id, notify, read_id) select r.id, u, 'mentions', coalesce((select max(m.id) from public.community_messages m where m.room_id = r.id), 0) from public.community_rooms r where r.kind = 'global' on conflict do nothing;
end $$;
-- Roda depois do gatilho que cria o perfil (ordem alfabética). Falha aqui nunca impede criar a conta: community_me tenta de novo.
create function public._cm_conta_nova() returns trigger language plpgsql security definer set search_path = public as $$ begin begin perform public._cm_garante(new.id); exception when others then raise warning 'comunidade: %', sqlerrm; end; return null; end $$;
create trigger on_auth_user_zz_comunidade after insert on auth.users for each row execute function public._cm_conta_nova();
create function public._cm_nome_salvo() returns trigger language plpgsql security definer set search_path = public as $$ begin if new.name is distinct from old.name then update public.community_people set nome_ok = true where user_id = new.id and not nome_ok; end if; return null; end $$;
create trigger profiles_nome_comunidade after update of name on public.profiles for each row execute function public._cm_nome_salvo();
do $$ declare x uuid; begin for x in select id from auth.users loop perform public._cm_garante(x); end loop; end $$;
update public.community_people set nome_ok = false;
drop function public.community_join(text);

create or replace function public.community_me() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := auth.uid(); p record;
begin
  if u is null then return null; end if; perform public._cm_garante(u); select * into p from public.community_people where user_id = u; if not found then return null; end if;
  return jsonb_build_object('id', u, 'nick', p.nick, 'seen', p.rules_at is not null, 'banned_until', case when p.banned_until > now() then p.banned_until end, 'admin', public.is_admin(u), 'card', public._cm_card(u));
end $$;
-- Primeira visita: leu as regras e escolheu se mostra o resultado em %.
create function public.community_welcome(p_open boolean) returns void language plpgsql volatile security definer set search_path = public as $$ declare u uuid := public._cm_uid(); begin update public.community_people set rules_at = now(), private = not coalesce(p_open, false) where user_id = u; end $$;
create function public.community_my_photo() returns jsonb language sql stable security definer set search_path = public as $$ select jsonb_build_object('nick', p.nick, 'v', f.v) from public.community_people p join public.community_photos f on f.user_id = p.user_id where p.user_id = auth.uid() $$;
-- Daqui para baixo: as mesmas funções de antes, mostrando o nome do perfil e o canal com cadeado para quem é Free.
create or replace function public._cm_card(u uuid) returns jsonb language sql stable security definer set search_path = public as $$ select jsonb_build_object('nick', p.nick, 'name', public._cm_nome(u), 'photo', (select v from public.community_photos f where f.user_id = u), 'days', (select count(*) from public.community_days d where d.user_id = u), 'staff', public.is_admin(u), 'founder', u = (select a.user_id from public.app_admins a order by a.created_at, a.user_id limit 1), 'plan', case when public.is_admin(u) then 'max' else public.current_plan(u) end) from public.community_people p where p.user_id = u $$;
create or replace function public.community_rooms() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid();
begin
  perform public._cm_canal_entra(u);
  return jsonb_build_object(
    'mine', coalesce((select jsonb_agg(x order by case x->>'kind' when 'global' then 0 when 'channel' then 1 else 2 end, (x->>'last_at') desc) from (select jsonb_build_object('id', r.id, 'kind', r.kind, 'name', r.name, 'about', r.about, 'public', r.is_public, 'owner', r.owner_id = u, 'notify', m.notify, 'invite', case when r.kind = 'group' and (r.is_public or r.owner_id = u) then r.invite end, 'last_at', r.last_at, 'members', case when r.kind = 'group' then (select count(*) from public.community_members z where z.room_id = r.id and z.role <> 'removed') end,
      'unread', (select count(*) from (select 1 from public.community_messages c where c.room_id = r.id and c.id > m.read_id and c.user_id <> u and c.deleted_at is null and not c.hidden limit 100) q),
      'last', (select jsonb_build_object('nick', public._cm_nome(p.user_id), 'body', left(c.body, 80)) from public.community_messages c join public.community_people p on p.user_id = c.user_id where c.room_id = r.id and c.deleted_at is null and not c.hidden and not exists (select 1 from public.community_blocks b where b.user_id = u and b.blocked_id = c.user_id) order by c.id desc limit 1)) x
      from public.community_rooms r join public.community_members m on m.room_id = r.id and m.user_id = u and m.role <> 'removed' where r.kind <> 'channel' or public._cm_canal_ok(u)) s), '[]'::jsonb),
    'locked', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'about', r.about)) from public.community_rooms r where r.kind = 'channel' and not public._cm_canal_ok(u)), '[]'::jsonb),
    'open', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'about', r.about, 'members', r.n) order by r.n desc, r.last_at desc) from (select r.*, (select count(*) from public.community_members z where z.room_id = r.id and z.role <> 'removed') n from public.community_rooms r where r.kind = 'group' and r.is_public and not exists (select 1 from public.community_members z where z.room_id = r.id and z.user_id = u) order by r.last_at desc limit 40) r), '[]'::jsonb));
end $$;
create or replace function public.community_read(p_room uuid, p_after bigint, p_before bigint) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); j jsonb;
begin
  if not public._cm_in(p_room, u) then raise exception 'not_found' using errcode = 'P0002'; end if;
  select coalesce(jsonb_agg(x order by (x->>'id')::bigint), '[]'::jsonb) into j from (select jsonb_build_object('id', c.id, 'nick', p.nick, 'mine', c.user_id = u, 'staff', public.is_admin(c.user_id), 'at', c.created_at, 'gone', c.deleted_at is not null or c.hidden, 'body', case when c.deleted_at is null and not c.hidden then c.body else '' end, 'img', c.deleted_at is null and not c.hidden and exists (select 1 from public.community_images g where g.message_id = c.id),
      'reply', (select jsonb_build_object('nick', public._cm_nome(q.user_id), 'body', case when o.deleted_at is null and not o.hidden then left(o.body, 90) else 'Mensagem apagada' end) from public.community_messages o join public.community_people q on q.user_id = o.user_id where o.id = c.reply_to)) x
    from public.community_messages c join public.community_people p on p.user_id = c.user_id where c.room_id = p_room and (p_after is null or c.id > p_after) and (p_before is null or c.id < p_before) and not exists (select 1 from public.community_blocks b where b.user_id = u and b.blocked_id = c.user_id) order by c.id desc limit 50) s;
  if p_before is null then update public.community_members m set read_id = greatest(read_id, coalesce((select max(id) from public.community_messages where room_id = p_room), 0)) where m.room_id = p_room and m.user_id = u and read_id < coalesce((select max(id) from public.community_messages where room_id = p_room), 0); end if;
  if p_before is null then
    update public.community_members set seen_at = now() where room_id = p_room and user_id = u and (seen_at is null or seen_at < now() - interval '8 seconds');
    update public.notifications set read_at = now() where user_id = u and read_at is null and target = '/comunidade?g=' || p_room::text;
  end if;
  -- apagadas ou escondidas há pouco, para sumirem de quem já estava com a tela aberta
  return jsonb_build_object('items', j, 'people', coalesce((select jsonb_object_agg(q.nick, public._cm_card(q.user_id)) from (select distinct p.user_id, p.nick from jsonb_array_elements(j) e join public.community_people p on p.nick = e->>'nick') q), '{}'::jsonb), 'gone', coalesce((select jsonb_agg(id) from (select id from public.community_messages where room_id = p_room and (deleted_at > now() - interval '2 minutes' or hidden) order by id desc limit 50) g), '[]'::jsonb));
end $$;
create or replace function public.community_queue() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform public._require_admin(); return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nick', public._cm_nome(p.user_id), 'room', r.name, 'body', c.body, 'hidden', c.hidden, 'n', q.n, 'reasons', q.rs) order by q.n desc, c.id desc) from (select message_id, count(*) n, array_agg(distinct reason) rs from public.community_reports where not done group by 1 order by 2 desc limit 50) q join public.community_messages c on c.id = q.message_id join public.community_people p on p.user_id = c.user_id join public.community_rooms r on r.id = c.room_id where c.deleted_at is null), '[]'::jsonb); end $$;
create or replace function public.community_send(secret text, p_room uuid, p_body text, p_reply bigint) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); b text := btrim(coalesce(p_body, '')); i bigint; me text; rm record; av jsonb;
begin
  perform public._billing_auth(secret); if not public._cm_in(p_room, u) then raise exception 'not_found' using errcode = 'P0002'; end if; if exists (select 1 from public.community_rooms where id = p_room and kind = 'channel') and not public.is_admin(u) then raise exception 'read_only' using errcode = '42501'; end if; if char_length(b) not between 1 and 1000 then raise exception 'invalid' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('cm:' || u::text, 0)); if (select count(*) from public.community_messages where user_id = u and created_at > now() - interval '1 minute') >= 8 then raise exception 'slow_down' using errcode = '22023'; end if;
  if exists (select 1 from public.community_messages where user_id = u and body = b and created_at > now() - interval '2 minutes') then raise exception 'repeated' using errcode = '22023'; end if;
  if p_reply is not null and not exists (select 1 from public.community_messages where id = p_reply and room_id = p_room) then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.community_messages (room_id, user_id, body, reply_to) values (p_room, u, b, p_reply) returning id into i; update public.community_rooms set last_at = now() where id = p_room returning * into rm; me := public._cm_nome(u);
  with alvo as (select m.user_id, m.notify, m.read_id, m.noticed_id, m.user_id = (select user_id from public.community_messages where id = p_reply) as resp, b ~* ('(^|[^A-Za-z0-9_.])@' || replace(p.nick, '.', '\.') || '($|[^A-Za-z0-9_])') as menc from public.community_members m join public.community_people p on p.user_id = m.user_id where m.room_id = p_room and m.user_id <> u and m.role <> 'removed' and m.notify <> 'none' and (m.seen_at is null or m.seen_at < now() - interval '20 seconds') and not exists (select 1 from public.community_blocks x where x.user_id = m.user_id and x.blocked_id = u)),
    quem as (select user_id, case when coalesce(resp, false) then 'reply' when menc then 'mention' else 'new' end k from alvo where coalesce(resp, false) or menc or (notify = 'all' and noticed_id <= read_id) limit 200),
    marca as (update public.community_members m set noticed_id = i from quem q where m.room_id = p_room and m.user_id = q.user_id returning 1)
  select coalesce(jsonb_agg(jsonb_build_object('user', user_id, 'kind', k)), '[]'::jsonb) into av from quem;
  return jsonb_build_object('id', i, 'nick', me, 'room', rm.name, 'notify', av);
end $$;
create or replace function public.community_friend(p_nick text, p_act text) returns text language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); t uuid; me text; st text;
begin
  select user_id into t from public.community_people where lower(nick) = lower(p_nick); if t is null or t = u then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fr:' || least(u, t)::text || greatest(u, t)::text, 0)); st := public._cm_amizade(u, t); me := public._cm_nome(u);
  if p_act = 'remove' then delete from public.community_friends where (a = u and b = t) or (a = t and b = u); return null; end if;
  if p_act <> 'add' then raise exception 'invalid' using errcode = '22023'; end if; if st in ('ok', 'out') then return st; end if;
  if (select count(*) from public.community_friends where a = u or b = u) >= 200 or (st is null and (select count(*) from public.community_friends where a = u and created_at > now() - interval '1 day') >= 20) then raise exception 'too_many_friends' using errcode = '22023'; end if;
  if st = 'in' then update public.community_friends set ok = true where a = t and b = u; insert into public.notifications (user_id, kind, category, title, message, target) values (t, 'community_friend', 'account', me || ' aceitou seu pedido', 'Agora vocês podem comparar os resultados em %.', '/comunidade?v=amigos'); return 'ok'; end if;
  insert into public.community_friends (a, b) values (u, t);
  if not exists (select 1 from public.community_blocks where user_id = t and blocked_id = u) then insert into public.notifications (user_id, kind, category, title, message, target) values (t, 'community_friend', 'account', me || ' quer ser seu amigo', 'Aceite para comparar os resultados em %.', '/comunidade?v=amigos'); end if; return 'out';
end $$;
create or replace function public.community_search(p_q text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid(); q text := public._cm_liso(p_q);
begin return coalesce((select jsonb_agg(public._cm_card(x.user_id) || jsonb_build_object('bio', x.bio)) from (select p.user_id, p.bio from public.community_people p where not p.private and (p.banned_until is null or p.banned_until < now()) and (q = '' or position(q in public._cm_liso(p.nick)) > 0 or position(q in public._cm_liso(public._cm_nome(p.user_id))) > 0) order by (position(q in public._cm_liso(public._cm_nome(p.user_id))) = 1) desc, (select count(*) from public.community_days d where d.user_id = p.user_id) desc, lower(p.nick) limit 30) x), '[]'::jsonb); end $$;
create or replace function public.community_profile_set(secret text, p_bio text, p_private boolean) returns void language plpgsql volatile security definer set search_path = public as $$ declare u uuid := public._cm_uid(); begin perform public._billing_auth(secret); update public.community_people set bio = left(btrim(coalesce(p_bio, '')), 160), private = coalesce(p_private, false), rules_at = coalesce(rules_at, now()) where user_id = u; end $$;
create or replace function public.community_results_save(secret text, p_source text, p_conn uuid, p_days jsonb, p_trades jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  perform public._billing_auth(secret); if not exists (select 1 from public.community_people where user_id = u and (rules_at is not null or not private)) or not exists (select 1 from public.broker_connections where id = p_conn and user_id = u) then return; end if;
  insert into public.community_results as c (user_id, source, conn, day, pnl, base, n) select u, p_source, p_conn, (d->>'day')::date, (d->>'pnl')::numeric, (d->>'base')::numeric, (d->>'n')::integer from jsonb_array_elements(p_days) d where (d->>'base')::numeric > 0 and (d->>'day')::date between public._br_today() - 8 and public._br_today() limit 9
  on conflict (user_id, conn, day) do update set pnl = case when excluded.n >= c.n then excluded.pnl else c.pnl end, n = greatest(c.n, excluded.n), base = greatest(c.base, excluded.base), updated_at = now();
  -- cada trade em % da conta no começo do dia; conta abaixo de US$ 50 não entra; o que já foi gravado não muda
  insert into public.community_trades (user_id, source, conn, at, symbol, side, pct) select u, p_source, p_conn, (t->>'at')::timestamptz, t->>'symbol', t->>'side', greatest(-999, least(9999, round((t->>'pnl')::numeric / c.base * 100, 2))) from jsonb_array_elements(p_trades) t join public.community_results c on c.user_id = u and c.conn = p_conn and c.day = (t->>'day')::date where c.base >= 50 and t->>'symbol' ~ '^[A-Z0-9]{2,30}$' and (t->>'at')::timestamptz between now() - interval '9 days' and now() + interval '5 minutes' limit 200 on conflict do nothing;
end $$;
revoke all on function public._cm_liso(text), public._cm_reservado(text), public._cm_nome(uuid), public._cm_garante(uuid), public._cm_conta_nova(), public._cm_nome_salvo(), public.community_me(), public.community_welcome(boolean), public.community_my_photo() from public, anon, authenticated;
grant execute on function public.community_me(), public.community_welcome(boolean), public.community_my_photo() to authenticated;
