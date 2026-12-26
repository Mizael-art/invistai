-- =====================================================================
-- Exclusão da própria conta. Só pelo servidor (segredo + usuário logado), depois de conferir a senha e a 2FA.
-- Apagar a linha de auth.users apaga em cadeia perfil, conversas, chaves de corretora, demo, alertas, histórico e assinatura.
-- =====================================================================
create or replace function public.account_delete(secret text) returns text language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  perform public._billing_auth(secret);
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if public.is_admin(uid) then return 'admin_account'; end if;
  -- cobrança que ainda vai renovar: apagar a conta deixaria o cartão sendo cobrado sem dono
  if exists (select 1 from public.subscriptions s where s.user_id = uid and s.provider_subscription_id is not null
    and s.status in ('active','trialing','past_due','unpaid') and not s.cancel_at_period_end) then return 'subscription_active'; end if;
  -- robô com ordens na corretora: sem a conta ninguém mais o para
  if exists (select 1 from public.trade_bots b join public.broker_connections c on c.id = b.connection_id
    where b.user_id = uid and b.status in ('starting','running','stopping') and c.exchange <> 'demo') then return 'bots_running'; end if;
  delete from auth.users where id = uid;
  return 'ok';
end $$;
revoke all on function public.account_delete(text) from public, anon;
grant execute on function public.account_delete(text) to authenticated;
