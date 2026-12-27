-- =====================================================================
-- Limite de tentativas (login, cadastro, senha, 2FA) valendo em todos os servidores ao mesmo tempo.
-- Antes cada servidor contava só na própria memória. A chave chega embaralhada: nenhum e-mail ou IP é guardado aqui.
-- =====================================================================
create table if not exists public.rate_hits (key text primary key check (key ~ '^[0-9a-f]{64}$'), n integer not null default 1, reset_at timestamptz not null);
create index if not exists rate_hits_reset_idx on public.rate_hits (reset_at);
alter table public.rate_hits enable row level security;
revoke all on table public.rate_hits from public, anon, authenticated;
/** Conta uma tentativa. true = pode seguir; false = passou do limite na janela. */
create or replace function public.rate_hit(secret text, p_key text, p_max integer, p_secs integer) returns boolean language plpgsql volatile security definer set search_path = public as $$
declare c integer;
begin
  perform public._billing_auth(secret);
  if p_max < 1 or p_secs not between 1 and 86400 then raise exception 'invalid' using errcode = '22023'; end if;
  insert into public.rate_hits as h (key, n, reset_at) values (p_key, 1, now() + make_interval(secs => p_secs))
    on conflict (key) do update set n = case when h.reset_at <= now() then 1 else least(h.n + 1, 1000000) end, reset_at = case when h.reset_at <= now() then excluded.reset_at else h.reset_at end
    returning h.n into c;
  if random() < 0.02 then delete from public.rate_hits where key in (select key from public.rate_hits where reset_at < now() - interval '1 hour' limit 500 for update skip locked); end if;
  return c <= p_max;
end $$;
revoke all on function public.rate_hit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_hit(text, text, integer, integer) to anon, authenticated;
