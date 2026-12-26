@@module m06-estrategias
code: Módulo 06
title: Estratégias de Trading
subtitle: Estilos operacionais e 13 estratégias com regras, entrada, stop, alvo, quando não usar e possíveis falhas.
level: avancado
pass_pct: 70
exam_size: 14
completion: Concluir todas as aulas, os exercícios práticos e atingir 70% na avaliação.
objective: Escolher um estilo operacional compatível com o seu tempo e perfil.
objective: Escrever uma estratégia com regras objetivas de entrada, stop, alvo e invalidação.
objective: Reconhecer quando NÃO usar cada estratégia.
@description
Uma estratégia é um **conjunto de regras escritas**, que outra pessoa conseguiria seguir e chegar às mesmas operações. "Comprar quando parecer bom" não é estratégia. **Nenhuma estratégia abaixo é infalível** e nenhuma tem resultado garantido: os exemplos são **ilustrativos** e servem para você aprender a estruturar, testar (Módulo 08) e só então decidir se usa.
@videos
- Pesquisa direcionada: estratégia rompimento e reteste trading | YouTube (pesquisa) | https://www.youtube.com/results?search_query=estrat%C3%A9gia+rompimento+e+reteste+trading | Vídeos complementares. | |
- Pesquisa direcionada: estratégia pullback tendência médias móveis | YouTube (pesquisa) | https://www.youtube.com/results?search_query=estrat%C3%A9gia+pullback+tend%C3%AAncia+m%C3%A9dias+m%C3%B3veis | Vídeos complementares. | |

@@lesson m06-l01-scalping
title: Scalping
minutes: 7
objective: Conhecer o estilo de operações muito curtas e seus custos.
@body
| Item | Scalping |
|---|---|
| Duração | segundos a poucos minutos |
| Timeframes | 1m, 3m, 5m (contexto 15m/1h) |
| Vantagens | muitas oportunidades; exposição curta |
| Desvantagens | **taxas e slippage pesam muito**; exige execução rápida |
| Riscos | overtrading, decisões impulsivas, custo maior que o lucro |
| Dedicação | muito alta, tela o tempo todo |

## O ponto crítico: custo
Se o seu alvo médio é 0,3% e o custo ida e volta é 0,1%, um terço do lucro vai para taxas — **antes** dos stops. Scalp só faz sentido com custos baixos, alta liquidez e regras muito testadas.

> [!risco] Scalping é o estilo com maior chance de overtrading. Defina número máximo de operações e de perdas por dia.
@summary
- Operações de segundos a minutos, em 1m–5m.
- Custos podem consumir a maior parte do resultado.
- Exige dedicação total e limites diários rígidos.
@glossary
Scalping: estilo de operações muito curtas buscando pequenos movimentos.
@quiz
? Qual é o maior desafio do scalping?
- (x) Custos (taxas e slippage) proporcionalmente altos em relação ao alvo :: Alvos pequenos, custos fixos.
- ( ) Falta de oportunidades :: Há muitas.
- ( ) Precisar esperar semanas :: É o oposto.
= Em scalp, o custo é decisivo.
? [tf] Scalping exige pouca dedicação de tempo.
- ( ) Verdadeiro :: Exige tela e atenção constantes.
- (x) Falso :: É o estilo mais exigente em tempo e atenção.
= Avalie o seu tempo disponível.

@@lesson m06-l02-day-trade
title: Day Trade
minutes: 6
objective: Conhecer o estilo de operações abertas e fechadas no mesmo dia.
@body
| Item | Day Trade |
|---|---|
| Duração | minutos a horas, fechando no mesmo dia |
| Timeframes | 5m, 15m (contexto 1h/4h) |
| Vantagens | sem exposição de um dia para o outro; várias oportunidades por semana |
| Desvantagens | exige horários fixos; ruído ainda alto |
| Riscos | operar por tédio, notícias intradiárias |
| Dedicação | alta, em janelas de horário definidas |

## Janelas de horário em cripto
Mesmo 24/7, a liquidez muda: abertura da Europa e dos EUA costuma trazer mais volume. Muitos day traders escolhem **uma** janela e só operam nela.
@summary
- Operações no mesmo dia, em 5m–15m com contexto 1h/4h.
- Escolha uma janela de horário com liquidez.
@glossary
Day trade: operação aberta e encerrada no mesmo dia.
@quiz
? Qual timeframe de execução é típico do day trade?
- (x) 5m a 15m :: Com contexto em 1h/4h.
- ( ) Semanal :: É position.
- ( ) Mensal :: É investimento de longo prazo.
= Execução intradiária.
? [tf] Day traders costumam se beneficiar de escolher uma janela de horário fixa.
- (x) Verdadeiro :: Reduz operações por tédio e foca nos horários de liquidez.
- ( ) Falso :: Rotina é parte da disciplina.
= Menos horas, mais qualidade.

