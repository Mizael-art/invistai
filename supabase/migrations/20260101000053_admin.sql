-- Call VIP que bate no stop fecha sozinha. O servidor lê o preço; o banco confere se a call e o stop ainda são os mesmos.
create function public.vip_stop_load(secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'symbol', c.symbol, 'market', c.market, 'direction', c.direction, 'stop', c.stop, 'since', greatest(c.published_at, (select max(e.created_at) from public.vip_call_events e where e.call_id = c.id and e.type = 'edited')))) from public.vip_calls c where c.status = 'active' and c.market like 'crypto%'), '[]'::jsonb);
end $$;
create function public.vip_stop_close(secret text, p_id uuid, p_stop numeric, p_at timestamptz) returns boolean language plpgsql volatile security definer set search_path = public as $$
declare c public.vip_calls; r record; quando timestamptz;
begin
  perform public._billing_auth(secret); select * into c from public.vip_calls where id = p_id for update;
  if c.id is null or c.status <> 'active' or c.stop is distinct from p_stop then return false; end if;
  quando := least(now(), greatest(c.published_at, coalesce(p_at, now()))); select * into r from public.vip_call_result(c.direction, c.entry, c.stop, c.leverage, null);
  update public.vip_calls set status = 'closed', exit_price = c.stop, close_reason = 'stop', stop_hit = true, gross_result_pct = r.gross, net_result_pct = r.net, closed_at = quando, updated_at = now() where id = p_id;
  insert into public.vip_call_events (call_id, type, price, note) values (p_id, 'stop_hit', c.stop, null), (p_id, 'closed', c.stop, 'Encerrada sozinha: o preço tocou no stop.');
  insert into public.notifications (user_id, kind, category, title, message, target) select u.id, 'vip_call', 'market', left('Call encerrada no stop: ' || c.symbol, 200), 'O preço tocou no stop em ' || trim_scale(c.stop)::text || '. Quem usa as calls automáticas tem a posição fechada junto.', '/calls/' || p_id from auth.users u where public.current_plan(u.id) in ('pro','max') or public.is_admin(u.id);
  perform public._audit(null, 'vip_call.auto_stop', 'vip_call', p_id::text, jsonb_build_object('exit', c.stop, 'gross', r.gross)); return true;
end $$;
-- Mesa do administrador: cada call ativa com a situação de quem está no automático, e quantas contas estão ligadas.
create function public.admin_desk() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_admin();
  return jsonb_build_object('auto', (select jsonb_build_object('real', count(*) filter (where exchange <> 'demo'), 'demo', count(*) filter (where exchange = 'demo')) from public.broker_connections where vip_auto and trading_enabled and status = 'active'),
    'calls', coalesce((select jsonb_object_agg(x.call_id, x.j) from (select t.call_id, jsonb_build_object('open', count(*) filter (where t.status in ('open','opening')), 'closing', count(*) filter (where t.status = 'closing'), 'closed', count(*) filter (where t.status = 'closed'), 'fail', count(*) filter (where t.status in ('error','skipped'))) j from public.vip_auto_trades t join public.vip_calls c on c.id = t.call_id and (c.status = 'active' or c.closed_at > now() - interval '2 days') group by 1) x), '{}'::jsonb),
    'problems', coalesce((select jsonb_agg(jsonb_build_object('email', u.email, 'symbol', t.symbol, 'status', t.status, 'reason', t.reason, 'at', t.updated_at) order by t.updated_at desc) from (select * from public.vip_auto_trades where status in ('error','closing') and updated_at > now() - interval '7 days' order by updated_at desc limit 10) t join auth.users u on u.id = t.user_id), '[]'::jsonb));
end $$;
-- Aviso no sino para um grupo de usuários. No máximo 5 por dia.
create function public.admin_broadcast(p_to text, p_title text, p_message text, p_target text default null) returns integer language plpgsql volatile security definer set search_path = public as $$
declare a uuid := public._require_admin(); n integer;
begin
  if p_to not in ('all','free','pro','max') or char_length(btrim(coalesce(p_title, ''))) not between 3 and 80 or char_length(btrim(coalesce(p_message, ''))) not between 3 and 400 then raise exception 'invalid' using errcode = '22023'; end if;
  if (select count(*) from public.admin_audit_logs where action = 'broadcast' and created_at > now() - interval '1 day') >= 5 then raise exception 'too_many' using errcode = '22023'; end if;
  insert into public.notifications (user_id, kind, category, title, message, target) select u.id, 'team', 'account', btrim(p_title), btrim(p_message), p_target from auth.users u where p_to = 'all' or public.current_plan(u.id) = p_to; get diagnostics n = row_count;
  perform public._audit(a, 'broadcast', 'users', p_to, jsonb_build_object('title', btrim(p_title), 'n', n)); return n;
end $$;
revoke execute on function public.vip_stop_load(text), public.vip_stop_close(text, uuid, numeric, timestamptz), public.admin_desk(), public.admin_broadcast(text, text, text, text) from public, anon, authenticated;
grant execute on function public.vip_stop_load(text), public.vip_stop_close(text, uuid, numeric, timestamptz) to anon, authenticated;
grant execute on function public.admin_desk(), public.admin_broadcast(text, text, text, text) to authenticated;
