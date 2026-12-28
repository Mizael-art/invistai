-- Scalp descontinuado: desliga em todas as contas e o banco não deixa ligar de novo. O histórico continua guardado.
update public.broker_connections set scalp_auto = false where scalp_auto;
create or replace function public.scalp_auto_set(p_id uuid, p_on boolean, p_max_risk numeric default null) returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_on is distinct from false then raise exception 'scalp_ended' using errcode = '22023'; end if;
  update public.broker_connections set scalp_auto = false where id = p_id and user_id = auth.uid(); if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;