@@lesson m06-l03-swing
title: Swing Trade
minutes: 6
objective: Conhecer o estilo de operações de dias a semanas.
@body
| Item | Swing Trade |
|---|---|
| Duração | dias a semanas |
| Timeframes | 4h, diário (execução 1h/4h) |
| Vantagens | menos tempo de tela; movimentos maiores; custos relativamente menores |
| Desvantagens | exposição a notícias de fim de semana; stops mais largos |
| Riscos | funding acumulado em perpétuos; gaps de notícia |
| Dedicação | média: análise diária, alertas de preço |

## Por que é o mais indicado para quem trabalha
Você analisa uma vez por dia, coloca ordens com stop e alvo e usa **alertas**. Não precisa olhar a tela o tempo todo.
@summary
- Dias a semanas, em 4h/diário.
- Menos tela, movimentos maiores, stops mais largos.
- Atenção ao funding e às notícias.
@glossary
Swing trade: operação mantida por dias ou semanas para capturar uma "onda" do mercado.
@quiz
? Por que o swing trade costuma combinar com quem tem outro trabalho?
- (x) Porque exige análise menos frequente e pode ser gerido com ordens e alertas :: Menos tempo de tela.
- ( ) Porque não tem risco :: Tem risco.
- ( ) Porque não precisa de stop :: Sempre precisa.
= Estilo compatível com rotina.
? [tf] Em perpétuos, o funding pesa mais no swing do que no scalp.
- (x) Verdadeiro :: A posição fica aberta por mais períodos de cobrança.
- ( ) Falso :: Mais tempo aberto = mais cobranças.
= Inclua o funding no plano.

@@lesson m06-l04-position
title: Position Trade
minutes: 5
objective: Conhecer o estilo de longo prazo baseado em tendências maiores.
@body
| Item | Position Trade |
|---|---|
| Duração | semanas a meses |
| Timeframes | diário, semanal |
| Vantagens | pouquíssimo tempo de tela; captura grandes tendências |
| Desvantagens | poucas operações; exige paciência com correções grandes |
| Riscos | ciclos longos de baixa; alavancagem é perigosa no longo prazo |
| Dedicação | baixa |

## Mais perto do investimento
Position trade costuma ser feito **no Spot**, sem alavancagem, seguindo a tendência do semanal. Em derivativos, o funding acumulado e o risco de liquidação tornam o longo prazo caro e arriscado.
@summary
- Semanas a meses, no diário/semanal.
- Pouca tela, grandes tendências, poucas operações.
- Preferencialmente no Spot, sem alavancagem.
@glossary
Position trade: operação de longo prazo seguindo tendências maiores.
@quiz
? Por que o position trade costuma ser feito no Spot?
- (x) Porque evita funding acumulado e risco de liquidação no longo prazo :: Custo e risco menores.
- ( ) Porque Futures não tem gráfico semanal :: Tem.
- ( ) Porque o Spot tem mais alavancagem :: Spot simples não tem alavancagem.
= Longo prazo + alavancagem = combinação cara.
? Qual estilo exige menos tempo de tela?
- (x) Position trade :: Decisões raras, no semanal/diário.
- ( ) Scalping :: É o que mais exige.
- ( ) Day trade :: Exige janelas diárias.
= Menor frequência, menor dedicação.

@@lesson m06-l05-sr
title: Estratégia: Suporte e resistência
minutes: 9
objective: Operar reações em zonas de suporte e resistência com regras objetivas.
lab: sr, estrategia
@body
| | |
|---|---|
| **1. Conceito** | Comprar a reação em suporte relevante (ou vender em resistência), esperando que a zona seja defendida. |
| **2. Regras** | Zona com ≥ 2 toques no timeframe de contexto; contexto não contrário; R:R ≥ 2 até a próxima zona. |
| **3. Entrada** | Após candle de rejeição **fechado** na zona (martelo, engolfo, pavio longo). |
| **4. Stop** | Abaixo da zona + 0,5 ATR (compra). |
| **5. Take profit** | Próxima resistência (ou 2R, o que vier primeiro). |
| **6. Risco** | 0,5–1% do capital por operação. |
| **7. Exemplo** | Ilustrativo: suporte 98–100; martelo fecha em 100,6; stop 97,4; alvo 106,8 (resistência). R:R ≈ 1,9 → **não entra** pela regra (exige 2). |
| **8. Não utilizar** | Suporte já testado muitas vezes em sequência; tendência forte contra; notícia relevante. |
| **9. Falhas** | Zona rompida sem reação; rejeição falsa em tendência forte. |
| **10. Exercício** | Faça o desafio do Trading Lab "Marque o suporte e planeje a compra". |

::chart sr-zones

