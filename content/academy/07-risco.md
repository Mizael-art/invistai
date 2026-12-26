@@module m07-risco
code: Módulo 07
title: Gerenciamento de Risco e Psicologia
subtitle: Sobreviver primeiro: risco por operação, tamanho de posição, drawdown, limites e disciplina.
level: intermediario
pass_pct: 70
exam_size: 15
completion: Concluir todas as aulas, usar a calculadora de risco nos exercícios e atingir 70% na avaliação.
objective: Calcular risco em dinheiro, distância do stop e tamanho de posição.
objective: Entender R:R, expectativa, drawdown e a matemática da recuperação.
objective: Definir limites diários e semanais e montar um plano operacional.
objective: Reconhecer FOMO, revenge trading e overtrading.
@description
Ninguém controla o mercado. Você controla **quanto arrisca, quando opera e quando para**. Este módulo é a base de tudo — inclusive do acompanhamento das Calls VIP. A calculadora de risco usada aqui é **didática**: considera as premissas que você informar (incluindo taxas), mas não substitui a conferência na corretora.
@videos
- Curso de Gestão de Risco (COMPLETO) | YouTube | https://www.youtube.com/watch?v=aFsIkjB-_pA | Aula longa sobre gerenciamento de risco no day trade. | | 2026-11-29
- GERENCIAMENTO DE RISCO - Mario Pisani - Projeto Os 10% | YouTube | https://www.youtube.com/watch?v=7ADXBm2Hk94 | Aula completa sobre gerenciamento de risco. | | 2026-11-29
- Gestão de Risco na Prática: O Que Pode Quebrar um Trader | YouTube | https://www.youtube.com/watch?v=q2l8hlso_ss | Exemplos práticos de erros de gestão. | | 2026-11-29

@@lesson m07-l01-o-que-e
title: O que é gerenciamento de risco?
minutes: 6
objective: Entender por que a gestão de risco vem antes da estratégia.
@body
## Sobreviver para continuar jogando
Gerenciamento de risco é o conjunto de regras que **limita quanto você pode perder** em uma operação, em um dia, em uma semana e no total. Ele não aumenta a taxa de acerto; ele garante que os erros — que vão acontecer — **não tirem você do jogo**.

## As quatro camadas
1. **Por operação**: risco fixo pequeno (ex.: 0,5–1% do capital).
2. **Por dia/semana**: limites de perda que encerram o período.
3. **Exposição**: quantas posições ao mesmo tempo, e se estão correlacionadas.
4. **Capital total**: quanto do seu patrimônio está em trading.

> [!dica] Uma estratégia mediana com ótima gestão sobrevive. Uma estratégia ótima com gestão ruim quebra na primeira sequência de perdas.
@summary
- Gestão de risco limita perdas por operação, período, exposição e capital.
- Não aumenta acerto; garante sobrevivência.
@glossary
Gerenciamento de risco: regras para limitar perdas.
Capital de trading: parte do patrimônio destinada às operações.
@quiz
? Qual é o objetivo principal do gerenciamento de risco?
- (x) Garantir que as perdas inevitáveis não tirem você do mercado :: Sobrevivência.
- ( ) Aumentar a taxa de acerto :: Não é o objetivo.
- ( ) Eliminar todas as perdas :: Impossível.
= Perdas fazem parte; o tamanho delas é que você controla.
? [tf] Com uma boa estratégia, a gestão de risco é opcional.
- ( ) Verdadeiro :: Sequências de perda acontecem em qualquer estratégia.
- (x) Falso :: Gestão é obrigatória.
= Sem gestão, a variância quebra a conta.

@@lesson m07-l02-risco-operacao
title: Risco por operação
minutes: 7
objective: Definir um percentual fixo de risco e entender o efeito de sequências de perda.
lab: risco
@body
## O percentual fixo
Risco por operação é **quanto do capital você perde se o stop for atingido**. Referências comuns: **0,5% a 1%** para iniciantes; raramente acima de 2%.

## Sequências de perda acontecem
Mesmo com 50% de acerto, a chance de 6 ou mais perdas seguidas ao longo de algumas centenas de operações é alta. Veja o efeito:

| Risco por operação | Capital após 10 perdas seguidas |
|---|---|
| 0,5% | ~95,1% |
| 1% | ~90,4% |
| 2% | ~81,7% |
| 5% | ~59,9% |
| 10% | ~34,9% |

Com 1%, você continua operando com calma. Com 10%, a conta virou um terço e o emocional desmoronou.

> [!exemplo] Ilustrativo: capital de 2.000 USDT e risco de 1% → cada stop custa no máximo 20 USDT (incluindo taxas).
@summary
- Risco fixo de 0,5–1% por operação.
- Sequências de perdas são normais; risco alto as transforma em ruína.
@glossary
Risco por operação: perda máxima em uma operação, em % do capital.
Sequência de perdas: perdas consecutivas.
@quiz
? [calc] Capital de 5.000 USDT, risco de 1%. Qual a perda máxima por operação?
- (x) 50 USDT :: 1% de 5.000.
- ( ) 500 USDT :: Isso é 10%.
- ( ) 5 USDT :: Isso é 0,1%.
= Risco em dinheiro = capital × %.
? [tf] Com 50% de acerto, é impossível ter 6 perdas seguidas.
- ( ) Verdadeiro :: Sequências longas acontecem com frequência.
- (x) Falso :: São esperadas ao longo de muitas operações.
= Prepare o risco para a sequência ruim.

