-- Amigos: pedido, aceite e comparação de resultado em %. Quem tem o perfil fechado continua sem mostrar o resultado, inclusive para amigos.
create table public.community_friends (a uuid not null references auth.users (id) on delete cascade, b uuid not null references auth.users (id) on delete cascade, ok boolean not null default false, created_at timestamptz not null default now(), primary key (a, b), check (a <> b));
create unique index community_friends_pair on public.community_friends (least(a, b), greatest(a, b)); create index community_friends_b on public.community_friends (b);
alter table public.community_friends enable row level security; revoke all on public.community_friends from anon, authenticated;
-- null = nada; ok = amigos; out = eu pedi; in = a outra pessoa pediu
create function public._cm_amizade(u uuid, o uuid) returns text language sql stable security definer set search_path = public as $$ select case when f.ok then 'ok' when f.a = u then 'out' else 'in' end from public.community_friends f where (f.a = u and f.b = o) or (f.a = o and f.b = u) $$;
-- O ranking abre sozinho quando 20 pessoas com perfil aberto tiverem resultado nos últimos 30 dias.
create function public._cm_ranking_aberto() returns boolean language sql stable security definer set search_path = public as $$ select count(distinct r.user_id) >= 20 from public.community_results r join public.community_people p on p.user_id = r.user_id where r.day > current_date - 30 and not p.private $$;
create function public.community_friend(p_nick text, p_act text) returns text language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid(); t uuid; me text; st text;
begin
  select user_id into t from public.community_people where lower(nick) = lower(p_nick); if t is null or t = u then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fr:' || least(u, t)::text || greatest(u, t)::text, 0)); st := public._cm_amizade(u, t); select nick into me from public.community_people where user_id = u;
  if p_act = 'remove' then delete from public.community_friends where (a = u and b = t) or (a = t and b = u); return null; end if;
  if p_act <> 'add' then raise exception 'invalid' using errcode = '22023'; end if; if st in ('ok', 'out') then return st; end if;
  if (select count(*) from public.community_friends where a = u or b = u) >= 200 or (st is null and (select count(*) from public.community_friends where a = u and created_at > now() - interval '1 day') >= 20) then raise exception 'too_many_friends' using errcode = '22023'; end if;
  if st = 'in' then update public.community_friends set ok = true where a = t and b = u; insert into public.notifications (user_id, kind, category, title, message, target) values (t, 'community_friend', 'account', me || ' aceitou seu pedido', 'Agora vocês podem comparar os resultados em %.', '/comunidade?v=amigos'); return 'ok'; end if;
  insert into public.community_friends (a, b) values (u, t);
  if not exists (select 1 from public.community_blocks where user_id = t and blocked_id = u) then insert into public.notifications (user_id, kind, category, title, message, target) values (t, 'community_friend', 'account', me || ' quer ser seu amigo', 'Aceite para comparar os resultados em %.', '/comunidade?v=amigos'); end if; return 'out';
end $$;
create function public.community_friends(p_source text, p_days integer) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid();
begin
  if p_source not in ('real','demo') or p_days not in (7, 30, 36500) then raise exception 'invalid' using errcode = '22023'; end if;
  return jsonb_build_object(
    'list', (select jsonb_agg(public._cm_card(z.id) || jsonb_build_object('me', z.id = u, 'closed', p.private and z.id <> u, 'pct', case when not p.private or z.id = u then x.pct end, 'n', case when not p.private or z.id = u then x.n end) order by (case when not p.private or z.id = u then x.pct end) desc nulls last, lower(p.nick))
      from (select u as id union select case when f.a = u then f.b else f.a end from public.community_friends f where f.ok and (f.a = u or f.b = u)) z join public.community_people p on p.user_id = z.id left join public._cm_pct(p_source, p_days) x on x.user_id = z.id),
    'in', coalesce((select jsonb_agg(public._cm_card(f.a) order by f.created_at desc) from public.community_friends f where f.b = u and not f.ok and not exists (select 1 from public.community_blocks k where k.user_id = u and k.blocked_id = f.a)), '[]'::jsonb),
    'out', coalesce((select jsonb_agg(public._cm_card(f.b) order by f.created_at desc) from public.community_friends f where f.a = u and not f.ok), '[]'::jsonb));