> [!dica] Repare no exemplo: a regra disse **não**. Uma estratégia também serve para filtrar operações ruins.
@summary
- Zona testada + rejeição fechada + R:R ≥ 2.
- Stop abaixo da zona com folga; alvo na próxima zona.
- Não usar contra tendência forte ou em zona desgastada.
@glossary
Rejeição: candle que mostra recusa do preço em uma zona.
@exercises
? Reescreva as regras desta estratégia com as suas palavras, em até 5 linhas.
> Exemplo: "Compro em suporte com 2+ toques no 4h, após candle de rejeição fechado no 1h, stop abaixo da zona + 0,5 ATR, alvo na próxima resistência, só se R:R ≥ 2, risco 1%."
@quiz
? Por que o exemplo da aula não resultou em entrada?
- (x) Porque o R:R até a resistência ficou abaixo do mínimo de 2 :: A regra filtrou a operação.
- ( ) Porque não havia stop :: Havia.
- ( ) Porque o suporte não existia :: Existia.
= Regras também dizem quando não entrar.
? [tf] Na estratégia de S/R, é recomendado entrar antes do candle de rejeição fechar.
- ( ) Verdadeiro :: A regra pede candle fechado.
- (x) Falso :: Espere o fechamento.
= Sinal só existe depois do fechamento.

@@lesson m06-l06-rompimento-reteste
title: Estratégia: Rompimento e reteste
minutes: 9
objective: Operar o reteste de um nível rompido com confirmação.
lab: estrategia
@body
| | |
|---|---|
| **1. Conceito** | Após o rompimento de uma zona relevante, entrar no retorno à zona, que muda de papel. |
| **2. Regras** | Rompimento com fechamento e volume ≥ 1,5× a média; a favor do contexto; reteste em até ~10 candles. |
| **3. Entrada** | Rejeição na zona retestada (candle fechado) ou limitada no topo da zona com stop definido. |
| **4. Stop** | Do outro lado da zona (abaixo, em compras) + folga. |
| **5. Take profit** | Altura do range anterior projetada, ou próxima zona; parcial em 1,5R. |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: resistência 104–105 rompida com fechamento 106,4 e volume 2×; reteste em 105,2; stop 103,6; alvo 110. R:R ≈ 3. |
| **8. Não utilizar** | Rompimento sem volume; contra a tendência maior; reteste que fecha de volta dentro do range. |
| **9. Falhas** | Falso rompimento; ausência de reteste (oportunidade perdida). |
| **10. Exercício** | Desafio do Trading Lab "Rompimento ou armadilha?". |

::chart breakout-retest
@summary
- Rompe com volume → volta à zona → rejeição → entrada.
- Stop do outro lado da zona; alvo projetado.
- Não usar sem volume ou contra a tendência maior.
@glossary
Projeção do range: alvo igual à altura do range somada ao ponto de rompimento.
@quiz
? Qual condição invalida o reteste de uma resistência rompida?
- (x) Um fechamento de volta dentro do antigo range :: O rompimento falhou.
- ( ) Um pavio tocando a zona :: É o reteste esperado.
- ( ) Volume alto no rompimento :: Isso confirma.
= Voltou para dentro, saiu.
? [tf] Rompimento sem volume é ideal para esta estratégia.
- ( ) Verdadeiro :: A regra exige volume.
- (x) Falso :: Volume baixo aumenta a chance de falso rompimento.
= Volume é filtro.

@@lesson m06-l07-pullback
title: Estratégia: Pullback
minutes: 8
objective: Comprar correções dentro de uma tendência de alta (ou vender repiques na baixa).
lab: tendencia, estrategia
@body
| | |
|---|---|
| **1. Conceito** | Entrar a favor da tendência quando o preço corrige para uma região de valor. |
| **2. Regras** | Tendência definida (HH/HL e EMA 50 inclinada); correção até EMA 21/50 ou zona 50–61,8% Fibonacci; sem quebra do último HL. |
| **3. Entrada** | Candle de retomada (fecha acima da máxima do candle anterior) na região. |
| **4. Stop** | Abaixo do último HL. |
| **5. Take profit** | Novo teste do último topo (1º alvo) e extensão 127,2% (2º). |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: alta de 100 a 112; correção a 106,5 (≈ 50%), sobre a EMA 21; candle de retomada fecha 107,3; stop 105,4 (HL); alvo 112. R:R ≈ 2,5. |
| **8. Não utilizar** | Tendência já com sinais de esgotamento (divergência, CHoCH); correção que perde o HL. |
| **9. Falhas** | Correção vira reversão. |
| **10. Exercício** | Desafio "Pullback na tendência" no Trading Lab. |

