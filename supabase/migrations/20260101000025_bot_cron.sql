-- Agendador do bot simulado: chama /api/bot/tick a cada 5 minutos (pg_cron + pg_net).
-- O segredo (BOT_SECRET) NÃO fica no repositório: aplicar trocando <BOT_SECRET> pelo valor real no SQL Editor/CLI.
create extension if not exists pg_cron;
create extension if not exists pg_net;
-- select cron.schedule('tradeon-bot-tick', '*/5 * * * *',
--   $$select net.http_get(url := 'https://tradeon-coral.vercel.app/api/bot/tick?k=<BOT_SECRET>', timeout_milliseconds := 55000)$$);
