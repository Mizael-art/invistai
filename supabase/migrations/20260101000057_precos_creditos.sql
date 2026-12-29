-- Preços novos dos créditos (dono, 28/12/2026): mensagem 10, análise 30, robô montado pela IA 50. Um lugar só para o preço.
-- Administrador também desconta, para ver o contador como o cliente vê, mas nunca fica sem: quando o saldo não dá para a próxima ação mais cara, ele enche de novo.
create function public._ai_cost(p_kind text) returns integer language sql immutable set search_path = public as $$ select case p_kind when 'message' then 10 when 'analysis' then 30 when 'bot' then 50 end $$;
revoke all on function public._ai_cost(text) from public, anon, authenticated;
do $m$
declare r record; d text; c text := $a$cost integer := case p_kind when 'message' then 5 when 'analysis' then 15 end;$a$;
begin
  for r in select * from (values
    ('ai_spend', c, $a$cost integer := public._ai_cost(p_kind); adm boolean := public.is_admin(uid);$a$), ('ai_refund', c, $a$cost integer := public._ai_cost(p_kind);$a$),
    ('ai_spend', $a$if (v->>'left')::integer < cost then return$a$, $a$if adm and (v->>'left')::integer < cost then update public.ai_usage set day_credits = 0, week_credits = 0 where user_id = uid; elsif (v->>'left')::integer < cost then return$a$),
    ('ai_spend', $a$where a.user_id = uid returning * into r;$a$, $a$where a.user_id = uid returning * into r;
  if adm and (public._ai_credits_view(uid, r.day_credits, r.week_credits)->>'left')::integer < public._ai_cost('bot') then update public.ai_usage set day_credits = 0, week_credits = 0 where user_id = uid returning * into r; end if;$a$),
    ('ai_spend', $a$(p_kind = 'analysis')::integer$a$, $a$(p_kind in ('analysis','bot'))::integer$a$), ('ai_refund', $a$(p_kind = 'analysis')::integer$a$, $a$(p_kind in ('analysis','bot'))::integer$a$)
  ) x(f, de, para) loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.f; if (length(d) - length(replace(d, r.de, ''))) / length(r.de) <> 1 then raise exception 'trecho nao achado uma vez: % %', r.f, r.de; end if; execute replace(d, r.de, r.para);
  end loop;
end $m$;