::chart ema-trend
@summary
- Tendência + correção para região de valor + candle de retomada.
- Stop abaixo do HL; alvo no topo anterior e extensão.
- Não usar com esgotamento ou HL perdido.
@glossary
Candle de retomada: candle que volta a andar a favor da tendência após a correção.
@quiz
? Onde fica o stop de um pullback de compra?
- (x) Abaixo do último HL :: Perder o HL invalida a tendência.
- ( ) Acima do topo :: É alvo.
- ( ) Sem stop :: Sempre com stop.
= HL = invalidação.
? [tf] Pullback é uma estratégia contra a tendência.
- ( ) Verdadeiro :: É a favor da tendência, entrando na correção.
- (x) Falso :: Compra a correção dentro da alta.
= A favor da tendência, no desconto.

@@lesson m06-l08-tendencia
title: Estratégia: Seguimento de tendência
minutes: 7
objective: Seguir tendências com regras simples e trailing stop.
lab: tendencia
@body
| | |
|---|---|
| **1. Conceito** | Ficar posicionado enquanto a tendência durar, aceitando várias pequenas perdas por algumas grandes vitórias. |
| **2. Regras** | Preço acima da EMA 200 e EMA 50 > EMA 200 (alta); entrada em BOS a favor. |
| **3. Entrada** | Fechamento acima do último topo (BOS) ou na primeira correção após o BOS. |
| **4. Stop** | Inicial abaixo do HL; depois **trailing** abaixo de cada novo HL ou da EMA 21. |
| **5. Take profit** | Sem alvo fixo: sai pelo trailing. |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: 10 operações; 6 stops de −1R, 3 ganhos de +1,5R e 1 de +6R → total +4,5R. A taxa de acerto é 40% e ainda assim positiva. |
| **8. Não utilizar** | Mercado lateral (médias entrelaçadas). |
| **9. Falhas** | Muitos stops seguidos em lateralização; devolução de lucro no trailing. |
| **10. Exercício** | Simule no Trading Lab uma operação com trailing por HL. |
@summary
- Fica posicionado com trailing; poucas grandes vitórias pagam muitas pequenas perdas.
- Funciona mal em lateralização.
@glossary
Seguimento de tendência (trend following): estratégia que busca permanecer na tendência até sua quebra.
@quiz
? [calc] 10 trades: 6 de −1R, 3 de +1,5R e 1 de +6R. Qual o resultado total?
- (x) +4,5R :: −6 + 4,5 + 6.
- ( ) −1,5R :: Esqueceu o trade de +6R.
- ( ) +10,5R :: Esqueceu as perdas.
= Taxa de acerto baixa pode ter resultado positivo.
? [tf] Seguimento de tendência funciona bem em mercados laterais.
- ( ) Verdadeiro :: Gera stops seguidos em lateralização.
- (x) Falso :: Ele precisa de tendência.
= Filtre o regime de mercado.

@@lesson m06-l09-cruzamento-medias
title: Estratégia: Cruzamento de médias
minutes: 7
objective: Usar cruzamentos de EMAs como gatilho com filtro de tendência.
lab: indicadores
@body
| | |
|---|---|
| **1. Conceito** | EMA curta cruzando a longa indica mudança de momento. |
| **2. Regras** | Cruzamento EMA 9 × 21 **a favor** da EMA 200 (só compras acima da 200). |
| **3. Entrada** | Fechamento do candle após o cruzamento. |
| **4. Stop** | Abaixo do último fundo de swing. |
| **5. Take profit** | 2R, ou saída no cruzamento contrário. |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: EMA 9 cruza a 21 em 101; preço acima da 200; stop 99; alvo 105. |
| **8. Não utilizar** | Médias entrelaçadas, ATR muito baixo. |
| **9. Falhas** | Cruzamentos repetidos em lateralização (*whipsaw*); entrada atrasada. |
| **10. Exercício** | Conte, num gráfico do Lab, quantos cruzamentos aconteceram em lateralização. |

::chart ema-cross
@summary
- Cruzamento 9×21 filtrado pela EMA 200.
- Stop no swing; alvo 2R ou cruzamento contrário.
- Whipsaw em lateralização é a principal falha.
@glossary
Whipsaw: sequência de sinais falsos em mercado lateral.
@quiz
? Qual é a principal falha do cruzamento de médias?
- (x) Sinais falsos repetidos em lateralização :: As médias cruzam várias vezes.
- ( ) Nunca dar sinais :: Dá muitos.
- ( ) Ser antecipado demais :: É atrasado.
= Filtro de tendência reduz o whipsaw.
? [tf] Filtrar os cruzamentos pela EMA 200 reduz operações contra a tendência maior.
- (x) Verdadeiro :: Só compra acima e só vende abaixo.
- ( ) Falso :: É justamente a função do filtro.
= Filtro de contexto.