@@lesson m07-l03-rr
title: Relação risco/retorno
minutes: 7
objective: Calcular R:R e relacioná-lo com a taxa de acerto necessária.
lab: risco
@body
## Quanto você ganha para cada 1 que arrisca
R:R = (distância até o alvo) ÷ (distância até o stop).

::chart rr-long

## Taxa de acerto mínima para empatar (sem custos)
| R:R | Acerto mínimo |
|---|---|
| 1:1 | 50% |
| 1:1,5 | 40% |
| 1:2 | 33,3% |
| 1:3 | 25% |

Fórmula: acerto mínimo = 1 ÷ (1 + R:R).

## Cuidado
R:R alto **no papel** não significa nada se o alvo está longe demais e quase nunca é atingido. O que importa é a **expectativa** (aula 19): acerto real × ganho médio real − erro × perda média real.
@summary
- R:R = alvo ÷ stop (distâncias).
- Acerto mínimo = 1 ÷ (1 + R:R).
- R:R irrealista engana; meça a expectativa real.
@glossary
R:R: relação entre o retorno potencial e o risco.
Break-even de acerto: taxa de acerto em que o resultado é zero.
@quiz
? [calc] Entrada 100, stop 98, alvo 106. Qual é o R:R?
- (x) 1:3 :: Alvo 6, stop 2.
- ( ) 1:2 :: Conta errada.
- ( ) 3:1 :: A ordem convencional é risco:retorno = 1:3.
= 6 ÷ 2 = 3.
? Com R:R de 1:2, qual taxa de acerto empata (sem custos)?
- (x) ~33% :: 1 ÷ (1 + 2).
- ( ) 50% :: Isso é para 1:1.
- ( ) 20% :: Seria para 1:4.
= Quanto maior o R:R, menor o acerto necessário.

@@lesson m07-l04-position-sizing
title: Position sizing
minutes: 6
objective: Entender o tamanho de posição como a principal ferramenta de controle de risco.
lab: risco
@body
## O tamanho é a alavanca do risco
**Position sizing** é escolher a **quantidade** de cada operação para que, se o stop for atingido, a perda seja exatamente o risco planejado.

## Por que isso muda tudo
Dois traders com o mesmo stop e o mesmo alvo podem ter resultados totalmente diferentes só pelo tamanho. O tamanho **se adapta** a cada operação:
- Stop longe → quantidade menor.
- Stop perto → quantidade maior.
O risco em dinheiro fica **constante**.

> [!atencao] "Vou usar 100 USDT de margem em todas as operações" **não** é position sizing: com stops diferentes, cada operação arrisca um valor diferente.
@summary
- Position sizing ajusta a quantidade para manter o risco constante.
- Stop longe = posição menor; stop perto = posição maior.
- Margem fixa não é gestão de risco.
@glossary
Position sizing: dimensionamento da posição pelo risco.
@quiz
? Se o stop fica mais distante, o que acontece com a quantidade (mesmo risco)?
- (x) Diminui :: Para manter o mesmo risco em dinheiro.
- ( ) Aumenta :: O risco cresceria.
- ( ) Não muda :: O risco mudaria.
= Quantidade = risco ÷ distância.
? [tf] Usar sempre a mesma margem é uma forma de position sizing.
- ( ) Verdadeiro :: O risco varia conforme o stop.
- (x) Falso :: Position sizing parte do risco, não da margem.
= Risco constante, quantidade variável.

@@lesson m07-l05-calcular-posicao
title: Como calcular tamanho de posição
minutes: 10
objective: Calcular a quantidade com a fórmula e com a calculadora da Academy.
lab: risco
@body
## A fórmula
1. **Risco em dinheiro** = capital × risco%
2. **Distância do stop** = |entrada − stop|
3. **Quantidade** = risco em dinheiro ÷ distância do stop
4. **Nocional** = quantidade × entrada
5. **Margem** = nocional ÷ alavancagem

## Incluindo taxas (aproximação)
Custo estimado = nocional × (taxa de entrada + taxa de saída). Para o risco total caber no limite: quantidade = risco ÷ (distância do stop + entrada × taxas).

> [!exemplo] Ilustrativo: capital 1.000 USDT; risco 1% = 10 USDT; entrada 50.000; stop 49.250 (distância 750). Quantidade = 10 ÷ 750 = 0,01333 BTC. Nocional ≈ 666,7 USDT. Com 5×, margem ≈ 133 USDT. Com taxas de 0,055% por lado, o custo é ~0,73 USDT, e a quantidade ajustada fica ~0,01242 BTC.

::tool risk-calc

