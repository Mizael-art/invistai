-- Call que veio da IA 24h, da Claude ou do Bot: o método de origem cuida da saída. Alvo opcional; `trail` guarda o stop que já andou (o `stop` continua sendo o inicial).
alter table public.vip_calls alter column tp1 drop not null, add column source text check (source in ('claude','bot','ia24')), add column source_ref text check (char_length(source_ref) between 1 and 64), add column trail numeric check (trail > 0);
alter table public.vip_calls drop constraint vip_calls_levels, drop constraint vip_calls_close_reason_check;
alter table public.vip_calls add constraint vip_calls_close_reason_check check (close_reason in ('stop','targets','manual','method')),
  add constraint vip_calls_source check ((source is null) = (source_ref is null) and (source is not null or (tp1 is not null and trail is null))),
  add constraint vip_calls_levels check (
    (case direction when 'long' then stop < entry else stop > entry end)
    and (tp1 is null or case direction when 'long' then tp1 > entry else tp1 < entry end)
    and (tp2 is null or (tp1 is not null and case direction when 'long' then tp2 > tp1 else tp2 < tp1 end))
    and (tp3 is null or (tp2 is not null and case direction when 'long' then tp3 > tp2 else tp3 < tp2 end))
    and (tp4 is null or (tp3 is not null and case direction when 'long' then tp4 > tp3 else tp4 < tp3 end)));
create unique index vip_calls_source_unico on public.vip_calls (source, source_ref, symbol) where status = 'active' and source is not null;
do $m$
declare r record; d text;
begin
  for r in select * from (values
    ('admin_create_call', $a$leverage, notes, analyst, created_by)$a$, $a$leverage, notes, analyst, source, source_ref, created_by)$a$),
    ('admin_create_call', $a$(p->>'tp1')::numeric$a$, $a$nullif(p->>'tp1','')::numeric$a$),
    ('admin_create_call', $a$nullif(p->>'analyst',''), uid)$a$, $a$nullif(p->>'analyst',''), nullif(p->>'source',''), nullif(p->>'source_ref',''), uid)$a$),
    ('admin_update_call', $a$tp1 = (p->>'tp1')::numeric$a$, $a$tp1 = nullif(p->>'tp1','')::numeric$a$),
    ('admin_publish_call', $a$left(format('Entrada %s · Stop %s · TP1 %s', c.entry, c.stop, c.tp1), 1000)$a$, $a$left(format('Entrada %s · Stop %s · %s', trim_scale(c.entry), trim_scale(c.stop), case when c.tp1 is null then 'Saída pelo stop móvel' else 'Alvo ' || trim_scale(c.tp1)::text end), 1000)$a$),
    ('admin_close_call', $a$when 'stop' then c.stop when$a$, $a$when 'stop' then coalesce(c.trail, c.stop) when$a$),
    ('vip_stop_load', $a$'stop', c.stop,$a$, $a$'stop', coalesce(c.trail, c.stop),$a$),
    ('vip_stop_close', $a$c.stop is distinct from p_stop$a$, $a$coalesce(c.trail, c.stop) is distinct from p_stop$a$),
    ('vip_stop_close', $a$vip_call_result(c.direction, c.entry, c.stop, c.leverage, null)$a$, $a$vip_call_result(c.direction, c.entry, coalesce(c.trail, c.stop), c.leverage, null)$a$),
    ('vip_stop_close', $a$exit_price = c.stop, close_reason = 'stop', stop_hit = true$a$, $a$exit_price = coalesce(c.trail, c.stop), close_reason = case when c.trail is null then 'stop' else 'method' end, stop_hit = (c.trail is null)$a$),
    ('vip_stop_close', $a$values (p_id, 'stop_hit', c.stop, null), (p_id, 'closed', c.stop, 'Encerrada sozinha: o preço tocou no stop.')$a$, $a$values (p_id, 'stop_hit', coalesce(c.trail, c.stop), null), (p_id, 'closed', coalesce(c.trail, c.stop), case when c.trail is null then 'Encerrada sozinha: o preço tocou no stop.' else 'Encerrada sozinha: o preço tocou no stop móvel.' end)$a$),
    ('vip_stop_close', $a$'Call encerrada no stop: '$a$, $a$case when c.trail is null then 'Call encerrada no stop: ' else 'Call encerrada no stop móvel: ' end$a$),
    ('vip_stop_close', $a$trim_scale(c.stop)::text$a$, $a$trim_scale(coalesce(c.trail, c.stop))::text$a$),
    ('vip_stop_close', $a$jsonb_build_object('exit', c.stop,$a$, $a$jsonb_build_object('exit', coalesce(c.trail, c.stop),$a$),
    ('vip_auto_load', $a$v.stop is distinct from t.stop_loss$a$, $a$coalesce(v.trail, v.stop) is distinct from t.stop_loss$a$)
  ) x(f, de, para) loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.f;
    if (length(d) - length(replace(d, r.de, ''))) / length(r.de) <> 1 then raise exception 'trecho nao achado uma vez: % %', r.f, r.de; end if; execute replace(d, r.de, r.para);
  end loop;
  -- a cópia automática usa o stop que vale agora (aparece duas vezes na função)
  select pg_get_functiondef('public.vip_auto_load(text)'::regprocedure) into d; if (length(d) - length(replace(d, $a$to_jsonb(v) - 'created_by' - 'notes'$a$, ''))) / length($a$to_jsonb(v) - 'created_by' - 'notes'$a$) <> 2 then raise exception 'vip_auto_load mudou'; end if;
  execute replace(d, $a$to_jsonb(v) - 'created_by' - 'notes'$a$, $a$(to_jsonb(v) - 'created_by' - 'notes') || jsonb_build_object('stop', coalesce(v.trail, v.stop))$a$);
end $m$;
