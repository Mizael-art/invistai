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