## Leia o resultado assim
- A **margem** é o dinheiro preso; o **risco** é o que você perde no stop.
- Se a calculadora avisa que a **liquidação vem antes do stop**, reduza a alavancagem.
@summary
- Risco $ = capital × %; quantidade = risco ÷ distância do stop.
- Nocional = quantidade × entrada; margem = nocional ÷ alavancagem.
- Inclua taxas na conta.
@glossary
Distância do stop: diferença entre entrada e stop.
@exercises
? Use a calculadora: capital 2.000, risco 0,5%, entrada 3.000, stop 2.940, alavancagem 3×. Qual a quantidade e a margem?
> Risco 10; distância 60; quantidade ≈ 0,1667; nocional ≈ 500; margem ≈ 166,7 (antes das taxas).
@quiz
? [calc] Capital 2.000, risco 1%, entrada 100, stop 95. Quantidade:
- (x) 4 unidades :: 20 ÷ 5.
- ( ) 20 unidades :: Ignorou a distância do stop.
- ( ) 0,25 unidade :: Conta invertida.
= Quantidade = risco ÷ distância.
? [calc] Quantidade 4 a 100 com alavancagem 4×. Margem:
- (x) 100 :: Nocional 400 ÷ 4.
- ( ) 400 :: É o nocional.
- ( ) 25 :: Conta errada.
= Margem = nocional ÷ alavancagem.

@@lesson m07-l06-calcular-stop
title: Como calcular stop loss
minutes: 7
objective: Calcular o stop técnico com estrutura e ATR.
lab: risco
@body
## Três passos
1. **Ponto técnico**: onde a ideia falha (abaixo do HL, do suporte, do OB, do pavio da varredura).
2. **Folga**: some (ou subtraia) uma margem de volatilidade, ex.: 0,5 × ATR.
3. **Confira o R:R**: com esse stop, o alvo ainda paga ≥ 1,5–2R? Se não, **não entre** — não aproxime o stop para "fazer caber".

> [!exemplo] Ilustrativo: LONG com HL em 96,0; ATR(14) = 1,0 → stop 95,5. Entrada 98, alvo 104: R:R = 6 ÷ 2,5 = 2,4. Operação válida.

## Stop percentual fixo?
Usar sempre "stop de 2%" ignora a estrutura e a volatilidade. Pode ser útil como **teto** (não arriscar operações com stop maior que X%), não como regra de posicionamento.
@summary
- Stop = ponto técnico + folga de volatilidade.
- Se o R:R não fecha, não entre; não aproxime o stop.
- Stop percentual fixo serve no máximo como teto.
@glossary
Folga de stop: margem extra além do nível técnico.
@quiz
? [calc] SHORT com LH em 205,0 e ATR 2,0, folga de 0,5 ATR. Stop:
- (x) 206,0 :: 205 + 0,5×2.
- ( ) 204,0 :: Ficaria abaixo do LH, dentro da zona.
- ( ) 207,0 :: Folga de 1 ATR.
= SHORT: stop acima do ponto técnico.
? O R:R não chegou a 2 com o stop técnico. O que fazer?
- (x) Não entrar :: A operação não atende à regra.
- ( ) Aproximar o stop até dar 2 :: O stop perde a lógica.
- ( ) Aumentar a alavancagem :: Não muda o R:R.
= O gráfico define o stop.

@@lesson m07-l07-calcular-alavancagem
title: Como calcular alavancagem
minutes: 7
objective: Escolher a alavancagem a partir do tamanho da posição, e não o contrário.
lab: risco
@body
## A alavancagem é consequência
Depois de calcular a **quantidade** (pelo risco) você escolhe a alavancagem para:
1. A **margem** caber com folga no saldo.
2. A **liquidação** ficar bem além do stop.

## Regra prática
Alavancagem máxima ≈ 1 ÷ (distância percentual do stop × 2). Com stop a 2%, a alavancagem deveria ficar abaixo de ~25×, e o ideal é bem menos — você não precisa usar o máximo.

> [!exemplo] Ilustrativo: nocional de 600 USDT, stop a 1,5% da entrada. Com 5×, margem = 120 USDT e liquidação a ~20% de distância (muito depois do stop). Com 50×, margem = 12 USDT e liquidação a ~2%: perigosamente perto do stop, e qualquer pavio pode liquidar antes.

## O que não muda
O prejuízo no stop **é o mesmo** em 5× ou 50× para a mesma quantidade. Só muda a margem presa e a distância da liquidação.
@summary
- Primeiro quantidade (pelo risco), depois alavancagem (pela margem e liquidação).
- Liquidação sempre bem depois do stop.
- Prejuízo no stop não depende da alavancagem.
@glossary
Alavancagem efetiva: nocional ÷ capital total da conta.
@quiz
? Qual é a ordem correta?
- (x) Quantidade pelo risco → alavancagem para margem e liquidação :: Alavancagem é consequência.
- ( ) Alavancagem máxima → quantidade máxima :: Inverte a lógica.
- ( ) Alavancagem pela "confiança" no trade :: Emoção não é critério.
= Risco define tudo.
? [tf] Para a mesma quantidade, 50× aumenta o prejuízo no stop em relação a 5×.
- ( ) Verdadeiro :: O prejuízo depende da quantidade e da distância.
- (x) Falso :: Muda a margem e a liquidação, não o prejuízo no stop.
= Alavancagem alta = liquidação perto.