end $$;
create or replace function public.community_rooms() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid := public._cm_uid();
begin
  perform public._cm_canal_entra(u);
  return jsonb_build_object(
    'mine', coalesce((select jsonb_agg(x order by case x->>'kind' when 'global' then 0 when 'channel' then 1 else 2 end, (x->>'last_at') desc) from (select jsonb_build_object('id', r.id, 'kind', r.kind, 'name', r.name, 'about', r.about, 'public', r.is_public, 'owner', r.owner_id = u, 'notify', m.notify, 'invite', case when r.kind = 'group' and (r.is_public or r.owner_id = u) then r.invite end, 'last_at', r.last_at, 'members', case when r.kind = 'group' then (select count(*) from public.community_members z where z.room_id = r.id and z.role <> 'removed') end,
      'unread', (select count(*) from (select 1 from public.community_messages c where c.room_id = r.id and c.id > m.read_id and c.user_id <> u and c.deleted_at is null and not c.hidden limit 100) q),
      'last', (select jsonb_build_object('nick', p.nick, 'body', left(c.body, 80)) from public.community_messages c join public.community_people p on p.user_id = c.user_id where c.room_id = r.id and c.deleted_at is null and not c.hidden and not exists (select 1 from public.community_blocks b where b.user_id = u and b.blocked_id = c.user_id) order by c.id desc limit 1)) x
      from public.community_rooms r join public.community_members m on m.room_id = r.id and m.user_id = u and m.role <> 'removed' where r.kind <> 'channel' or public._cm_canal_ok(u)) s), '[]'::jsonb),
    'open', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'about', r.about, 'members', r.n) order by r.n desc, r.last_at desc) from (select r.*, (select count(*) from public.community_members z where z.room_id = r.id and z.role <> 'removed') n from public.community_rooms r where r.kind = 'group' and r.is_public and not exists (select 1 from public.community_members z where z.room_id = r.id and z.user_id = u) order by r.last_at desc limit 40) r), '[]'::jsonb));
end $$;
create or replace function public.community_profile(p_nick text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid(); t record; aberto boolean;
begin
  select * into t from public.community_people where lower(nick) = lower(p_nick); if not found then raise exception 'not_found' using errcode = 'P0002'; end if; aberto := not t.private or t.user_id = u or public.is_admin(u);
  return public._cm_card(t.user_id) || jsonb_build_object('me', t.user_id = u, 'friend', public._cm_amizade(u, t.user_id), 'private', t.private, 'open', aberto, 'since', t.created_at, 'bio', case when aberto then t.bio else '' end, 'results', case when aberto then (select jsonb_object_agg(s, jsonb_build_object('d7', (select jsonb_build_object('pct', pct, 'n', n) from public._cm_pct(s, 7) x where x.user_id = t.user_id), 'd30', (select jsonb_build_object('pct', pct, 'n', n) from public._cm_pct(s, 30) x where x.user_id = t.user_id), 'all', (select jsonb_build_object('pct', pct, 'n', n) from public._cm_pct(s, 36500) x where x.user_id = t.user_id))) from unnest(array['real','demo']) s) end);
end $$;
create or replace function public.community_rank(p_source text, p_days integer) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid(); j jsonb;
begin
  if p_source not in ('real','demo') or p_days not in (1, 7, 30, 36500) then raise exception 'invalid' using errcode = '22023'; end if; if not public._cm_ranking_aberto() then return jsonb_build_object('soon', true); end if;
  with r as (select x.user_id, x.pct, x.n, row_number() over (order by x.pct desc, x.n desc, x.user_id) pos from public._cm_pct(p_source, p_days) x join public.community_people p on p.user_id = x.user_id where x.n >= 3 and not p.private and (p.banned_until is null or p.banned_until < now()))
  select jsonb_build_object('top', coalesce((select jsonb_agg(public._cm_card(t.user_id) || jsonb_build_object('pos', t.pos, 'pct', t.pct, 'n', t.n) order by t.pos) from (select * from r order by pos limit 50) t), '[]'::jsonb), 'me', (select jsonb_build_object('pos', pos, 'pct', pct, 'n', n) from r where user_id = u)) into j; return j;
end $$;
create or replace function public.community_best(p_source text, p_days integer) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._cm_uid();
begin
  if p_source not in ('real','demo') or p_days not in (1, 7, 30, 36500) then raise exception 'invalid' using errcode = '22023'; end if; if not public._cm_ranking_aberto() then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(public._cm_card(t.user_id) || jsonb_build_object('pos', t.pos, 'pct', t.pct, 'symbol', t.symbol, 'side', t.side, 'at', t.at) order by t.pos) from (select x.*, row_number() over (order by x.pct desc, x.at desc) pos from public.community_trades x join public.community_people p on p.user_id = x.user_id where x.source = p_source and x.at > now() - make_interval(days => p_days) and x.pct > 0 and not p.private and (p.banned_until is null or p.banned_until < now()) order by x.pct desc, x.at desc limit 30) t), '[]'::jsonb);
end $$;
revoke execute on function public._cm_amizade(uuid, uuid), public._cm_ranking_aberto(), public.community_friend(text, text), public.community_friends(text, integer) from public, anon, authenticated;
grant execute on function public.community_friend(text, text), public.community_friends(text, integer) to authenticated;