@@lesson m06-l10-rsi
title: Estratégia: RSI
minutes: 7
objective: Usar o RSI como filtro de pullback e alerta de divergência.
lab: indicadores
@body
| | |
|---|---|
| **1. Conceito** | Em tendência de alta, o RSI voltando à faixa 40–50 marca correção saudável. |
| **2. Regras** | Tendência de alta (preço > EMA 200); RSI 14 toca 40–50 e volta a subir. |
| **3. Entrada** | Fechamento com RSI cruzando 50 para cima. |
| **4. Stop** | Abaixo do fundo da correção. |
| **5. Take profit** | Topo anterior; parcial em 1,5R. |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: RSI cai a 43 na correção, cruza 50 com fechamento em 108; stop 106; alvo 112. |
| **8. Não utilizar** | "Comprar porque o RSI está abaixo de 30" em tendência de baixa. |
| **9. Falhas** | Divergências que não se confirmam; RSI preso em extremos em tendência forte. |
| **10. Exercício** | Identifique uma divergência no desafio de indicadores do Lab. |

::chart rsi-divergence
@summary
- RSI 40–50 como pullback em tendência de alta.
- Gatilho no cruzamento de 50; stop no fundo da correção.
- Não compre sobrevenda contra a tendência.
@glossary
Faixa de pullback do RSI: região 40–50 em tendências de alta.
@quiz
? Qual uso do RSI é mais coerente em tendência de alta?
- (x) Procurar correções com RSI voltando a 40–50 :: Correção saudável.
- ( ) Vender sempre que passar de 70 :: Em alta, ele fica alto por muito tempo.
- ( ) Ignorar a tendência :: Contexto vem primeiro.
= Indicador a serviço da tendência.
? [tf] RSI abaixo de 30 em tendência de baixa é sinal de compra confiável.
- ( ) Verdadeiro :: Pode continuar caindo.
- (x) Falso :: Sobrevenda não reverte tendência.
= Não lute contra a tendência.

@@lesson m06-l11-vwap
title: Estratégia: VWAP
minutes: 7
objective: Operar retornos à VWAP no intradiário.
lab: indicadores
@body
| | |
|---|---|
| **1. Conceito** | Em dia de tendência, o retorno à VWAP costuma ser região de reação. |
| **2. Regras** | Preço abriu e se manteve acima da VWAP por ≥ 2 horas; estrutura intradiária de alta. |
| **3. Entrada** | Rejeição na VWAP no 5m (pavio inferior, fechamento acima). |
| **4. Stop** | Abaixo do fundo da rejeição ou da banda −1σ. |
| **5. Take profit** | Máxima do dia; banda +1σ/+2σ. |
| **6. Risco** | 0,5%. |
| **7. Exemplo** | Ilustrativo: VWAP 101,2; rejeição em 101,3 com fechamento 101,6; stop 100,8; alvo 103 (máxima do dia). |
| **8. Não utilizar** | Dia lateral (preço cruzando a VWAP toda hora); antes de notícia macro. |
| **9. Falhas** | Perda da VWAP com fechamento e aceitação abaixo. |
| **10. Exercício** | No simulador, planeje uma operação de VWAP e calcule o R:R. |

::chart vwap
@summary
- Dia de tendência + retorno à VWAP + rejeição.
- Alvos na máxima do dia ou nas bandas.
- Não usar em dia lateral.
@glossary
Bandas da VWAP: desvios padrão ao redor da VWAP.
@quiz
? Quando a estratégia de VWAP NÃO deve ser usada?
- (x) Em dia lateral, com o preço cruzando a VWAP o tempo todo :: Sem viés claro.
- ( ) Em dia de tendência :: É quando ela funciona melhor.
- ( ) No intradiário :: É uma estratégia intradiária.
= Precisa de viés intradiário.
? [tf] A VWAP é recalculada a partir da âncora (normalmente o início do dia).
- (x) Verdadeiro :: Por isso é intradiária.
- ( ) Falso :: Ela depende da âncora.
= Âncora define a VWAP.

@@lesson m06-l12-fvg
title: Estratégia: FVG
minutes: 7
objective: Operar o retorno a um FVG criado por deslocamento a favor da estrutura.
lab: smc
@body
| | |
|---|---|
| **1. Conceito** | O preço tende a voltar ao desequilíbrio deixado por um deslocamento. |
| **2. Regras** | FVG criado no movimento que fez BOS; em discount (compras); não mitigado. |
| **3. Entrada** | Limitada no início do FVG ou após rejeição dentro dele. |
| **4. Stop** | Abaixo do FVG / do fundo que originou o deslocamento. |
| **5. Take profit** | Liquidez acima (BSL); parcial em 1,5R. |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: FVG 103,2–104,0 após BOS; entrada 104,0; stop 102,6; alvo 108,5. |
| **8. Não utilizar** | FVG contra a estrutura; FVG em premium para compras; timeframes muito curtos sem contexto. |
| **9. Falhas** | FVG atravessado sem reação. |
| **10. Exercício** | Desafio "Encontre o FVG" no Trading Lab. |