@@lesson m07-l08-drawdown
title: Drawdown
minutes: 7
objective: Medir o drawdown e entender a matemática da recuperação.
@body
## A queda a partir do pico
**Drawdown** é a queda do capital desde o último pico. Se a conta foi de 1.000 para 850, o drawdown é de 15%.

## A matemática cruel da recuperação
| Perda | Ganho necessário para voltar |
|---|---|
| 10% | 11,1% |
| 20% | 25% |
| 30% | 42,9% |
| 50% | 100% |
| 75% | 300% |
| 90% | 900% |

::fig drawdown-curve

## O que fazer com isso
- Defina um **drawdown máximo** (ex.: 10%) que, se atingido, faz você **parar e revisar** o método.
- Em drawdown, **reduza** o risco por operação; não aumente "para recuperar".
@summary
- Drawdown = queda desde o pico.
- Perdas grandes exigem ganhos desproporcionais para recuperar.
- Defina drawdown máximo e reduza o risco quando estiver nele.
@glossary
Drawdown: queda do capital a partir do pico anterior.
Drawdown máximo: maior queda registrada (ou limite aceito).
@quiz
? [calc] Após perder 50% da conta, quanto é preciso ganhar para voltar ao valor inicial?
- (x) 100% :: De 500 para 1.000.
- ( ) 50% :: De 500 para 750 apenas.
- ( ) 25% :: Muito menos que o necessário.
= Perdas e ganhos não são simétricos.
? [tf] Em drawdown, o ideal é aumentar o risco para recuperar mais rápido.
- ( ) Verdadeiro :: Aumenta a chance de ruína.
- (x) Falso :: Reduza o risco e revise o método.
= Proteja o que restou.

@@lesson m07-l09-gestao-capital
title: Gestão de capital
minutes: 6
objective: Separar capital de trading, reserva e investimentos.
@body
## Onde está o seu dinheiro
1. **Reserva de emergência** (fora de trading).
2. **Investimentos de longo prazo** (fora de trading).
3. **Capital de trading**: uma parte que, se perdida, **não muda sua vida**.

## Regras de capital
- Não deposite mais quando perder ("reposição" vira buraco sem fundo).
- Defina uma regra de **retirada de lucros** (ex.: sacar 50% do lucro mensal, se houver).
- Não deixe todo o capital em uma única corretora.
- Registre depósitos e saques: o desempenho é medido **sobre o capital aportado**.
@summary
- Reserva e investimentos ficam fora do trading.
- Capital de trading = dinheiro que pode ser perdido.
- Não reponha perdas; tenha regra de retirada.
@glossary
Aporte: dinheiro adicionado à conta.
Retirada de lucros: saque periódico do resultado positivo.
@quiz
? Qual dinheiro deve ser usado em trading?
- (x) Somente um valor que, se perdido, não afete sua vida :: Reduz pressão emocional.
- ( ) A reserva de emergência :: Ela é para imprevistos.
- ( ) Dinheiro emprestado :: Aumenta muito o risco.
= Separação de capitais.
? [tf] Depositar mais sempre que perder é boa gestão de capital.
- ( ) Verdadeiro :: Transforma perdas em buraco sem fundo.
- (x) Falso :: Defina um capital e respeite-o.
= Reposição sem plano é revenge com dinheiro novo.

@@lesson m07-l10-limite-diario
title: Limite de perdas diárias
minutes: 6
objective: Definir e respeitar um limite de perda diária.
@body
## O botão de parar
O **limite diário** é a perda máxima aceita em um dia. Atingiu? **O dia acabou**, independente de "oportunidades".

## Exemplos de regra
- Perda máxima de **2R** ou **2% do capital** por dia.
- **3 stops seguidos** encerram o dia.
- Ganho grande no dia também pode encerrar (proteção contra euforia).

## Por que funciona
Depois de perdas, o cérebro busca recuperação imediata. O limite tira a decisão do momento emocional e coloca no plano.

> [!dica] Deixe o limite escrito e visível. No diário, marque os dias em que você o respeitou: disciplina também se mede.
@summary
- Limite diário = perda máxima por dia; atingiu, parou.
- Exemplos: 2R, 2% ou 3 stops seguidos.
- Protege contra decisões emocionais.
@glossary
Limite de perda diária: perda máxima permitida em um dia.
@quiz
? Você atingiu o limite diário e aparece "uma ótima oportunidade". O que fazer?
- (x) Não operar; o dia acabou :: O limite existe para esse momento.
- ( ) Operar com metade do tamanho :: Ainda quebra a regra.
- ( ) Operar com o dobro para recuperar :: Revenge trading.
= Regra é regra.
? [tf] O limite diário serve para tirar decisões do momento emocional.
- (x) Verdadeiro :: A decisão foi tomada antes, com calma.
- ( ) Falso :: É exatamente sua função.
= Plano decide; emoção não.

@@lesson m07-l11-diversificacao
title: Diversificação
minutes: 5
objective: Entender correlação e por que várias altcoins não são diversificação.
@body
## Diversificar é reduzir correlação
Ter 5 posições LONG em altcoins é, na prática, **uma** grande posição: quando o BTC cai, a maioria cai junto.

