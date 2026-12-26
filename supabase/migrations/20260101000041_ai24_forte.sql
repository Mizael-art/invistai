-- IA 24h: entrada por movimento forte (sinal pronto do motor).
alter table public.ai24_trades drop constraint if exists ai24_trades_setup_check;
alter table public.ai24_trades add constraint ai24_trades_setup_check check (setup in ('recuo', 'continuacao', 'reversao', 'lateral', 'forte'));