::chart fvg
@summary
- FVG do BOS, em discount, não mitigado.
- Stop abaixo do FVG ou da origem; alvo na liquidez.
@glossary
Deslocamento: movimento forte que cria o FVG.
@quiz
? Qual FVG é preferível para compras?
- (x) Criado pelo movimento que fez BOS de alta, em discount e não mitigado :: Critérios de qualidade.
- ( ) Qualquer FVG no 1m :: Muitos não significam nada.
- ( ) FVG em premium :: Pior região para comprar.
= Qualidade antes de quantidade.
? [tf] Se o preço atravessa o FVG e fecha além dele, a zona perde validade.
- (x) Verdadeiro :: Não houve reação.
- ( ) Falso :: Zona atravessada é zona falhada.
= Saia pelo stop.

@@lesson m06-l13-order-block
title: Estratégia: Order Block
minutes: 7
objective: Operar o primeiro retorno a um Order Block válido.
lab: smc
@body
| | |
|---|---|
| **1. Conceito** | O primeiro retorno à zona de origem de um deslocamento tende a reagir. |
| **2. Regras** | OB que gerou BOS/CHoCH; não mitigado; em discount (compras) / premium (vendas). |
| **3. Entrada** | Limitada no topo do OB (compras) ou após CHoCH interno dentro dele. |
| **4. Stop** | Além do OB + folga. |
| **5. Take profit** | Próxima liquidez; parcial em 2R. |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: Bullish OB 98–99,4; entrada 99,4; stop 97,6; alvo 105 (EQH). R:R ≈ 3,1. |
| **8. Não utilizar** | OB já mitigado; contra a estrutura externa. |
| **9. Falhas** | OB rompido (pode virar breaker do outro lado). |
| **10. Exercício** | Desafio "Marque o Order Block" no Lab. |

::chart order-block
@summary
- Primeiro retorno ao OB válido e não mitigado.
- Stop além do OB; alvo na liquidez.
@glossary
Primeiro retorno: primeira vez que o preço volta a uma zona.
@quiz
? Por que a estratégia prefere o primeiro retorno ao OB?
- (x) Porque cada retorno consome as ordens da zona :: Reação tende a enfraquecer.
- ( ) Porque o segundo retorno é proibido :: Não é proibido, só menos favorável.
- ( ) Porque a taxa é menor :: Taxa não muda.
= Zona "fresca" reage melhor.
? [tf] OB rompido com força pode virar breaker do outro lado.
- (x) Verdadeiro :: Troca de papel.
- ( ) Falso :: É a definição de breaker.
= Falha também é informação.

@@lesson m06-l14-sweep
title: Estratégia: Liquidity Sweep
minutes: 8
objective: Operar a reversão após uma varredura de liquidez com confirmação.
lab: smc
@body
| | |
|---|---|
| **1. Conceito** | Após varrer a liquidez de um lado, o preço tende a buscar a do outro. |
| **2. Regras** | Nível claro (EQL, mínima do dia anterior); pavio além; **fechamento de volta**; MSS interno. |
| **3. Entrada** | No retorno ao FVG/OB criado pelo deslocamento após o MSS. |
| **4. Stop** | Além do pavio da varredura. |
| **5. Take profit** | Liquidez oposta (BSL); parcial no equilíbrio do range. |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: EQL em 96; pavio a 95,2 e fechamento 96,5; MSS em 97,8; entrada 97,2; stop 94,9; alvo 102 (EQH). |
| **8. Não utilizar** | Tendência forte na direção da varredura; sem fechamento de volta. |
| **9. Falhas** | "Varredura" que era rompimento real. |
| **10. Exercício** | Desafio "Varredura de liquidez" no Lab. |

::chart liquidity-sweep
@summary
- Varredura + fechamento de volta + MSS + retorno à zona.
- Stop além do pavio; alvo na liquidez oposta.
@glossary
Liquidez oposta: pool de liquidez do outro lado do range.
@quiz
? Qual condição é obrigatória para esta estratégia?
- (x) Fechamento de volta para dentro após o pavio :: Diferencia varredura de rompimento.
- ( ) RSI acima de 70 :: Não faz parte da regra.
- ( ) Nenhuma :: Há condições.
= Sem fechamento de volta, não é varredura.
? [tf] Em tendência forte de baixa, toda passagem abaixo de fundos é varredura.
- ( ) Verdadeiro :: Em tendência forte, costuma ser continuação.
- (x) Falso :: Respeite o contexto.
= Contexto filtra.

