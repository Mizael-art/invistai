-- Agendador do bot simulado: chama /api/bot/tick a cada 5 minutos (pg_cron + pg_net).
-- O segredo (BOT_SECRET) NÃO fica no repositório: o agendamento foi aplicado em produção trocando <BOT_SECRET> pelo valor real.
-- Em bancos sem pg_cron (testes locais), não faz nada.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then create extension if not exists pg_cron; end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
end $$;
-- select cron.schedule('tradeon-bot-tick', '*/5 * * * *',
--   $$select net.http_get(url := 'https://tradeon-coral.vercel.app/api/bot/tick?k=<BOT_SECRET>', timeout_milliseconds := 55000)$$);
