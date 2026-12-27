-- Claude Credits: um saldo só para mensagens (5) e análises (15) feitas com o Claude. 50 por dia e 500 por mês; administrador, 100.000.
-- Cada chamada custa dinheiro de verdade ao dono (API da Anthropic): além do saldo do usuário, há um teto de gasto do app inteiro por mês, conferido aqui.
create table public.claude_spends (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, kind text not null check (kind in ('chat','analysis')), credits integer not null check (credits > 0),
  day date not null, status text not null default 'held' check (status in ('held','running','ok','refunded')), model text, in_tokens integer, out_tokens integer, usd numeric(12,6) not null default 0 check (usd >= 0), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index claude_spends_user on public.claude_spends (user_id, day); create index claude_spends_day on public.claude_spends (day);
alter table public.claude_spends enable row level security; revoke all on public.claude_spends from anon, authenticated;
create function public._claude_balance(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d int; m int; ld int := 50; lm int := 500; hoje date := public._br_today();
begin
  if public.is_admin(uid) then ld := 100000; lm := 100000; end if;
  select coalesce(sum(credits) filter (where day = hoje), 0), coalesce(sum(credits), 0) into d, m from public.claude_spends where user_id = uid and status <> 'refunded' and day >= date_trunc('month', hoje)::date;
  return jsonb_build_object('day_limit', ld, 'month_limit', lm, 'day_left', greatest(0, ld - d), 'month_left', greatest(0, lm - m), 'left', greatest(0, least(ld - d, lm - m)), 'chat', 5, 'analysis', 15);
end $$;
create function public.claude_credits() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if; return public._claude_balance(auth.uid()); end $$;
-- Reserva os créditos ANTES de chamar o modelo. Só o servidor (segredo) chama, na sessão do próprio usuário.
create function public.claude_spend(secret text, p_kind text, p_cap_usd numeric) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); b jsonb; c int; g numeric; r uuid;
begin
  perform public._billing_auth(secret); if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_kind not in ('chat','analysis') then raise exception 'invalid' using errcode = '22023'; end if; c := case p_kind when 'chat' then 5 else 15 end;
  perform pg_advisory_xact_lock(hashtextextended('claude:' || uid::text, 0));
  b := public._claude_balance(uid); if (b->>'left')::int < c then return jsonb_build_object('ok', false, 'reason', case when (b->>'month_left')::int < c then 'month' else 'day' end, 'credits', b); end if;
  -- o que está em andamento entra no teto com uma estimativa
  select coalesce(sum(case when status in ('held','running') and created_at > now() - interval '10 minutes' then greatest(usd, 0.15) else usd end), 0) into g from public.claude_spends where day >= date_trunc('month', public._br_today())::date;
  if g >= greatest(p_cap_usd, 0) then return jsonb_build_object('ok', false, 'reason', 'cap', 'credits', b); end if;
  insert into public.claude_spends (user_id, kind, credits, day) values (uid, p_kind, c, public._br_today()) returning id into r;
  return jsonb_build_object('ok', true, 'id', r, 'credits', public._claude_balance(uid));
end $$;
-- Uma reserva serve para uma chamada só.
create function public.claude_claim(secret text, p_id uuid) returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._billing_auth(secret); update public.claude_spends set status = 'running', updated_at = now() where id = p_id and user_id = auth.uid() and status = 'held' and created_at > now() - interval '10 minutes'; return found;
end $$;
-- Fecha a conta: deu certo, os créditos ficam gastos; falhou, voltam. O custo em dólar é gravado nos dois casos.
create function public.claude_settle(secret text, p_id uuid, p_ok boolean, p_model text default null, p_in integer default null, p_out integer default null, p_usd numeric default 0) returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._billing_auth(secret);
  update public.claude_spends set status = case when p_ok then 'ok' else 'refunded' end, model = left(p_model, 60), in_tokens = p_in, out_tokens = p_out, usd = greatest(coalesce(p_usd, 0), 0), updated_at = now() where id = p_id and user_id = auth.uid() and status in ('held','running');
  return public._claude_balance(auth.uid());
end $$;
-- Quanto o Claude custou no mês (só administrador).
create function public.claude_month() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_admin();
  return (select jsonb_build_object('usd', coalesce(sum(usd), 0), 'chamadas', count(*) filter (where status = 'ok'), 'usuarios', count(distinct user_id)) from public.claude_spends where day >= date_trunc('month', public._br_today())::date);
end $$;
revoke execute on function public._claude_balance(uuid), public.claude_credits(), public.claude_spend(text, text, numeric), public.claude_claim(text, uuid), public.claude_settle(text, uuid, boolean, text, integer, integer, numeric), public.claude_month() from public, anon, authenticated;
grant execute on function public.claude_credits(), public.claude_spend(text, text, numeric), public.claude_claim(text, uuid), public.claude_settle(text, uuid, boolean, text, integer, integer, numeric), public.claude_month() to authenticated;
