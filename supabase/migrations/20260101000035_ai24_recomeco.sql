-- Uma operação aberta por moeda E tempo: a observação de 1h não pode ocupar a vaga da entrada de 4h, que é a que vale para a conta.
drop index if exists public.ai24_one_open;
create unique index if not exists ai24_one_open on public.ai24_trades (symbol, tf) where status = 'open';
-- Encerra pelo prazo (preço de mercado, na próxima passada) o que ficou da regra antiga e os contratos de ação que entraram antes do filtro de cripto.
update public.ai24_trades set max_until = now() where status = 'open' and (analysis->>'exit' is distinct from 'trail' or symbol = 'SPCXUSDT');
