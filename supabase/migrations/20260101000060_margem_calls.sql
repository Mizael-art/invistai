-- Tamanho da cópia (regra do dono, 29/12/2026): a % vem do TRADE (margem que o método usou sobre a conta dele, de 1% a 5%) e vale sobre o total da conta do cliente. Menos de US$ 5 vira US$ 5 de margem.
-- Call postada de um método guarda a % dele; call feita à mão usa a que o administrador escolher (3% se não escolher).
alter table public.vip_calls add column margin_pct numeric check (margin_pct between 1 and 5);
create function public._call_margin() returns trigger language plpgsql security definer set search_path = public as $$
declare m numeric;
begin
  if new.source is not null then
    select 100 * s.frac / nullif(s.leverage, 0) into m from public.auto_signals s where s.strategy = new.source and s.symbol = replace(new.symbol, '/', '')
      and s.opened_at = case when new.source = 'ia24' then (select t.opened_at from public.ai24_trades t where t.id::text = new.source_ref) else to_timestamp(new.source_ref::numeric / 1000) end order by s.created_at desc limit 1;
  end if;
  new.margin_pct := round(least(5, greatest(1, coalesce(m, new.margin_pct, 3))), 2); return new;
end $$;
revoke all on function public._call_margin() from public, anon, authenticated;
create trigger vip_calls_margem before insert or update of source, source_ref, margin_pct on public.vip_calls for each row execute function public._call_margin();
update public.vip_calls set margin_pct = null where status in ('active', 'draft');
do $m$ declare r record; d text; begin
  for r in select * from (values ('admin_create_call', 'leverage, notes, analyst, source, source_ref, created_by)', 'leverage, notes, analyst, source, source_ref, margin_pct, created_by)'), ('admin_create_call', $a$nullif(p->>'source_ref',''), uid)$a$, $a$nullif(p->>'source_ref',''), nullif(p->>'margin_pct','')::numeric, uid)$a$)) x(f, de, para) loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.f; if (length(d) - length(replace(d, r.de, ''))) / length(r.de) <> 1 then raise exception 'trecho nao achado uma vez: % %', r.f, r.de; end if; execute replace(d, r.de, r.para);
  end loop;
end $m$;
