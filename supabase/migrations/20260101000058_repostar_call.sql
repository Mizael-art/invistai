-- Repostar call (dono, 28/12/2026): só administrador. O automático tenta de novo nas contas que ficaram de fora da call ativa.
-- Nunca mexe em quem entrou (aberta, abrindo, fechando) nem em quem já entrou e saiu. Valem as mesmas travas da cópia: dono ligou, plano Max, stop, perda máxima, preço perto da entrada.
alter table public.vip_calls add column reposted_at timestamptz;
create function public._call_out(p_id uuid) returns table (conn uuid, trade uuid, exchange text, reason text) language sql stable security definer set search_path = public as $$
  select c.id, t.id, c.exchange, t.reason from public.vip_calls v join public.broker_connections c on c.vip_auto and c.trading_enabled and c.can_trade and c.status = 'active' and (public.current_plan(c.user_id) = 'max' or public.is_admin(c.user_id))
    left join public.vip_auto_trades t on t.call_id = v.id and t.connection_id = c.id
  where v.id = p_id and v.status = 'active' and v.market = 'crypto_futures' and (t.id is null or (t.status in ('error', 'skipped') and t.qty is null)) $$;
revoke all on function public._call_out(uuid) from public, anon, authenticated;
create function public.admin_repost_call(p_id uuid, p_dry boolean default true) returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public._require_admin(); c public.vip_calls; r jsonb;
begin
  select * into c from public.vip_calls where id = p_id for update;
  if c.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.status <> 'active' or c.market <> 'crypto_futures' then raise exception 'not_active' using errcode = '22023'; end if;
  select jsonb_build_object('out', count(*), 'real', count(*) filter (where o.exchange <> 'demo'), 'why', coalesce(jsonb_agg(distinct o.reason) filter (where o.reason is not null), '[]'::jsonb),
    'open', (select count(*) from public.vip_auto_trades t where t.call_id = p_id and t.status = 'open')) into r from public._call_out(p_id) o;
  if p_dry then return r; end if;
  if c.reposted_at > now() - interval '1 minute' then raise exception 'too_soon' using errcode = '22023'; end if;
  if (r->>'out')::int = 0 then raise exception 'nobody_out' using errcode = '22023'; end if;
  perform public._audit(uid, 'vip_call.repost', 'vip_call', p_id::text, r);      -- guarda os motivos antigos antes de liberar a nova tentativa
  delete from public.vip_auto_trades t using public._call_out(p_id) o where t.id = o.trade;
  update public.vip_calls set reposted_at = now(), updated_at = now() where id = p_id;
  return r;
end $$;
revoke all on function public.admin_repost_call(uuid, boolean) from public, anon; grant execute on function public.admin_repost_call(uuid, boolean) to authenticated;
do $m$ declare r record; d text; begin
  for r in select * from (values ('v.published_at > c.vip_auto_at', 'greatest(v.published_at, v.reposted_at) > c.vip_auto_at'), ($a$v.published_at > now() - interval '10 minutes'$a$, $a$greatest(v.published_at, v.reposted_at) > now() - interval '10 minutes'$a$)) x(de, para) loop
    select pg_get_functiondef('public.vip_auto_load(text)'::regprocedure) into d; if (length(d) - length(replace(d, r.de, ''))) / length(r.de) <> 1 then raise exception 'trecho nao achado uma vez: %', r.de; end if; execute replace(d, r.de, r.para);
  end loop;
end $m$;