## Como pensar
- **Correlação**: ativos que se movem juntos somam risco.
- Limite a **exposição total** na mesma direção (ex.: soma dos riscos ≤ 3%).
- Diversificação real envolve classes diferentes (renda fixa, ações, cripto) — no nível do patrimônio, não do trade.
@summary
- Altcoins são muito correlacionadas com o BTC.
- Várias posições iguais = uma posição grande.
- Limite o risco somado na mesma direção.
@glossary
Correlação: grau em que dois ativos se movem juntos.
@quiz
? 5 LONGs em altcoins diferentes representam:
- (x) Risco concentrado, porque elas costumam se mover com o BTC :: Alta correlação.
- ( ) Diversificação perfeita :: Correlação alta.
- ( ) Risco zero :: Risco somado.
= Correlação soma risco.
? [tf] Limitar a soma dos riscos de posições na mesma direção ajuda a controlar a exposição.
- (x) Verdadeiro :: Evita uma grande perda conjunta.
- ( ) Falso :: É boa prática.
= Exposição total importa.

@@lesson m07-l12-risco-liquidacao
title: Risco de liquidação
minutes: 5
objective: Garantir que a liquidação nunca seja o seu stop.
lab: risco
@body
## Regra única
**O stop vem antes. Sempre.** Se a liquidação está antes do stop, a operação está mal dimensionada.

## Checklist
1. Margem isolada.
2. Alavancagem escolhida **depois** da quantidade.
3. Conferir o preço de liquidação estimado no resumo da ordem.
4. Distância até a liquidação pelo menos **2× a distância até o stop**.
5. Não adicionar margem em posição perdedora para "afastar" a liquidação.

::fig liquidation
@summary
- Stop antes da liquidação, sempre.
- Liquidação a pelo menos 2× a distância do stop.
- Não alimentar posição perdedora com margem.
@glossary
Distância de liquidação: distância entre a entrada e o preço de liquidação.
@quiz
? Stop a 1,5% e liquidação a 2% da entrada. A operação está:
- (x) Mal dimensionada: a liquidação está perto demais do stop :: Reduza a alavancagem.
- ( ) Perfeita :: Margem de segurança insuficiente.
- ( ) Sem risco :: Pavios podem liquidar antes.
= Liquidação a ≥ 2× a distância do stop.
? [tf] Adicionar margem para afastar a liquidação é uma boa forma de evitar o stop.
- ( ) Verdadeiro :: Aumenta o valor em risco.
- (x) Falso :: O stop planejado deve encerrar a operação.
= Respeite o stop.

@@lesson m07-l13-controle-emocional
title: Controle emocional
minutes: 6
objective: Reconhecer estados emocionais que prejudicam decisões.
@body
## As emoções que mais custam
| Emoção | Comportamento | Antídoto |
|---|---|---|
| Medo | não entrar em setup válido; sair cedo | plano e risco pequeno |
| Ganância | aumentar posição, mover alvo | regras de alvo escritas |
| Raiva | revenge trading | limite diário, pausa |
| Euforia | excesso de confiança após ganhos | manter o mesmo risco |
| Tédio | operar sem setup | janela de horário fixa |

## Técnicas práticas
- **Pausa obrigatória** de 15–30 minutos após um stop.
- **Checklist em voz alta** antes de cada ordem.
- **Risco pequeno**: se o stop dói, o risco está grande demais.
@summary
- Medo, ganância, raiva, euforia e tédio distorcem decisões.
- Pausas, checklist e risco pequeno ajudam.
@glossary
Viés emocional: tendência de decidir com base em emoção, não em regras.
@quiz
? Qual é um sinal de que o risco está grande demais?
- (x) Cada stop causa forte desconforto emocional :: Risco adequado não tira o sono.
- ( ) Você segue o plano tranquilamente :: Isso é bom sinal.
- ( ) Você registra tudo no diário :: É bom hábito.
= Ajuste o tamanho até o stop ser aceitável.
? [tf] Uma pausa depois de um stop ajuda a evitar revenge trading.
- (x) Verdadeiro :: Quebra o impulso emocional.
- ( ) Falso :: É técnica recomendada.
= Respire antes da próxima.

@@lesson m07-l14-fomo
title: FOMO
minutes: 5
objective: Reconhecer e evitar o medo de ficar de fora.
@body
## Fear of Missing Out
**FOMO** é entrar porque o preço está subindo rápido e você tem medo de "perder o movimento". Normalmente acontece **perto do topo**, com stop distante e R:R ruim.

## Sinais de FOMO
- Você não tinha esse ativo no plano.
- Entrou a mercado, sem stop definido antes.
- Escolheu o tamanho pela empolgação.

