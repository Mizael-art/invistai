# IA 24h

Substitui o Achador de calls, que nunca rodou porque não estava agendado. A cada 5 minutos (`tradeon-ai24-tick`, pg_cron) o servidor:

1. acompanha as operações abertas com velas de 5m (stop antes do alvo na mesma vela);
2. retrata o mercado (40 perpétuos USDT mais negociados da Bybit);
3. relê cada moeda quando fecha a vela de 1h ou 4h, com as regras do Método TRADEON (`lib/trading/rule.ts`);
4. para cada entrada **confirmada**: simula 10.000 cenários, testa a regra no histórico do ativo, passa pelo gerente de risco e registra;
5. uma IA escreve o parecer do registro e, de hora em hora, o resumo do mercado.

A sequência de etapas é inspirada no projeto MIT [day-trader-skill](https://github.com/Jakeschincariol/day-trader-skill), de Jake Schincariol. Implementação própria, para cripto.

**Conta demo:** 1.000 USDT, 0,4% de risco por trade, margem de até 10% (5x), no máximo 5 abertas e 3 para o mesmo lado, para de entrar ao perder 3R no dia.
Meta de 3% a 5% ao mês. Atrás da meta o risco não aumenta. Meta batida ou −5% no mês: metade do risco. −10% no mês: pausa.

**Regra atual (23/12/2026):** só opera a favor do tempo maior, com preço e EMA 50 do lado certo da EMA 200, quando o recuo termina ou o extremo é vencido. Sai por stop móvel de 3 ATR, recalculado a cada passada com as velas fechadas do próprio tempo; o alvo é só referência. Só o 4h entra na conta. Os testes estão em [METODO_PESQUISA.md](METODO_PESQUISA.md).

Registros abertos antes desta data continuam com stop e alvo fixos.