@@lesson m06-l15-bos-choch
title: Estratégia: BOS e CHoCH
minutes: 8
objective: Usar a estrutura como gatilho de continuação e de reversão.
lab: estrutura
@body
| | |
|---|---|
| **1. Conceito** | Continuação: entrar no pullback após BOS. Reversão: entrar após CHoCH confirmado por BOS na nova direção. |
| **2. Regras** | Swings definidos por regra fixa (ex.: 3 candles de cada lado); rompimento por fechamento. |
| **3. Entrada** | Continuação: no 50% da perna do BOS. Reversão: no pullback após o primeiro BOS da nova direção. |
| **4. Stop** | Abaixo do HL (alta) / acima do LH (baixa). |
| **5. Take profit** | Próximo swing oposto; liquidez. |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: BOS em 110; perna de 104 a 111; entrada 107,5 (50%); stop 103,6; alvo 114. |
| **8. Não utilizar** | Mercado sem swings claros; timeframe curto demais. |
| **9. Falhas** | CHoCH seguido de lateralização; BOS falso. |
| **10. Exercício** | Desafio "BOS ou CHoCH?" no Lab. |

::chart structure-choch
@summary
- Continuação no pullback do BOS; reversão após CHoCH + BOS.
- Swings por regra fixa; rompimento por fechamento.
@glossary
Regra de swing: critério fixo para definir topos e fundos (ex.: 3 candles de cada lado).
@quiz
? Para operar reversão com estrutura, a regra pede:
- (x) CHoCH seguido de BOS na nova direção e entrada no pullback :: Duas confirmações.
- ( ) Entrar no primeiro candle contrário :: Sem confirmação.
- ( ) Entrar sem stop :: Sempre com stop.
= Reversão pede confirmação dupla.
? [tf] Definir swings por uma regra fixa torna a estratégia mais testável.
- (x) Verdadeiro :: Remove a subjetividade.
- ( ) Falso :: Regra fixa permite backtest.
= Objetividade = testabilidade.

@@lesson m06-l16-confluencia
title: Estratégia: Confluência de indicadores
minutes: 7
objective: Combinar indicadores independentes sem cair no excesso.
lab: indicadores
@body
| | |
|---|---|
| **1. Conceito** | Exigir que contexto, local e momento concordem. |
| **2. Regras** | Contexto: preço > EMA 200. Local: suporte ou OB. Momento: RSI cruza 50 ou MACD cruza sinal. Volume acima da média no gatilho. |
| **3. Entrada** | No fechamento do candle que completa as quatro condições. |
| **4. Stop** | Abaixo da zona. |
| **5. Take profit** | 2R e próxima resistência. |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: preço > EMA 200; toque no suporte 100; RSI cruza 50; volume 1,6×; entrada 101; stop 99,4; alvo 104,2. |
| **8. Não utilizar** | Quando você começa a adicionar indicadores até "dar sinal". |
| **9. Falhas** | Excesso de filtros → poucas operações e otimização para o passado. |
| **10. Exercício** | Escreva sua lista de no máximo 4 condições independentes. |
@summary
- Contexto + local + momento + volume, independentes.
- No máximo 3–4 condições; mais que isso vira otimização.
@glossary
Overfitting (sobreajuste): regras tão ajustadas ao passado que falham no futuro.
@quiz
? Qual é o risco de usar indicadores demais?
- (x) Sobreajuste ao passado e poucas operações :: Regras perfeitas no passado falham no futuro.
- ( ) Ganhar sempre :: Não existe.
- ( ) Nenhum :: Há risco real de overfitting.
= Menos e melhores filtros.
? [tf] RSI e MACD são completamente independentes entre si.
- ( ) Verdadeiro :: Ambos derivam do preço e medem momento.
- (x) Falso :: São correlacionados; não conte como duas confluências fortes.
= Busque fontes diferentes.

@@lesson m06-l17-multi-timeframe
title: Estratégias multi-timeframe
minutes: 8
objective: Alinhar direção, zona e gatilho em timeframes diferentes.
lab: estrategia
@body
| | |
|---|---|
| **1. Conceito** | O timeframe maior dá a direção; o intermediário, a zona; o menor, o gatilho. |
| **2. Regras** | Ex.: 4h em alta (HH/HL); 1h com OB/suporte em discount; 15m com CHoCH de alta dentro da zona. |
| **3. Entrada** | No pullback do 15m após o CHoCH. |
| **4. Stop** | Abaixo do fundo do 15m que gerou o CHoCH (stop curto). |
| **5. Take profit** | Topo do 1h / liquidez do 4h. R:R costuma ser alto pelo stop curto. |
| **6. Risco** | 0,5–1%. |
| **7. Exemplo** | Ilustrativo: 4h em alta; zona 1h 98–99; CHoCH no 15m a 99,6; entrada 99,3; stop 98,4; alvo 104 → R:R ≈ 5. |
| **8. Não utilizar** | Timeframes em conflito (4h em baixa e 15m em alta) — espere. |
| **9. Falhas** | Gatilho do 15m falha várias vezes dentro da zona (vários stops curtos). |
| **10. Exercício** | Desafio multi-timeframe (avançado) do Lab. |
@summary
- Maior = direção, médio = zona, menor = gatilho.
- Stop curto, R:R alto, mais stops pequenos.
- Conflito entre timeframes = aguardar.
@glossary
Multi-timeframe: análise que combina timeframes diferentes.
@quiz
? Qual é o papel do timeframe menor na estratégia multi-timeframe?
- (x) Dar o gatilho de entrada dentro da zona do timeframe intermediário :: Refina a entrada.
- ( ) Definir a tendência principal :: Isso é o timeframe maior.
- ( ) Nenhum :: Ele dá o gatilho.
= Direção no maior, gatilho no menor.
? [tf] Se o 4h está em baixa e o 15m em alta, a estratégia recomenda comprar.
- ( ) Verdadeiro :: Há conflito; a regra é aguardar.
- (x) Falso :: Espere o alinhamento.
= Conflito = sem operação.

