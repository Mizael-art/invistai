-- =====================================================================
-- Indicação e Reset Coins (27/12/2026). Cada conta tem um código. Quando a pessoa indicada paga o primeiro plano, quem indicou ganha 3 Reset Coins.
-- Uma Reset Coin zera os créditos gastos no dia e na semana, na hora. Só pagamento confirmado conta (cortesia não); reembolso desfaz.
-- =====================================================================
create table if not exists public.referral_codes (user_id uuid primary key references auth.users (id) on delete cascade, code text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{6}$'), created_at timestamptz not null default now());
create table if not exists public.referrals (invited_id uuid primary key references auth.users (id) on delete cascade, inviter_id uuid not null references auth.users (id) on delete cascade, created_at timestamptz not null default now(),
  payment_id uuid, rewarded_at timestamptz, reversed_at timestamptz, check (invited_id <> inviter_id));
create index if not exists referrals_inviter on public.referrals (inviter_id);
create table if not exists public.reset_coins (user_id uuid primary key references auth.users (id) on delete cascade, coins integer not null default 0 check (coins >= 0), used integer not null default 0 check (used >= 0), updated_at timestamptz not null default now());
alter table public.referral_codes enable row level security; alter table public.referrals enable row level security; alter table public.reset_coins enable row level security;
revoke all on public.referral_codes, public.referrals, public.reset_coins from anon, authenticated;   -- tudo passa pelas funções abaixo

create or replace function public._ref_clean(c text) returns text language sql immutable set search_path = public as $$ select upper(regexp_replace(coalesce(c, ''), '[^A-Za-z0-9]', '', 'g')) $$;

-- Liga a conta a quem indicou. Uma vez só, antes do primeiro pagamento, em até 30 dias do cadastro; não vale para si mesmo nem troca de indicação entre dois.
create or replace function public._ref_apply(uid uuid, p_code text) returns void language plpgsql security definer set search_path = public as $$
declare inv uuid;
begin
  select user_id into inv from public.referral_codes where code = public._ref_clean(p_code); if inv is null then raise exception 'bad_code' using errcode = '22023'; end if;
  if inv = uid then raise exception 'own_code' using errcode = '22023'; end if;
  if exists (select 1 from public.referrals where invited_id = uid) then raise exception 'already' using errcode = '22023'; end if;
  if exists (select 1 from public.referrals where invited_id = inv and inviter_id = uid) then raise exception 'bad_code' using errcode = '22023'; end if;
  if exists (select 1 from public.subscription_payments where user_id = uid and amount_cents > 0 and status in ('paid', 'refunded', 'partially_refunded')) or exists (select 1 from auth.users where id = uid and created_at < now() - interval '30 days') then raise exception 'too_late' using errcode = '22023'; end if;
  insert into public.referrals (invited_id, inviter_id) values (uid, inv);
end $$;
create or replace function public.referral_apply(p_code text) returns void language plpgsql security definer set search_path = public as $$
begin if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if; perform public._ref_apply(auth.uid(), p_code); end $$;
-- Cadastro: o servidor confere o código antes de criar a conta (com segredo, para ninguém testar códigos por fora).
create or replace function public.referral_exists(secret text, p_code text) returns boolean language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); return exists (select 1 from public.referral_codes where code = public._ref_clean(p_code)); end $$;
create or replace function public._ref_signup() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data->>'ref', '') <> '' then begin perform public._ref_apply(new.id, new.raw_user_meta_data->>'ref'); exception when others then null; end; end if;   -- indicação nunca impede o cadastro
  return new;
end $$;
drop trigger if exists on_auth_user_ref on auth.users;
create trigger on_auth_user_ref after insert on auth.users for each row execute function public._ref_signup();

