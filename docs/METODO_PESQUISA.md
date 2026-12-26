# Método TRADEON: pesquisa e testes (23/12/2026)

O texto que a IA segue está em `docs/metodo/METODO_TRADEON.md` (no banco: `ai_settings.instructions`, editável em Admin → Treinar IA). A versão anterior está em `docs/metodo/METODO_v1.md`.
A regra de entrada em código está em `lib/trading/rule.ts` e `lib/trading/swing.ts`. Gráfico, teste no histórico e IA 24h usam as mesmas funções.

## De onde veio
- Quatro vídeos enviados pelo dono (cerca de 7 h, transcritos aqui): estrutura principal x interna, "um movimento do tempo maior é uma tendência no menor", três tempos, médias de 50/200, ADX, volume, stop móvel, gestão de risco.
- Literatura: há evidência de momentum de série temporal em cripto (Han, Kang e Ryu) e também de quedas fortes desse efeito (Financial Markets and Portfolio Management, 2025). Validação: separar ajuste de prova, contar quantas variações foram tentadas, desconfiar da melhor delas (Bailey e López de Prado).

## Dados
Velas reais da Bybit. 4h: 8 moedas (BTC, ETH, SOL, XRP, BNB, DOGE, LINK, AVAX), 5.000 velas cada (set/2024 a dez/2026). 1h: 7 moedas, 4.000 velas. 15m: 4 moedas, 4.000 velas.
Custos: 0,055% de taxa + 0,03% de slippage por lado. Entrada no fechamento, stop antes do ganho na mesma vela, sem olhar o futuro. ± = margem de 90%.

## Resultado da regra escolhida
| Tempo (direção) | Trades | Acerto | Média por trade |
|---|---|---|---|
| **4h (diário)** | 359 | 34% | **+0,15R ± 0,12** |
| 1h (4h + diário) | 214 | 40% | +0,04R ± 0,11 |
| 15m (4h + diário) | 113 | 35% | +0,06R ± 0,16 |
| 1D (semanal) | 28 | 18% | −0,14R ± 0,33 |

Regra anterior, em outra amostra (4 moedas, período menor): −0,12R em 231 trades.

No 4h: período de ajuste +0,16R (154), período de prova +0,14R (205); com custo dobrado, +0,14R e +0,11R; 8 de 9 trimestres positivos; positivo com stop móvel de 2,5 a 5 ATR, mas não com 2 ATR.

## O que ajudou e o que não ajudou (4h: ajuste | prova)
- **A favor do tempo maior:** no 1h, com stop móvel, +0,08R a favor contra −0,06R contra o 4h. No 15m com o diário contra: −0,38R ± 0,15 (27 trades).
- **EMA 200 com a EMA 50 do mesmo lado:** foi o filtro mais estável. +0,20R | +0,15R, contra +0,07R | +0,05R sem ele.
- **Stop móvel em vez de alvo fixo:** melhor em quase todos os cortes. Alvo de 2R zera a vantagem na prova.
- **ADX acima de 25, comprar só na metade barata, varrida/spring:** não melhoraram de forma consistente. Ficaram como contexto.
- **Volume no gatilho:** +0,31R | +0,16R. Ajuda no 4h, não no 1h. Entra como ponto a favor, não como exigência.

## Limites, sem enfeite
- **Não é lucro comprovado.** Reamostrando por mês, a chance de a média ser zero ou negativa é de cerca de 5%, sem descontar que dezenas de variações foram testadas nos mesmos dados. O número real tende a ser menor.
- O período de "prova" foi olhado durante a escolha dos filtros; a prova de verdade é a IA 24h daqui para a frente.
- Sem os 5% melhores trades, a média vira −0,08R. Quem corta o ganho cedo perde a vantagem.
- BTC, ETH, BNB e SOL foram bem; DOGE, LINK e AVAX ficaram negativas.
- Conta simulada com 1% por trade e até 5 posições: +58% em 27 meses, média de 1,8% ao mês, 12 meses positivos em 27, 8 meses com 3% ou mais, pior mês −7,5%, maior queda 12%. **A meta de 3% a 5% todo mês não aparece nos testes.** Funding não foi descontado.