## Antídotos
1. "Se não estava no plano, não existe."
2. Use alertas de preço em zonas planejadas — e espere.
3. Lembre: **sempre haverá outra oportunidade**. Perder um movimento custa zero; entrar mal custa dinheiro.
@summary
- FOMO = entrar por medo de perder o movimento.
- Costuma acontecer perto do topo, com R:R ruim.
- Só opere o que estava no plano.
@glossary
FOMO: medo de ficar de fora (Fear of Missing Out).
@quiz
? Qual atitude é típica de FOMO?
- (x) Entrar a mercado num candle grande, sem plano nem stop :: Decisão por medo de perder.
- ( ) Esperar o preço voltar à zona planejada :: Isso é disciplina.
- ( ) Não operar fora do plano :: Isso evita FOMO.
= Fora do plano = fora do mercado.
? [tf] Perder um movimento que não estava no plano é um prejuízo financeiro.
- ( ) Verdadeiro :: Não custa nada.
- (x) Falso :: Entrar mal é que custa.
= Oportunidade perdida ≠ dinheiro perdido.

@@lesson m07-l15-revenge
title: Revenge Trading
minutes: 5
objective: Reconhecer o trade de vingança e interromper o ciclo.
@body
## Querer o dinheiro de volta agora
**Revenge trading** é operar logo após uma perda para "recuperar", muitas vezes com **tamanho maior** e **sem setup**. É uma das principais causas de contas zeradas.

## O ciclo
Perda → raiva → entrada impulsiva maior → nova perda → mais raiva → …

## Como interromper
1. **Limite diário** com parada obrigatória.
2. **Pausa** depois de cada stop.
3. **Tamanho fixo**: depois de perda, nunca aumente.
4. Escreva no diário o que sentiu antes de operar de novo.
@summary
- Revenge = operar para recuperar, com tamanho maior e sem setup.
- Limite diário, pausa, tamanho fixo e diário interrompem o ciclo.
@glossary
Revenge trading: operar impulsivamente para recuperar uma perda.
@quiz
? Qual é a característica do revenge trading?
- (x) Aumentar o tamanho após uma perda, sem setup :: Busca de recuperação imediata.
- ( ) Seguir o plano após uma perda :: Isso é disciplina.
- ( ) Parar no limite diário :: Isso evita revenge.
= Nunca aumente o tamanho para recuperar.
? [tf] Após uma perda, aumentar o tamanho é uma forma de recuperar mais rápido com segurança.
- ( ) Verdadeiro :: Aumenta o risco quando você está mais vulnerável.
- (x) Falso :: Mantenha o tamanho ou reduza.
= Recuperação vem do processo, não da próxima operação.

@@lesson m07-l16-overtrading
title: Overtrading
minutes: 5
objective: Reconhecer o excesso de operações e seus custos.
@body
## Operar demais
**Overtrading** é fazer mais operações do que o plano prevê: por tédio, ansiedade, para recuperar ou por excesso de confiança.

## Custos
- **Taxas** somadas corroem o resultado.
- Operações de **baixa qualidade** diluem a vantagem da estratégia.
- **Cansaço** piora as decisões.

## Regras simples
- Máximo de operações por dia (ex.: 3).
- Só operar setups do checklist.
- Revisar, no fim da semana, quantas operações estavam **fora do plano**.
@summary
- Overtrading = operar além do plano.
- Taxas, baixa qualidade e cansaço.
- Limite de operações e revisão semanal.
@glossary
Overtrading: excesso de operações.
@quiz
? Qual é uma consequência direta do overtrading?
- (x) Mais taxas e operações de baixa qualidade :: Diluem o resultado.
- ( ) Mais disciplina :: É o oposto.
- ( ) Menos custo :: Mais operações = mais custo.
= Qualidade > quantidade.
? [tf] Limitar o número de operações por dia ajuda a evitar overtrading.
- (x) Verdadeiro :: Força a seletividade.
- ( ) Falso :: É uma regra eficaz.
= Seletividade é vantagem.

@@lesson m07-l17-disciplina
title: Disciplina
minutes: 5
objective: Transformar regras em hábitos mensuráveis.
@body
## Disciplina é repetição do plano
Disciplina não é força de vontade infinita: é **reduzir decisões no calor do momento**. Quanto mais o plano decide por você, menos disciplina você precisa.

## Como medir
No diário, para cada operação: **seguiu o plano? (sim/não)**. Ao fim do mês, a taxa de "sim" é o seu **índice de disciplina**. Muitas vezes, melhorar esse número melhora o resultado mais do que mudar de estratégia.

## Hábitos
- Rotina pré-mercado (contexto, níveis, alertas).
- Checklist antes da ordem.
- Revisão pós-mercado.
@summary
- Disciplina = deixar o plano decidir.
- Meça a taxa de operações dentro do plano.
- Rotina pré, checklist e revisão pós-mercado.
@glossary
Índice de disciplina: percentual de operações que seguiram o plano.
@quiz
? Como medir disciplina?
- (x) Registrando se cada operação seguiu o plano e calculando o percentual :: Disciplina vira número.
- ( ) Pelo lucro do mês :: Lucro tem sorte envolvida.
- ( ) Pela quantidade de operações :: Mais operações não é mais disciplina.
= Processo medido.
? [tf] Disciplina depende apenas de força de vontade.
- ( ) Verdadeiro :: Depende de regras que reduzem decisões emocionais.
- (x) Falso :: Rotina e regras escritas fazem a maior parte.
= Sistema > força de vontade.

