# IA 24h

Substitui o Achador de calls, que nunca rodou porque não estava agendado. A cada 5 minutos (`tradeon-ai24-tick`, pg_cron) o servidor:

1. acompanha as operações abertas com velas de 5m (stop antes do alvo na mesma vela);
2. retrata o mercado (40 perpétuos USDT mais negociados da Bybit);
3. relê cada moeda quando fecha a vela de 1h ou 4h, com as regras do Método TRADEON (`lib/trading/chartRead.ts`);
4. para cada entrada **confirmada**: simula 10.000 cenários, testa a regra no histórico do ativo, passa pelo gerente de risco e registra;
5. uma IA escreve o parecer do registro e, de hora em hora, o resumo do mercado.

A sequência de etapas é inspirada no projeto MIT [day-trader-skill](https://github.com/Jakeschincariol/day-trader-skill), de Jake Schincariol. Implementação própria, para cripto.

**Conta demo:** 1.000 USDT, 1% de risco por trade, margem de até 10% (5x), no máximo 5 abertas e 3 para o mesmo lado, para de entrar ao perder 3R no dia.
Meta de 3% a 5% ao mês. Atrás da meta o risco não aumenta. Meta batida ou −5% no mês: metade do risco. −10% no mês: pausa.

**Teste em velas reais (22/12/2026)** — BTC, ETH, SOL e XRP; 390 entradas confirmadas, taxas incluídas; ± = margem de 90%:

| | Trades | Média |
|---|---|---|
| Todas | 390 | −0,12R ± 0,10 |
| 1h, todas | 265 | −0,20R ± 0,12 |
| 1h, que passariam no risco | 64 | −0,41R ± 0,22 |
| 4h, todas | 125 | +0,05R ± 0,20 |
| 4h, que passariam no risco | 39 | +0,34R ± 0,39 |

Por isso 1h só é registrado em observação; apenas 4h entra na conta. **Não há lucro comprovado**: a amostra de 4h é pequena e a margem inclui zero.