create or replace function public.referral_me() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); c text;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select code into c from public.referral_codes where user_id = uid;
  for i in 1..8 loop exit when c is not null;
    insert into public.referral_codes (user_id, code) select uid, string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + get_byte(b, g) % 31, 1), '') from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') b) x, generate_series(0, 5) g on conflict do nothing;
    select code into c from public.referral_codes where user_id = uid;
  end loop;
  return jsonb_build_object('code', c, 'coins', coalesce((select coins from public.reset_coins where user_id = uid), 0), 'used', coalesce((select used from public.reset_coins where user_id = uid), 0),
    'invited', (select count(*) from public.referrals where inviter_id = uid), 'paid', (select count(*) from public.referrals where inviter_id = uid and rewarded_at is not null and reversed_at is null),
    'can_add', not exists (select 1 from public.referrals where invited_id = uid) and exists (select 1 from auth.users where id = uid and created_at >= now() - interval '30 days') and not exists (select 1 from public.subscription_payments where user_id = uid and amount_cents > 0 and status in ('paid', 'refunded', 'partially_refunded')));
end $$;

-- Prêmio: no primeiro pagamento de verdade da pessoa indicada. O reembolso total do mesmo pagamento tira as moedas que ainda não foram usadas.
create or replace function public._ref_payment() returns trigger language plpgsql security definer set search_path = public as $$
declare r public.referrals;
begin
  if new.status = 'paid' and new.amount_cents > 0 then
    update public.referrals set rewarded_at = now(), payment_id = new.id where invited_id = new.user_id and rewarded_at is null returning * into r;
    if r.invited_id is not null then
      insert into public.reset_coins (user_id, coins) values (r.inviter_id, 3) on conflict (user_id) do update set coins = public.reset_coins.coins + 3, updated_at = now();
      insert into public.notifications (user_id, kind, category, title, message, target) values (r.inviter_id, 'referral', 'account', 'Você ganhou 3 Reset Coins', 'Uma pessoa que você indicou assinou um plano. Use quando quiser para renovar seus créditos na hora.', '/aprender/creditos');
    end if;
  elsif new.status = 'refunded' then
    update public.referrals set reversed_at = now() where invited_id = new.user_id and payment_id = new.id and reversed_at is null returning * into r;
    if r.invited_id is not null then update public.reset_coins set coins = greatest(coins - 3, 0), updated_at = now() where user_id = r.inviter_id; end if;
  end if;
  return new;
exception when others then return new;   -- o prêmio nunca derruba o registro do pagamento
end $$;
drop trigger if exists on_payment_ref on public.subscription_payments;
create trigger on_payment_ref after insert or update of status on public.subscription_payments for each row execute function public._ref_payment();

create or replace function public._ai_credits_view(uid uuid, d integer, w integer) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('plan', p.id, 'day_used', d, 'day_max', p.credits_day, 'day_left', greatest(p.credits_day - d, 0), 'week_used', w, 'week_max', p.credits_week,
    'week_left', case when p.credits_week is null then null else greatest(p.credits_week - w, 0) end, 'left', greatest(least(p.credits_day - d, coalesce(p.credits_week - w, p.credits_day - d)), 0),
    'coins', coalesce((select c.coins from public.reset_coins c where c.user_id = uid), 0))
  from public.subscription_plans p where p.id = public.current_plan(uid);
$$;
-- Usa 1 Reset Coin: zera o gasto do dia e da semana. Com os créditos cheios, recusa para não desperdiçar.
create or replace function public.credits_reset() returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r public.ai_usage;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  r := public._ai_usage_today(uid); if r.day_credits = 0 and r.week_credits = 0 then raise exception 'full' using errcode = '22023'; end if;
  update public.reset_coins set coins = coins - 1, used = used + 1, updated_at = now() where user_id = uid and coins > 0; if not found then raise exception 'no_coins' using errcode = '22023'; end if;
  update public.ai_usage set day_credits = 0, week_credits = 0, updated_at = now() where user_id = uid;
  return public._ai_credits_view(uid, 0, 0);
end $$;
revoke all on function public._ref_clean(text), public._ref_apply(uuid, text), public.referral_apply(text), public.referral_exists(text, text), public._ref_signup(), public.referral_me(), public._ref_payment(), public._ai_credits_view(uuid, integer, integer), public.credits_reset() from public, anon, authenticated;
grant execute on function public.referral_apply(text), public.referral_me(), public.credits_reset() to authenticated; grant execute on function public.referral_exists(text, text) to anon, authenticated;