@@lesson m07-l18-diario
title: Diário de operações
minutes: 7
objective: Registrar operações de forma útil para análise.
@body
## O que registrar
| Campo | Exemplo |
|---|---|
| Data/hora | 2026-11-29 14:05 |
| Ativo / lado | BTCUSDT LONG |
| Estratégia | Pullback EMA 21 |
| Entrada / stop / alvo | 60.200 / 59.600 / 61.800 |
| Risco (% e $) | 1% / 20 USDT |
| Resultado (R e $) | +2,1R / +42 USDT |
| Seguiu o plano? | sim |
| Emoção antes/depois | calmo / satisfeito |
| Print do gráfico | link |
| Lição | esperar o fechamento ajudou |

## Por que em R
Medir em **R** (múltiplos do risco) permite comparar operações de tamanhos diferentes e calcular a **expectativa**.

> [!dica] O desktop TRADEON Radar tem um diário automático para os sinais acompanhados. Aqui na Academy, os desafios do Trading Lab também ficam registrados no seu histórico.
@summary
- Registre setup, níveis, risco, resultado em R, plano seguido, emoção e lição.
- Medir em R permite comparar e calcular expectativa.
@glossary
Diário de trading: registro estruturado de cada operação.
@quiz
? Por que registrar o resultado em R?
- (x) Para comparar operações de tamanhos diferentes e calcular a expectativa :: Normaliza pelo risco.
- ( ) Porque a corretora exige :: Não exige.
- ( ) Porque esconde as perdas :: Não esconde.
= R normaliza o resultado.
? [tf] Registrar a emoção antes da operação ajuda a identificar padrões de comportamento.
- (x) Verdadeiro :: Mostra quando você opera mal.
- ( ) Falso :: É um dos campos mais úteis.
= Dados de comportamento importam.

@@lesson m07-l19-avaliar-resultados
title: Como avaliar resultados
minutes: 8
objective: Calcular taxa de acerto, payoff, expectativa e fator de lucro.
@body
## As métricas que importam
| Métrica | Fórmula | O que diz |
|---|---|---|
| Taxa de acerto | ganhos ÷ total | frequência de acerto |
| Payoff | ganho médio ÷ perda média | tamanho do acerto vs erro |
| Expectativa (em R) | acerto × ganho médio − erro × perda média | resultado médio por operação |
| Fator de lucro | soma dos ganhos ÷ soma das perdas | > 1 é positivo |
| Drawdown máximo | maior queda desde o pico | dor máxima |

> [!exemplo] Ilustrativo: 40 operações, 18 ganhos com média +1,9R, 22 perdas com média −1R. Expectativa = 0,45×1,9 − 0,55×1 = +0,305R por operação. Fator de lucro = 34,2 ÷ 22 ≈ 1,55.

## Cuidados
- **Amostra pequena engana**: 20 operações dizem pouco. Busque centenas (backtest + forward).
- **Inclua custos** (taxas, slippage, funding).
- Não avalie por um mês isolado.
@summary
- Acerto, payoff, expectativa, fator de lucro e drawdown.
- Amostras pequenas enganam; inclua custos.
@glossary
Payoff: ganho médio dividido pela perda média.
Expectativa: resultado médio esperado por operação.
Fator de lucro: soma dos ganhos dividida pela soma das perdas.
@quiz
? [calc] Acerto de 50%, ganho médio +1,5R e perda média −1R. Expectativa:
- (x) +0,25R :: 0,5×1,5 − 0,5×1.
- ( ) +0,5R :: Esqueceu as perdas.
- ( ) −0,25R :: Sinal invertido.
= Expectativa positiva com payoff maior que 1.
? [tf] 15 operações positivas são suficientes para validar uma estratégia.
- ( ) Verdadeiro :: Amostra pequena demais.
- (x) Falso :: Precisa de muito mais operações e de custos incluídos.
= Estatística pede amostra.

@@lesson m07-l20-plano-operacional
title: Como construir um plano operacional
minutes: 9
objective: Escrever o seu primeiro plano operacional completo.
@body
## Modelo de plano (preencha o seu)
1. **Capital de trading**: ___ (dinheiro que posso perder).
2. **Mercados e ativos**: ___ (ex.: BTCUSDT, ETHUSDT).
3. **Estilo e horário**: ___ (ex.: swing; análise às 21h).
4. **Estratégia(s)**: ___ (regras de entrada, stop, alvo — escritas).
5. **Risco por operação**: ___% (ex.: 0,5%).
6. **Limites**: perda diária ___, semanal ___, drawdown máximo ___.
7. **Máximo de operações por dia**: ___.
8. **Quando não operar**: ___ (notícias, cansaço, fora do horário).
9. **Gestão da posição**: ___ (parciais, breakeven, trailing).
10. **Rotina**: pré-mercado, checklist, revisão diária e semanal.
11. **Critério de revisão**: o que me faz parar e revisar o método.