@@exam
? O que diferencia uma estratégia de um palpite?
- (x) Regras escritas e objetivas que outra pessoa conseguiria seguir :: Reprodutível e testável.
- ( ) Usar muitos indicadores :: Não define estratégia.
- ( ) Ter acertado a última operação :: Um resultado não valida nada.
= Estratégia = regras.
? Qual estilo exige mais tempo de tela?
- (x) Scalping :: Operações de segundos a minutos.
- ( ) Swing :: Análise diária.
- ( ) Position :: Decisões raras.
= Frequência alta = dedicação alta.
? [calc] Alvo médio de 0,4% e custo ida e volta de 0,1%. Que parte do lucro bruto vai para custos?
- (x) 25% :: 0,1 ÷ 0,4.
- ( ) 10% :: É o custo absoluto, não a proporção.
- ( ) 4% :: Conta errada.
= Custos pesam muito em alvos pequenos.
? Na estratégia de pullback, o que invalida a operação?
- (x) Perder o último HL com fechamento :: A tendência quebrou.
- ( ) Uma correção até a EMA 21 :: Isso é a entrada.
- ( ) Volume normal :: Não invalida.
= HL = invalidação.
? Em rompimento e reteste, qual filtro reduz falsos rompimentos?
- (x) Volume acima da média no rompimento e alinhamento com a tendência maior :: Confirmações.
- ( ) Entrar antes do fechamento :: Aumenta o risco.
- ( ) Ignorar o contexto :: Piora o resultado.
= Volume + contexto.
? [calc] Seguimento de tendência com 30% de acerto, ganho médio de 3R e perda de 1R. Expectativa por trade:
- (x) +0,2R :: 0,3×3 − 0,7×1.
- ( ) −0,2R :: Conta errada.
- ( ) +0,9R :: Esqueceu as perdas.
= Expectativa = acerto × ganho − erro × perda.
? Quando a estratégia de VWAP não deve ser usada?
- (x) Em dia lateral, com o preço cruzando a VWAP o tempo todo :: Sem viés.
- ( ) Em dia de tendência :: É o melhor cenário.
- ( ) No 5 minutos :: É intradiária.
= Precisa de viés claro.
? [tf] Uma estratégia de confluência melhora sempre que adicionamos mais um indicador.
- ( ) Verdadeiro :: Excesso causa sobreajuste.
- (x) Falso :: Mais filtros podem piorar fora da amostra.
= Simplicidade testada.
? Na estratégia de liquidity sweep, onde fica o stop?
- (x) Além do pavio da varredura :: É a invalidação.
- ( ) No equilíbrio do range :: É alvo parcial.
- ( ) Na liquidez oposta :: É alvo.
= Pavio = invalidação.
? O que fazer quando os timeframes estão em conflito na estratégia multi-timeframe?
- (x) Aguardar o alinhamento :: Conflito reduz a probabilidade.
- ( ) Seguir o timeframe menor :: Contraria o contexto.
- ( ) Dobrar a posição :: Aumenta o risco.
= Sem alinhamento, sem trade.
? [tf] Taxa de acerto abaixo de 50% sempre significa estratégia perdedora.
- ( ) Verdadeiro :: Depende da relação ganho/perda.
- (x) Falso :: Com ganhos maiores que as perdas, pode ser positiva.
= Olhe a expectativa, não só o acerto.
? Qual é a principal falha do cruzamento de médias?
- (x) Whipsaw em lateralização :: Sinais falsos repetidos.
- ( ) Entrar cedo demais :: É atrasado.
- ( ) Não ter regras :: Tem regras claras.
= Filtre o regime.
? Por que estratégias SMC precisam de regras objetivas?
- (x) Para evitar viés retrospectivo e permitir backtest :: Sem regra, tudo parece óbvio depois.
- ( ) Porque são proibidas sem regras :: Não há proibição.
- ( ) Porque garantem lucro com regras :: Nada garante.
= Regras tornam o método testável.
? [tf] Uma estratégia também serve para dizer quando NÃO operar.
- (x) Verdadeiro :: Filtrar operações ruins é parte do valor.
- ( ) Falso :: Filtros são parte da estratégia.
= Não operar é uma posição.
