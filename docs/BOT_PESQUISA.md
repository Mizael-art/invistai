# Bot simulado — pesquisa e validação (dez/2026)

**Dados:** velas de 1h da Bybit (perpétuos USDT), jun/2024 → dez/2026, 12 criptos: BTC, ETH, SOL, XRP, BNB, DOGE, LINK, AVAX, SUI, NEAR, VIRTUAL, ASTER
(VIRTUAL e ASTER têm histórico menor). 4h e diário são agregados do 1h.

**Método (walk-forward simples):** corte de data comum em 60% do período. Os parâmetros de cada estratégia são escolhidos só com os dados
*antes* do corte, pelo resultado agregado dos 12 ativos (um único conjunto de parâmetros para todos, para reduzir sobreajuste).
A validação usa só os dados *depois* do corte.

**Custos:** taxa taker de 0,055% por lado, slippage de 0,03% nas entradas, stops e saídas a mercado, funding de 0,01% a cada 8h, sempre contra.
**Risco:** 1% do capital por trade, alavancagem máxima de 5x. Stop é avaliado antes do alvo quando os dois cabem na mesma vela.

**Critério de aprovação (fixado antes):** fator de lucro ≥ 1,2 e expectativa ≥ 0,08R fora da amostra, ≥ 40 trades, lucro em ≥ 58% dos ativos,
drawdown mediano < 20% e fator de lucro ≥ 1,1 dentro da amostra.

| Estratégia | TF | Fora da amostra (trades · PF · expectativa) | Resultado |
|---|---|---|---|
| Rompimento Donchian 30 + ADX, stop móvel 3 ATR | 4h | 345 · 1,32 · +0,145R · 9/12 ativos no lucro | **aprovada** |
| Tartaruga 55/20 | 1D | 67 · 2,01 · +0,445R · 7/12 | **aprovada** |
| Pullback EMA 20/50/200 | 1h e 4h | PF 0,78 e 0,91 | reprovada |
| Donchian 1h, RSI(2), compressão de Bollinger, Supertrend 1h | 1h | todas com PF < 1 | reprovadas |
| Cruzamento de EMAs, Supertrend | 4h / 1D | PF 1,05–1,16 fora da amostra | reprovadas |

**Robustez das aprovadas:** parâmetros vizinhos continuam positivos (Donchian 4h n = 20–60: PF 1,19–1,39; Tartaruga 20–70: PF 1,73–2,11),
e com custos piores (taxa ×1,5 e slippage ×2) ficam em PF 1,26 e 1,97.

**Limitações honestas:** o período teve tendências fortes em cripto, o que favorece seguidores de tendência; o resultado pode piorar em mercado lateral.
Testamos 13 estratégias, então parte do resultado pode ser sorte. Taxa de acerto das aprovadas é baixa (34% e 51%): sequências de perdas são normais.
**Day trade em 1h não passou**: depois dos custos, todas perderam. Ele roda só na conta "laboratório", separado, para medir à frente.

**Regras do bot:** as mesmas do backtest (`lib/bot/engine.ts` usa as estratégias de `lib/bot/strategies.ts`). Máximo de 6 posições por conta,
pausa automática de novas entradas com queda de 15% desde o pico, sem novas entradas depois de perder 3% no dia. Nada é enviado à corretora.

Reproduzir: `npx tsx scripts/research.ts <pasta com SYMBOL_60.json> saida.json` (o histórico vem de `/api/bot/history`, protegido por segredo).

## Reteste ampliado — 30 criptos (21/12/2026)

**Dados:** velas de 4h da Bybit, mar/2024 → dez/2026. Às 12 moedas originais somaram-se 18: ADA, LTC, DOT, TRX, BCH, ATOM, APT, ARB, OP, INJ, TIA, SEI, WLD, FIL, AAVE, UNI, ETC, HBAR.
Script: `npx tsx scripts/research-swing.ts <pasta 1h> <pasta 4h> saida.json` (resultado em `lib/bot/research-swing.json`).

**Universo novo (parâmetros já fixados, moedas nunca vistas):** Rompimento 4h — 1.505 trades, PF 1,05, +0,02R (positivo, porém fraco);
Tartaruga diária — 275 trades, PF 0,95, −0,03R (não se sustentou).

**Walk-forward 60/40 nas 30 moedas** (novo critério extra: mínimo do intervalo de 90% da expectativa > 0):
Rompimento 4h **aprovado** de novo (444 trades, PF 1,39, +0,17R, 22/30 no lucro). Tartaruga diária reprovada (só 9/30 no lucro).
Perto de passar: Cruzamento EMA 4h (PF 1,22), Supertrend 4h (PF 1,22), Pullback 4h (PF 1,13).

**Mudanças no bot:** conta principal só com o Rompimento 4h; Tartaruga diária e as três "quase aprovadas" vão para o **Laboratório swing**,
rodando em paralelo em 30 moedas. **Validação à frente automática** (`lib/bot/validate.ts`): com 40 trades, PF ≥ 1,2, expectativa ≥ 0,08R e
mínimo do IC 90% > 0 a estratégia é promovida para a principal; uma validada com máximo do IC 90% < 0 é rebaixada. Laboratórios arriscam 0,5% por trade,
sem pausa e com até 120 posições, para não perder sinais (o que conta ali é o resultado em R).

## Correção da validação à frente (22/12/2026)

Em 22/12 os 54 trades fechados até então terminaram quase todos no mesmo movimento: o mercado virou para cima e parou dezenas de shorts em moedas diferentes em poucas horas.
A regra antiga contava cada um como prova independente e podia promover ou rebaixar uma estratégia com 2 ou 3 dias de mercado.
Agora são exigidos **40 trades em pelo menos 20 dias diferentes de fechamento**, e o intervalo de 90% usa erro-padrão agrupado por dia. Os trades já registrados contam como um dia.
As estratégias, os parâmetros e o risco não mudaram.

## IA do gráfico: teste da regra em velas reais (22/12/2026)

BTC, ETH, SOL e XRP; ~4.000 velas de 1h, ~2.000 de 4h e 1.000 de 15m (Bybit), um trade por vez, taxa + slippage de 0,17% ida e volta.
- Regra anterior (ordem limite na zona, sem confirmação; amostra de 2.000/1.000/1.000 velas): 220 trades, 17% no alvo, −0,45R por trade.
- Regra atual (vela de confirmação + stop de pelo menos 1,2 ATR): 231 trades, 29% no alvo, **−0,12R** por trade. 4h: +0,17R (64 trades). 1h: −0,12R (139). 15m: −0,76R (28).
- Últimos ~40% do período: −0,22R. Foram comparadas 14 variações; nenhuma mostrou vantagem comprovada. **A regra não está validada para dinheiro real.**