## Teste antes de usar
Use o plano no **Trading Lab** e no simulador por pelo menos algumas semanas. No Módulo 09, o **Desafio Final** pede um plano completo como este.
@summary
- Plano = capital, ativos, horário, estratégia, risco, limites, quando não operar, gestão, rotina e revisão.
- Teste em simulação antes de usar.
@glossary
Plano operacional: documento com as regras completas de como você opera.
@quiz
? Qual item NÃO pode faltar num plano operacional?
- (x) Risco por operação e limites de perda :: Sem isso não há controle.
- ( ) Previsão de lucro mensal garantido :: Não existe garantia.
- ( ) Lista de influenciadores para seguir :: Não é item de plano.
= Risco e limites são obrigatórios.
? [tf] O plano deve dizer também quando NÃO operar.
- (x) Verdadeiro :: Filtros evitam operações ruins.
- ( ) Falso :: É parte essencial.
= Não operar também é decisão.

@@exam
? [calc] Capital 3.000 USDT, risco 1%, entrada 200, stop 194. Quantidade:
- (x) 5 unidades :: 30 ÷ 6.
- ( ) 15 unidades :: Ignorou a distância.
- ( ) 0,5 unidade :: Conta errada.
= Risco ÷ distância.
? [calc] Com a posição anterior (5 unidades a 200) e alavancagem 5×, a margem é:
- (x) 200 USDT :: Nocional 1.000 ÷ 5.
- ( ) 1.000 USDT :: É o nocional.
- ( ) 30 USDT :: É o risco.
= Margem ≠ risco.
? [calc] R:R de 1:2,5. Acerto mínimo para empatar (sem custos):
- (x) ~28,6% :: 1 ÷ 3,5.
- ( ) 40% :: Seria para 1:1,5.
- ( ) 50% :: Seria para 1:1.
= 1 ÷ (1 + R:R).
? [calc] A conta caiu 25%. Quanto precisa subir para voltar?
- (x) ~33,3% :: 750 → 1.000.
- ( ) 25% :: Insuficiente.
- ( ) 50% :: Excessivo.
= Recuperação é assimétrica.
? Você bateu o limite diário. Qual atitude é correta?
- (x) Encerrar o dia :: O limite existe para isso.
- ( ) Uma última operação maior :: Revenge.
- ( ) Mudar o limite :: Quebra o plano.
= Regra decidida com calma.
? Qual comportamento é típico de FOMO?
- (x) Entrar a mercado no meio de uma alta forte, sem plano :: Medo de perder.
- ( ) Esperar a zona planejada :: Disciplina.
- ( ) Registrar no diário :: Hábito saudável.
= Fora do plano.
? O que é revenge trading?
- (x) Operar para recuperar uma perda, geralmente maior e sem setup :: Ciclo perigoso.
- ( ) Seguir o plano após uma perda :: Isso é correto.
- ( ) Fazer backtest :: Não tem relação.
= Pausa e limite.
? [tf] Com a mesma quantidade e o mesmo stop, a alavancagem não muda o prejuízo no stop.
- (x) Verdadeiro :: Muda a margem e a distância da liquidação.
- ( ) Falso :: O prejuízo depende de quantidade × distância.
= Alavancagem ≠ risco.
? [calc] 30 trades: 12 ganhos de +2R e 18 perdas de −1R. Expectativa por trade:
- (x) +0,2R :: (24 − 18) ÷ 30.
- ( ) −0,2R :: Sinal errado.
- ( ) +0,8R :: Esqueceu as perdas.
= Expectativa positiva com 40% de acerto.
? Por que várias posições LONG em altcoins não são diversificação?
- (x) Porque são muito correlacionadas com o BTC :: Caem juntas.
- ( ) Porque são proibidas :: Não são.
- ( ) Porque têm taxas diferentes :: Não é o ponto.
= Correlação soma risco.
? Qual é a sequência correta para montar a operação?
- (x) Stop técnico → risco $ → quantidade → alavancagem :: Do gráfico para a conta.
- ( ) Alavancagem → quantidade → stop :: Inverte a lógica.
- ( ) Quantidade → stop onde couber :: Stop sem lógica.
= O gráfico manda no stop.
? [tf] Um mês positivo comprova que a estratégia funciona.
- ( ) Verdadeiro :: Amostra pequena.
- (x) Falso :: Precisa de amostra grande e custos incluídos.
= Estatística, não sensação.
? O que fazer quando entra em drawdown relevante?
- (x) Reduzir o risco e revisar o método :: Protege o capital.
- ( ) Dobrar o risco :: Aumenta a chance de ruína.
- ( ) Parar de registrar :: Perde os dados para revisão.
= Proteja e revise.
? Qual destes é um bom antídoto para overtrading?
- (x) Limite de operações por dia e checklist obrigatório :: Seletividade.
- ( ) Operar em todos os timeframes :: Aumenta operações.
- ( ) Desligar o stop :: Não tem relação, e é perigoso.
= Menos e melhores operações.
? Qual dinheiro pode ir para o capital de trading?
- (x) O que pode ser perdido sem afetar sua vida :: Reduz pressão.
- ( ) A reserva de emergência :: Não.
- ( ) Empréstimo :: Não.
= Separe os capitais.
