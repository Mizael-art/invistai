-- =====================================================================
-- Segurança: verificação em duas etapas (app autenticador), histórico de ações da conta e alertas ao admin.
-- =====================================================================
create table if not exists public.user_2fa (user_id uuid primary key references auth.users(id) on delete cascade, secret_enc text not null, enabled boolean not null default false,
  last_step bigint, enabled_at timestamptz, created_at timestamptz not null default now());
alter table public.user_2fa enable row level security; revoke all on public.user_2fa from anon, authenticated;

-- Leitura/gravação só pelo servidor (segredo) e sempre para o usuário logado.
create or replace function public.tfa_get(secret text) returns table (secret_enc text, enabled boolean, last_step bigint) language plpgsql stable security definer set search_path = public as $$
begin perform public._billing_auth(secret); if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return query select t.secret_enc, t.enabled, t.last_step from public.user_2fa t where t.user_id = auth.uid(); end $$;
create or replace function public.tfa_setup(secret text, p_secret_enc text) returns void language plpgsql volatile security definer set search_path = public as $$
begin perform public._billing_auth(secret); if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if exists (select 1 from public.user_2fa where user_id = auth.uid() and enabled) then raise exception 'already_enabled' using errcode = '22023'; end if;
  insert into public.user_2fa (user_id, secret_enc) values (auth.uid(), p_secret_enc) on conflict (user_id) do update set secret_enc = excluded.secret_enc, last_step = null; end $$;
-- Marca o passo usado (o mesmo código não vale duas vezes) e liga/desliga.
create or replace function public.tfa_mark(secret text, p_step bigint, p_enabled boolean) returns void language plpgsql volatile security definer set search_path = public as $$
begin perform public._billing_auth(secret); if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_enabled is false then delete from public.user_2fa where user_id = auth.uid(); return; end if;
  update public.user_2fa set last_step = greatest(coalesce(last_step, 0), p_step), enabled = coalesce(p_enabled, enabled), enabled_at = case when p_enabled and not enabled then now() else enabled_at end
  where user_id = auth.uid(); end $$;
-- Status público para o próprio usuário (sem o segredo).
create or replace function public.tfa_status() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select enabled from public.user_2fa where user_id = auth.uid()), false); $$;

-- Histórico de ações sensíveis (ordens, fechamento, TP/SL, robôs, limites, 2FA, demo).
create table if not exists public.action_log (id bigserial primary key, user_id uuid not null references auth.users(id) on delete cascade, at timestamptz not null default now(),
  kind text not null check (char_length(kind) <= 40), ok boolean not null default true, account text check (account in ('real','demo','testnet')), symbol text check (char_length(symbol) <= 20),
  detail text check (char_length(detail) <= 300), device text check (char_length(device) <= 80));
create index if not exists action_log_user on public.action_log(user_id, at desc);
alter table public.action_log enable row level security;
create policy "action_log_select_own" on public.action_log for select using (auth.uid() = user_id);
revoke all on public.action_log from anon, authenticated; grant select on public.action_log to authenticated;
create or replace function public.log_action(secret text, p_user uuid, p_kind text, p_ok boolean, p_account text, p_symbol text, p_detail text, p_device text) returns void language plpgsql volatile security definer set search_path = public as $$
begin perform public._billing_auth(secret);
  insert into public.action_log (user_id, kind, ok, account, symbol, detail, device) values (p_user, left(p_kind, 40), coalesce(p_ok, true), p_account, left(p_symbol, 20), left(p_detail, 300), left(p_device, 80));
  delete from public.action_log where user_id = p_user and at < now() - interval '400 days'; end $$;

-- Alerta para os administradores (no máximo 1 por tipo a cada hora).
create or replace function public.admin_alert(secret text, p_kind text, p_title text, p_message text) returns int language plpgsql volatile security definer set search_path = public as $$
declare n int := 0; a uuid;
begin perform public._billing_auth(secret);
  for a in select id from auth.users u where public.is_admin(u.id) loop
    if not exists (select 1 from public.notifications where user_id = a and kind = left('admin_' || p_kind, 60) and created_at > now() - interval '1 hour') then
      insert into public.notifications (user_id, kind, category, title, message, target) values (a, left('admin_' || p_kind, 60), 'account', left(p_title, 200), left(p_message, 1000), '/admin'); n := n + 1;
    end if;
  end loop; return n; end $$;

revoke execute on function public.tfa_get(text), public.tfa_setup(text, text), public.tfa_mark(text, bigint, boolean), public.tfa_status(), public.log_action(text, uuid, text, boolean, text, text, text, text), public.admin_alert(text, text, text, text) from public, anon;
grant execute on function public.tfa_get(text), public.tfa_setup(text, text), public.tfa_mark(text, bigint, boolean), public.tfa_status() to authenticated;
grant execute on function public.log_action(text, uuid, text, boolean, text, text, text, text), public.admin_alert(text, text, text, text) to anon, authenticated;
