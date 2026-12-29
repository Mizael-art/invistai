-- Mover o stop de uma call ativa (dono, 29/12/2026): só administrador; vale para todos. O stop inicial fica guardado em `stop`; o de agora fica em `trail`.
-- Nunca pior que o stop inicial. O evento 'edited' faz a conferência do toque ignorar os preços de antes da mudança. A cópia automática leva o stop novo para a corretora de cada cliente.
alter table public.vip_calls drop constraint vip_calls_source;
alter table public.vip_calls add constraint vip_calls_source check ((source is null) = (source_ref is null) and (source is not null or tp1 is not null));
create function public.admin_move_stop(p_id uuid, p_stop numeric) returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public._require_admin(); c public.vip_calls; up boolean; onde text;
begin
  select * into c from public.vip_calls where id = p_id for update;
  if c.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.status <> 'active' then raise exception 'not_active' using errcode = '22023'; end if;
  up := c.direction = 'long';
  if p_stop is null or p_stop <= 0 or (case when up then p_stop < c.stop else p_stop > c.stop end) then raise exception 'stop_worse' using errcode = '22023'; end if;
  if p_stop = coalesce(c.trail, c.stop) then raise exception 'stop_same' using errcode = '22023'; end if;
  update public.vip_calls set trail = case when p_stop = c.stop then null else p_stop end, updated_at = now() where id = p_id;
  onde := case when p_stop = c.entry then 'na entrada' when (p_stop > c.entry) = up then 'no lucro' else 'abaixo do risco inicial' end;
  insert into public.vip_call_events (call_id, type, price, note, created_by) values (p_id, 'edited', p_stop, 'Stop movido para ' || trim_scale(p_stop)::text || ' (' || onde || ').', uid);
  insert into public.notifications (user_id, kind, category, title, message, target) select u.id, 'vip_call', 'market', left('Stop movido: ' || c.symbol, 200),
    'O stop agora está em ' || trim_scale(p_stop)::text || case onde when 'na entrada' then ', no preço de entrada' when 'no lucro' then ', protegendo parte do lucro' else '' end || '. Nas calls automáticas ele muda sozinho.', '/calls/' || p_id
    from auth.users u where public.current_plan(u.id) = 'max' or public.is_admin(u.id);
  perform public._audit(uid, 'vip_call.move_stop', 'vip_call', p_id::text, jsonb_build_object('de', coalesce(c.trail, c.stop), 'para', p_stop));
end $$;
revoke all on function public.admin_move_stop(uuid, numeric) from public, anon; grant execute on function public.admin_move_stop(uuid, numeric) to authenticated;
do $m$ declare d text; a text := $a$jsonb_build_object('stop', coalesce(v.trail, v.stop))$a$; begin
  select pg_get_functiondef('public.vip_auto_load(text)'::regprocedure) into d; if (length(d) - length(replace(d, a, ''))) / length(a) <> 2 then raise exception 'vip_auto_load mudou'; end if;
  execute replace(d, a, $a$jsonb_build_object('stop', coalesce(v.trail, v.stop), 'stop0', v.stop)$a$);
end $m$;
