@@module m04-analise-tecnica
code: Módulo 04
title: Análise Técnica
subtitle: Tendência, suportes, resistências, rompimentos, volume, estrutura e os indicadores mais usados.
level: intermediario
pass_pct: 70
exam_size: 15
completion: Concluir todas as aulas, fazer os desafios do Trading Lab de tendência e suporte/resistência e atingir 70% na avaliação.
objective: Identificar tendência, consolidação, suportes, resistências e linhas de tendência.
objective: Diferenciar rompimento verdadeiro, falso rompimento e reteste.
objective: Configurar e interpretar RSI, MACD, médias móveis, VWAP, Bollinger, volume, ATR e Fibonacci.
objective: Conhecer as limitações de cada ferramenta.
@description
A análise técnica estuda o comportamento do preço para montar cenários com risco definido. Ela **não prevê o futuro**: organiza probabilidades e mostra onde a sua ideia está errada. Todos os gráficos deste módulo são **gráficos demonstrativos gerados para fins didáticos**, não cotações reais.
@videos
- Análise Técnica: como ler gráficos e identificar tendências | YouTube | https://www.youtube.com/watch?v=QMyaoSSdOfg | Introdução a candles, tendências, suportes e resistências. | | 2026-11-29
- Suportes e resistências na prática: aula completa com Lucas Costa | YouTube | https://www.youtube.com/watch?v=YMLNG9qRUvk | Aula completa sobre suportes e resistências. | | 2026-11-29
- Como entender e interpretar suportes e resistências? (Eduardo Melo) | YouTube | https://www.youtube.com/watch?v=U7tGTortGeA | Interpretação de suportes e resistências. | | 2026-11-29
- Pesquisa direcionada: indicadores RSI MACD médias móveis aula | YouTube (pesquisa) | https://www.youtube.com/results?search_query=indicadores+RSI+MACD+m%C3%A9dias+m%C3%B3veis+aula | Vídeos complementares. | |

@@lesson m04-l01-intro
title: Introdução à análise técnica
minutes: 7
objective: Entender as premissas, os usos e os limites da análise técnica.
@body
## As três premissas clássicas
1. **O preço desconta tudo**: notícias e expectativas aparecem no preço.
2. **Preços se movem em tendências**, que tendem a continuar até sinais de esgotamento.
3. **Comportamentos se repetem**, porque as pessoas reagem de formas parecidas a situações parecidas.

## Para que ela serve de verdade
- Encontrar **regiões** onde comprar ou vender faz sentido.
- Definir **onde a ideia está errada** (stop).
- Medir **risco/retorno** antes de entrar.

## Para que ela não serve
- Prever com certeza o próximo movimento.
- Substituir gestão de risco.
- Funcionar igual em todo ativo, horário e timeframe.

## Técnica x fundamentalista
| | Técnica | Fundamentalista |
|---|---|---|
| Olha para | preço, volume, estrutura | balanços, economia, projeto |
| Horizonte típico | curto e médio prazo | médio e longo prazo |
| Pergunta | "onde e quando?" | "o quê e por quê?" |

> [!atencao] Resultados de qualquer método técnico variam com o tempo. Uma regra que funcionou em um período pode parar de funcionar. Por isso existem backtest, forward test e diário (Módulo 08).
@summary
- Premissas: preço desconta tudo, tendências, repetição de comportamento.
- Serve para regiões, stop e risco/retorno; não para certezas.
- Complementa (não substitui) a gestão de risco.
@glossary
Análise técnica: estudo do preço e do volume para montar cenários.
Análise fundamentalista: estudo do valor do ativo pelos fundamentos.
@quiz
? Qual é o uso mais correto da análise técnica?
- (x) Definir regiões de entrada, o stop e a relação risco/retorno :: Ela organiza o plano.
- ( ) Prever com certeza o próximo candle :: Ninguém prevê com certeza.
- ( ) Substituir o stop :: Nada substitui o stop.
= Técnica organiza probabilidades e risco.
? [tf] Uma estratégia técnica que funcionou no passado continuará funcionando sempre.
- ( ) Verdadeiro :: Mercados mudam de regime.
- (x) Falso :: Resultado passado não garante resultado futuro.
= Valide e acompanhe continuamente.

@@lesson m04-l02-timeframes
title: Timeframes
minutes: 7
objective: Escolher timeframes de análise e de execução coerentes com o estilo operacional.
@body
## O mesmo mercado em lentes diferentes
Cada timeframe mostra um "tamanho" de movimento. O diário mostra a tendência principal; o 15m mostra as ondas dentro dela.

## Combinações comuns
| Estilo | Contexto (tendência) | Execução (entrada) |
|---|---|---|
| Scalp | 15m / 1h | 1m / 5m |
| Day trade | 1h / 4h | 5m / 15m |
| Swing | diário / 4h | 1h / 4h |
| Position | semanal / mensal | diário |

## Regras práticas
- Use um **timeframe maior** para a direção e um **menor** para a entrada.
- Quanto menor o timeframe, mais **ruído**, mais operações e mais impacto das **taxas**.
- Níveis de timeframes maiores são mais **fortes** que os de timeframes menores.
@summary
- Timeframe maior = contexto; menor = execução.
- Timeframes curtos têm mais ruído e mais custo.
- Níveis do diário pesam mais que os do 5m.
@glossary
Timeframe de contexto: tempo gráfico usado para definir a tendência.
Timeframe de execução: tempo gráfico usado para refinar a entrada.
@quiz
? Para um swing trade, um timeframe típico de contexto é:
- (x) Diário ou 4h :: Mostra a tendência principal.
- ( ) 1 minuto :: É ruído para swing.
- ( ) Tick a tick :: Não serve para contexto.
= Contexto em tempo maior, execução em tempo menor.
? [tf] Um suporte no gráfico diário costuma ser mais relevante do que um suporte no gráfico de 5 minutos.
- (x) Verdadeiro :: Foi respeitado por mais tempo e mais participantes.
- ( ) Falso :: Timeframes maiores dão mais peso ao nível.
= Peso do nível acompanha o timeframe.

@@lesson m04-l03-candlesticks
title: Candlesticks na análise técnica
minutes: 6
objective: Usar candles como leitura de força e rejeição dentro do contexto.
lab: candles
@body
No Módulo 01 você conheceu os padrões. Aqui, o foco é **ler força**:
- **Corpos crescendo** na direção da tendência: força.
- **Corpos encolhendo** e pavios crescendo contra a tendência: perda de força.
- **Candle de força** (corpo grande, fecha perto do extremo, volume alto) rompendo um nível: sinal de intenção.
- **Rejeição** (pavio longo) em suporte/resistência: o nível está sendo defendido.

::chart candle-patterns

## Pergunte sempre
1. Onde este candle apareceu? (tendência, suporte, resistência, meio do nada)
2. Ele fechou? Em que timeframe?
3. O volume confirma?
4. O próximo candle confirmou ou anulou?
@summary
- Leia força pelo tamanho dos corpos e pavios.
- Candle de força rompendo nível mostra intenção.
- Sempre: lugar, fechamento, volume, confirmação.
@glossary
Candle de força: candle de corpo grande, fechando perto do extremo, com volume alto.
@quiz
? Corpos cada vez menores numa alta, com pavios superiores crescendo, indicam:
- (x) Possível perda de força dos compradores :: Rejeições acima.
- ( ) Aceleração da alta :: Aceleração mostra corpos crescendo.
- ( ) Nada :: É informação útil de contexto.
= Mudança no tamanho dos corpos mostra mudança de força.
? [tf] Um candle de rejeição no meio de um movimento, longe de qualquer nível, tem o mesmo peso que em um suporte forte.
- ( ) Verdadeiro :: O lugar dá significado ao candle.
- (x) Falso :: Rejeição em nível relevante pesa muito mais.
= Contexto primeiro.

@@lesson m04-l04-tendencias
title: Tendências
minutes: 8
objective: Identificar tendência de alta, de baixa e lateral pela sequência de topos e fundos.
lab: tendencia
@body
## Definição por topos e fundos
- **Tendência de alta**: topos e fundos **cada vez mais altos**.
- **Tendência de baixa**: topos e fundos **cada vez mais baixos**.
- **Lateral (consolidação)**: topos e fundos em níveis parecidos.

::chart trend-up

::chart trend-down

## Ferramentas de apoio
- Preço acima de uma média móvel longa (ex.: EMA 200) e média inclinada para cima: contexto de alta.
- Linhas de tendência ligando fundos (alta) ou topos (baixa).

## Regras de bolso
- **A tendência é sua amiga**: operar a favor da tendência do timeframe maior costuma ter melhor relação risco/retorno.
- Uma tendência só termina quando a estrutura quebra — não porque "já subiu demais".
- Tendências alternam **impulsos** (movimentos a favor) e **correções** (pullbacks).
@summary
- Alta: topos e fundos ascendentes. Baixa: descendentes. Lateral: parecidos.
- Média longa e linhas de tendência ajudam a confirmar.
- Opere a favor da tendência maior; espere quebra de estrutura para mudar de visão.
@glossary
Tendência: direção predominante do preço em um timeframe.
Impulso: movimento a favor da tendência.
Correção (pullback): movimento contra a tendência, dentro dela.
@quiz
? [chart] Topos e fundos cada vez mais altos caracterizam:
- (x) Tendência de alta :: Definição clássica.
- ( ) Tendência de baixa :: Seria topos e fundos mais baixos.
- ( ) Lateralização :: Seria topos e fundos parecidos.
= Estrutura define tendência.
~ chart trend-up
? [tf] Uma tendência termina quando "já subiu demais".
- ( ) Verdadeiro :: "Subiu demais" não é critério técnico.
- (x) Falso :: Ela termina quando a estrutura de topos e fundos é quebrada.
= Use estrutura, não opinião sobre preço "caro".

@@lesson m04-l05-consolidacao
title: Consolidação
minutes: 7
objective: Reconhecer lateralizações e saber como operar (ou não operar) dentro delas.
lab: sr
@body
## Quando ninguém domina
Na **consolidação** (lateralização, *range*), o preço oscila entre um **teto** (resistência) e um **piso** (suporte). Compradores e vendedores estão equilibrados.

::chart range

## Como operar
1. **Nos extremos**: comprar perto do suporte e vender perto da resistência, com stop fora do range.
2. **No rompimento**: esperar o preço sair do range com força e volume (aula 9).
3. **Não operar no meio**: o meio do range tem a pior relação risco/retorno.

## Sinais de que o range vai acabar
- Toques cada vez mais frequentes em um dos extremos.
- Fundos subindo dentro do range (pressão compradora) ou topos descendo.
- Volume crescendo na direção de um dos lados.
@summary
- Consolidação = preço entre suporte e resistência.
- Opere os extremos ou o rompimento; evite o meio.
- Fundos subindo ou topos descendo antecipam a saída.
@glossary
Range: faixa lateral de preço entre suporte e resistência.
@quiz
? Qual é a região com pior relação risco/retorno em um range?
- ( ) Perto do suporte :: Ali o stop fica próximo.
- (x) O meio do range :: Longe dos níveis, o stop fica longe e o alvo perto.
- ( ) Perto da resistência, para venda :: Ali o stop fica próximo.
= Extremos têm stops curtos e alvos claros.
? [tf] Fundos subindo dentro de um range podem indicar pressão compradora.
- (x) Verdadeiro :: Compradores aceitam pagar mais caro a cada queda.
- ( ) Falso :: É um sinal clássico de acumulação.
= Observe a micro-estrutura dentro do range.

@@lesson m04-l06-suportes
title: Suportes
minutes: 9
objective: Marcar suportes como zonas e avaliar a força de cada uma.
lab: sr
@body
## Onde a queda costuma parar
**Suporte** é uma região de preço onde a **demanda** apareceu no passado com força suficiente para segurar a queda. Ali há muitos compradores dispostos a comprar.

::chart sr-zones

## Marque zonas, não linhas
O preço raramente para no mesmo centavo. Marque uma **zona**: dos fechamentos aos pavios dos toques anteriores.

## O que torna um suporte forte
| Critério | Mais forte quando... |
|---|---|
| Toques | foi respeitado várias vezes |
| Timeframe | aparece em timeframes maiores |
| Reação | os repiques a partir dele foram grandes |
| Volume | houve volume alto nos toques |
| Recência | é recente |
| Confluência | coincide com média, Fibonacci, número redondo |

## Cuidado com o "suporte que enfraquece"
Cada toque consome compradores. Um suporte testado muitas vezes em sequência curta tende a **ceder**, não a ficar mais forte.

> [!dica] Comprar no suporte só faz sentido com **stop abaixo da zona** e alvo na próxima resistência. Se a distância até o alvo não paga pelo menos 1,5–2× o risco, não há trade.
@summary
- Suporte = zona de demanda que segurou quedas.
- Marque zonas; avalie toques, timeframe, reação, volume, recência e confluência.
- Muitos testes seguidos podem enfraquecer o nível.
@glossary
Suporte: região onde a demanda tende a segurar a queda.
Zona: faixa de preço, em vez de um preço exato.
@exercises
? No Trading Lab, faça o desafio "Marque o suporte principal" e compare sua zona com a correção.
> A correção mostra a zona esperada e quanto a sua marcação coincidiu com ela.
@quiz
? Por que marcar suporte como zona, e não como linha?
- (x) Porque o preço raramente reage exatamente no mesmo valor :: Pavios e fechamentos variam.
- ( ) Porque linhas são proibidas :: Não são.
- ( ) Porque zonas garantem o repique :: Nada garante.
= Zonas representam melhor onde a demanda está.
~ chart sr-zones
? [tf] Um suporte testado muitas vezes em sequência curta sempre fica mais forte.
- ( ) Verdadeiro :: Testes repetidos consomem a demanda.
- (x) Falso :: Ele pode ceder.
= Cada toque gasta compradores.

@@lesson m04-l07-resistencias
title: Resistências
minutes: 8
objective: Identificar resistências e entender a inversão de papéis (resistência que vira suporte).
lab: sr
@body
## Onde a alta costuma parar
**Resistência** é uma região onde a **oferta** (vendedores) apareceu no passado e segurou a alta. Ali estão vendedores realizando lucro e traders abrindo SHORT.

## Inversão de papéis
Quando uma resistência é **rompida com força**, ela costuma virar **suporte** no reteste. O motivo: quem comprou no rompimento defende o preço; quem vendeu ali e ficou "preso" recompra no zero a zero.

::chart sr-flip

## Como usar
- Em LONG, a próxima resistência é o **alvo natural**.
- Em SHORT, a resistência é a **zona de entrada**, com stop acima dela.
- Resistências de timeframes maiores tendem a gerar reações maiores.

> [!atencao] Números redondos (60.000, 100.000) costumam funcionar como resistências e suportes psicológicos, porque muitas ordens são colocadas ali.
@summary
- Resistência = zona de oferta que segurou altas.
- Rompida com força, tende a virar suporte no reteste.
- Serve de alvo para LONG e de entrada para SHORT.
@glossary
Resistência: região onde a oferta tende a segurar a alta.
Inversão de papéis: resistência rompida que passa a funcionar como suporte (ou o contrário).
Nível psicológico: número redondo que concentra ordens.
@quiz
? [chart] O que costuma acontecer com uma resistência rompida com força?
- (x) Ela tende a funcionar como suporte no reteste :: Inversão de papéis.
- ( ) Ela desaparece do gráfico :: Níveis continuam relevantes.
- ( ) Ela vira resistência ainda mais forte :: Rompida, ela troca de papel.
= Rompeu e voltou: o antigo teto vira piso.
~ chart sr-flip
? Em um LONG, a próxima resistência funciona como:
- (x) Alvo natural :: É onde a venda tende a aparecer.
- ( ) Stop :: O stop fica abaixo da entrada.
- ( ) Ponto de aumentar a posição :: Não é a função dela.
= Resistência à frente = alvo.

@@lesson m04-l08-linhas-tendencia
title: Linhas de tendência
minutes: 7
objective: Traçar linhas de tendência válidas e usá-las com moderação.
lab: tendencia
@body
## Como traçar
- **Alta**: ligue pelo menos **dois fundos** ascendentes; o **terceiro toque** valida a linha.
- **Baixa**: ligue pelo menos **dois topos** descendentes.
- Prefira ligar **pavios** ou **corpos** de forma consistente — não misture para "encaixar".

::chart trendline

## Usos
- Zona de entrada em pullbacks a favor da tendência.
- Sinal de alerta quando a linha é rompida (mas a tendência só muda quando a estrutura muda).
- **Canal**: uma paralela ligando os topos cria um canal de alta.

## Limitações
- É subjetiva: dois traders traçam linhas diferentes.
- Linhas muito inclinadas são rompidas logo.
- Quanto mais você força, menos ela vale.
@summary
- Dois pontos traçam, o terceiro valida.
- Use para pullbacks e alertas; canal com paralela.
- É subjetiva; não force o traçado.
@glossary
Linha de tendência: reta que liga fundos (alta) ou topos (baixa).
Canal: duas linhas paralelas que contêm o movimento.
@quiz
? Quantos toques validam uma linha de tendência?
- ( ) Um :: Um ponto não define uma reta.
- ( ) Dois, sem confirmação :: Dois pontos traçam; o terceiro valida.
- (x) Três :: O terceiro toque confirma que o mercado respeita a linha.
= Traçar com dois, validar com três.
? [tf] Romper uma linha de tendência é suficiente para dizer que a tendência mudou.
- ( ) Verdadeiro :: É um alerta, não confirmação.
- (x) Falso :: A mudança se confirma pela quebra da estrutura de topos e fundos.
= Linha rompida = atenção; estrutura quebrada = mudança.

@@lesson m04-l09-rompimentos
title: Rompimentos
minutes: 8
objective: Avaliar se um rompimento tem força real.
lab: sr, estrategia
@body
## O que é
**Rompimento** é quando o preço **fecha** além de um suporte ou resistência relevante.

## Sinais de rompimento com força
1. **Fechamento** além do nível (não só pavio).
2. **Candle de força** com corpo grande.
3. **Volume acima da média**.
4. **Contexto**: a favor da tendência do timeframe maior.
5. **Compressão antes**: o preço vinha pressionando o nível (fundos subindo sob a resistência).

::chart breakout-retest

## Formas de entrar
- **No rompimento**: entra no fechamento do candle de força. Mais chance de pegar o movimento, mais risco de falso rompimento.
- **No reteste** (aula 11): espera o preço voltar ao nível rompido. Stop mais curto, mas pode não haver reteste.
@summary
- Rompimento = fechamento além do nível.
- Confirmações: fechamento, força, volume, contexto e compressão.
- Entrada no rompimento ou no reteste.
@glossary
Rompimento (breakout): fechamento do preço além de um nível relevante.
Compressão: preço pressionando um nível com oscilações cada vez menores.
@quiz
? Qual destes sinais mais confirma um rompimento?
- (x) Fechamento além do nível com candle de força e volume alto :: Mostra intenção real.
- ( ) Um pavio que passou o nível e voltou :: Isso sugere falso rompimento.
- ( ) Rompimento contra a tendência maior, com volume baixo :: Sinais fracos.
= Fechamento + força + volume + contexto.
? [tf] Entrar no reteste geralmente permite um stop mais curto do que entrar no rompimento.
- (x) Verdadeiro :: O stop fica logo além do nível retestado.
- ( ) Falso :: Essa é a principal vantagem do reteste.
= Em troca, o reteste pode não acontecer.

@@lesson m04-l10-falsos-rompimentos
title: Falsos rompimentos
minutes: 8
objective: Reconhecer falsos rompimentos e usá-los como sinal de reversão.
lab: smc, sr
@body
## Quando o rompimento falha
**Falso rompimento** (*fakeout*) é quando o preço passa do nível, mas **volta para dentro** — muitas vezes no mesmo candle ou no seguinte.

::chart false-breakout

## Por que acontece
Acima de resistências e abaixo de suportes ficam muitas **ordens de stop** e de entrada em rompimento. Participantes maiores usam essa liquidez para executar ordens grandes na direção oposta. Você vai estudar isso como **liquidity sweep** no Módulo 05.

## Como identificar
- Pavio além do nível e **fechamento de volta** para dentro.
- Volume alto no pavio, sem continuação.
- Candle seguinte na direção contrária ao rompimento.

## Como se proteger
- Espere o **fechamento** antes de considerar o rompimento.
- Prefira rompimentos a favor da tendência maior.
- Opere o reteste em vez do primeiro rompimento.
- Use stop técnico — e aceite que alguns rompimentos vão falhar.
@summary
- Fakeout = passa do nível e volta para dentro.
- Liquidez de stops alimenta os falsos rompimentos.
- Espere fechamento, prefira a favor da tendência ou o reteste.
@glossary
Falso rompimento (fakeout): rompimento que falha e volta para dentro do nível.
@quiz
? [chart] Um candle com pavio acima da resistência que fecha abaixo dela sugere:
- (x) Possível falso rompimento :: O preço foi recusado acima do nível.
- ( ) Rompimento confirmado :: Precisaria fechar acima.
- ( ) Nada :: O fechamento de volta é informação importante.
= Pavio além do nível + fechamento dentro = recusa.
~ chart false-breakout
? Por que falsos rompimentos são comuns?
- (x) Porque além dos níveis há muitas ordens de stop e de rompimento, que fornecem liquidez :: Grandes participantes usam essa liquidez.
- ( ) Porque as corretoras manipulam todos os gráficos :: Não é a explicação técnica.
- ( ) Porque os níveis não existem :: Os níveis existem justamente por concentrarem ordens.
= Liquidez acumulada atrai o preço e alimenta a reversão.

@@lesson m04-l11-retestes
title: Retestes
minutes: 7
objective: Operar o reteste de um nível rompido com stop curto e confirmação.
lab: estrategia
@body
## Voltar para confirmar
Depois de romper, o preço muitas vezes **volta ao nível** antes de seguir. Esse retorno é o **reteste**.

::chart breakout-retest

## Como operar (LONG após romper resistência)
1. Rompimento com fechamento acima e volume.
2. Espere o preço **voltar à zona** rompida.
3. Procure **rejeição** (pavio inferior, candle de alta) na zona.
4. Entrada após a confirmação; **stop abaixo da zona**; alvo na próxima resistência.

## Quando o reteste falha
Se o preço volta para dentro do antigo range e **fecha** ali, o rompimento falhou. O stop resolve — e esse é um sinal de que o outro lado ganhou força.
@summary
- Reteste = volta ao nível rompido.
- Entrada na rejeição da zona, stop do outro lado, alvo no próximo nível.
- Fechamento de volta para dentro = rompimento falhou.
@glossary
Reteste: retorno do preço a um nível recém-rompido.
@quiz
? No reteste de uma resistência rompida (LONG), onde fica o stop?
- (x) Abaixo da zona retestada :: Se o preço voltar para dentro, a ideia falhou.
- ( ) Acima da zona :: Isso é o alvo da direção, não o stop.
- ( ) Sem stop :: Sempre com stop.
= Stop do outro lado do nível.
? [tf] Reteste sempre acontece depois de um rompimento.
- ( ) Verdadeiro :: Rompimentos fortes podem seguir sem retestar.
- (x) Falso :: Às vezes não há reteste e a oportunidade passa.
= Esperar o reteste é trocar quantidade de oportunidades por qualidade.

@@lesson m04-l12-volume
title: Volume
minutes: 9
objective: Usar o volume para confirmar movimentos e identificar esgotamento.
lab: indicadores
@body
## O que é
**Volume** é a quantidade negociada em cada candle. Mostra a **participação**: quantos estão dispostos a negociar naquele preço.

::chart volume-breakout

## Como configurar
Barras de volume embaixo do gráfico, com uma **média de 20 períodos** para comparar.

## Como interpretar
| Situação | Leitura |
|---|---|
| Alta com volume crescente | movimento com participação |
| Alta com volume caindo | possível enfraquecimento |
| Rompimento com volume ≥ 1,5× a média | rompimento mais confiável |
| Pico extremo de volume após movimento longo | possível clímax/esgotamento |
| Volume baixíssimo | mercado parado, sinais pouco confiáveis |

## Limitações
- Em cripto, o volume de uma corretora é só parte do volume total.
- Algumas corretoras pequenas inflam volume (*wash trading*).
- Volume confirma, mas não indica direção sozinho.

> [!exemplo] Ilustrativo: a resistência em 105 foi rompida com volume 2,3× a média e o candle fechou em 106,4. O volume dá mais credibilidade ao rompimento — sem garantir a continuação.
@summary
- Volume = participação.
- Média de 20 para comparar; rompimentos com volume ≥ 1,5× são mais confiáveis.
- Volume confirma, não prevê direção.
@glossary
Volume: quantidade negociada em um período.
Clímax de volume: pico extremo de volume que pode marcar esgotamento.
Wash trading: negociação artificial para inflar volume.
@quiz
? Uma alta com volume caindo sugere:
- (x) Possível enfraquecimento do movimento :: Menos participação.
- ( ) Força crescente :: Força vem com volume crescente.
- ( ) Rompimento confirmado :: Não há confirmação com volume baixo.
= Volume mede convicção.
? [tf] Volume alto indica sozinho se o preço vai subir.
- ( ) Verdadeiro :: Volume não tem direção.
- (x) Falso :: Ele confirma o movimento que já está acontecendo.
= Use volume junto com preço e estrutura.

@@lesson m04-l13-liquidez
title: Liquidez no gráfico
minutes: 7
objective: Enxergar onde ficam as ordens acumuladas (stops e entradas) no gráfico.
lab: smc
@body
## Liquidez como "combustível"
Além do sentido de facilidade de negociar (Módulo 01), traders usam **liquidez** para falar das regiões onde há **muitas ordens paradas**:
- **Acima de topos**: stops de quem está SHORT e ordens de compra em rompimento.
- **Abaixo de fundos**: stops de quem está LONG e ordens de venda em rompimento.
- **Topos e fundos iguais** (*equal highs/lows*): concentram ainda mais ordens, porque muitos traders colocam stops no mesmo lugar.

::chart equal-highs

## Por que o preço "busca" essas regiões
Grandes participantes precisam de contrapartes para executar ordens grandes. Os stops dos outros fornecem essa liquidez. Por isso é comum o preço "varrer" um topo e reverter.

## Como usar
- Como **alvo**: liquidez acima/abaixo é destino frequente do preço.
- Como **alerta**: não coloque seu stop exatamente onde todo mundo coloca.
@summary
- Liquidez = ordens acumuladas acima de topos e abaixo de fundos.
- Topos/fundos iguais concentram ainda mais stops.
- Use como alvo e evite stops óbvios.
@glossary
Liquidez (no gráfico): região com muitas ordens de stop e entrada acumuladas.
Equal highs/lows: topos ou fundos no mesmo nível.
@quiz
? Onde costuma haver stops de quem está comprado (LONG)?
- (x) Abaixo de fundos recentes :: É onde a ideia de alta falharia.
- ( ) Acima de topos recentes :: Ali ficam stops de quem está vendido.
- ( ) No meio do range :: Não é o lugar típico.
= Stops ficam logo além dos extremos óbvios.
? [tf] Topos no mesmo nível tendem a concentrar ordens acima deles.
- (x) Verdadeiro :: Muitos traders colocam stops no mesmo ponto óbvio.
- ( ) Falso :: É justamente por isso que viram alvo de liquidez.
= Equal highs são ímãs de liquidez.

@@lesson m04-l14-estrutura
title: Estrutura de mercado
minutes: 8
objective: Ler a estrutura de topos e fundos e reconhecer quando ela muda.
lab: estrutura
@body
## Topos e fundos com nome
- **HH** (*Higher High*): topo mais alto que o anterior.
- **HL** (*Higher Low*): fundo mais alto que o anterior.
- **LH** (*Lower High*): topo mais baixo.
- **LL** (*Lower Low*): fundo mais baixo.

Alta = HH + HL. Baixa = LH + LL.

::chart structure-bos

## Rompimento e mudança de estrutura
- **Continuação**: numa alta, romper o último topo (novo HH) confirma a tendência.
- **Mudança**: numa alta, perder o último **HL** é o primeiro sinal de que a estrutura de alta quebrou.

Você vai aprofundar isso com BOS, CHoCH e MSS no Módulo 05.

## Pontos de swing
Um topo só é "confirmado" quando o preço se afasta dele. Muitos traders usam a regra: o topo tem candles mais baixos dos dois lados. Isso significa que a estrutura é sempre confirmada **com atraso** — é normal.
@summary
- HH e HL formam alta; LH e LL formam baixa.
- Novo HH confirma alta; perder o último HL sinaliza quebra.
- Swings são confirmados com atraso.
@glossary
Swing high/low: topo ou fundo confirmado por candles menores dos dois lados.
HH, HL, LH, LL: topo mais alto, fundo mais alto, topo mais baixo, fundo mais baixo.
@quiz
? Numa tendência de alta, qual evento sinaliza a primeira quebra da estrutura?
- (x) O preço perder (fechar abaixo) do último fundo mais alto (HL) :: A sequência de fundos ascendentes é interrompida.
- ( ) Um novo topo mais alto (HH) :: Isso confirma a alta.
- ( ) Um candle vermelho qualquer :: Correções são normais.
= Perder o HL é o primeiro alerta.
~ chart structure-bos
? [tf] Um topo de swing é confirmado no mesmo instante em que se forma.
- ( ) Verdadeiro :: Só é confirmado quando o preço se afasta dele.
- (x) Falso :: Sempre há algum atraso.
= Estrutura se confirma depois.

@@lesson m04-l15-topos-fundos
title: Topos e fundos
minutes: 6
objective: Marcar topos e fundos relevantes sem poluir o gráfico.
lab: estrutura
@body
## Quais marcar
1. **Os mais evidentes** no timeframe de contexto (os que você vê sem dar zoom).
2. Os que geraram **movimentos grandes** depois.
3. Os que foram **testados** mais de uma vez.

## Topos e fundos duplos
- **Topo duplo**: dois topos parecidos com um fundo entre eles. Perder esse fundo ("linha de pescoço") é sinal de baixa.
- **Fundo duplo**: o inverso, sinal de alta ao romper o topo entre eles.

::chart double-top

## Evite
- Marcar todo pequeno topo do 1m: o gráfico vira ruído.
- Ignorar o timeframe maior: um "topo" no 5m pode ser só uma correção no 4h.
@summary
- Marque os topos e fundos evidentes, com reação forte e testados.
- Topo duplo / fundo duplo e linha de pescoço.
- Menos linhas, mais clareza.
@glossary
Topo duplo: padrão com dois topos próximos e um fundo intermediário.
Linha de pescoço: nível do fundo (ou topo) entre os dois extremos de um padrão duplo.
@quiz
? Em um topo duplo, qual evento confirma o padrão?
- (x) Perder o fundo entre os dois topos (linha de pescoço) :: É a quebra de estrutura.
- ( ) Formar o segundo topo :: Ainda não confirma.
- ( ) Volume baixo no segundo topo, sozinho :: Ajuda, mas não confirma.
= Confirmação vem com a quebra da linha de pescoço.
~ chart double-top
? [tf] Marcar todos os pequenos topos do gráfico de 1 minuto melhora a análise.
- ( ) Verdadeiro :: Vira ruído.
- (x) Falso :: Marque só o relevante.
= Clareza vale mais que quantidade de linhas.

@@lesson m04-l16-medias-moveis
title: Médias móveis (SMA e EMA)
minutes: 9
objective: Entender médias simples e exponenciais e como usá-las para contexto e suporte dinâmico.
lab: indicadores
@body
## O que é
Uma **média móvel** é a média dos fechamentos dos últimos N candles, recalculada a cada candle. Ela "suaviza" o preço.
- **SMA** (simples): todos os candles têm o mesmo peso.
- **EMA** (exponencial): os candles recentes pesam mais; reage mais rápido.

## Como configurar
No gráfico, adicione "Moving Average" (SMA) ou "EMA", escolha o **período** (N) e a fonte (fechamento).

## Como interpretar
- **Inclinação**: média subindo = contexto de alta.
- **Posição do preço**: acima da média = compradores no controle naquele horizonte.
- **Suporte/resistência dinâmicos**: em tendências, o preço costuma voltar à média e reagir.
- **Cruzamentos**: média curta cruzando a longa para cima sugere mudança para alta (aula 17).

::chart ema-trend

## Limitações
- São **atrasadas**: mostram o que já aconteceu.
- Em lateralizações, dão muitos sinais falsos (o preço cruza a média toda hora).
- Nenhum período é "mágico".
@summary
- SMA pesa igual; EMA reage mais rápido.
- Use inclinação, posição do preço e reação à média.
- Atrasadas e ruins em lateralização.
@glossary
SMA: média móvel simples.
EMA: média móvel exponencial.
Suporte dinâmico: média que acompanha o preço e funciona como suporte em tendências.
@quiz
? Qual média reage mais rápido às mudanças recentes de preço?
- (x) EMA :: Dá mais peso aos candles recentes.
- ( ) SMA :: Pesa todos os candles igualmente.
- ( ) Ambas iguais :: A EMA é mais rápida.
= EMA = reação mais rápida.
? [tf] Médias móveis funcionam melhor em mercados laterais.
- ( ) Verdadeiro :: Em lateralização geram muitos sinais falsos.
- (x) Falso :: Funcionam melhor em tendências.
= Use médias para ler tendência.

@@lesson m04-l17-emas
title: EMA 9, EMA 21, EMA 50 e EMA 200
minutes: 10
objective: Usar as EMAs mais populares de forma coerente.
lab: indicadores
@body
## Para que cada uma é usada
| EMA | Uso comum |
|---|---|
| 9 | momento de curtíssimo prazo; trailing em scalp |
| 21 | pullbacks em tendência de curto/médio prazo |
| 50 | tendência intermediária; suporte dinâmico em swings |
| 200 | tendência de longo prazo; "linha divisória" entre contexto de alta e de baixa |

::chart ema-cross

## Combinações clássicas
- **9 × 21**: cruzamento para cima sugere início de impulso de alta; para baixo, de baixa.
- **50 × 200**: cruzamento para cima é chamado de *golden cross*; para baixo, *death cross*. São sinais lentos, de contexto.
- **Leque**: EMAs alinhadas (9 > 21 > 50 > 200) e abertas = tendência forte de alta.

## Como usar sem cair em armadilhas
1. Use a EMA 200 do timeframe maior como **filtro de direção**.
2. Use EMA 21/50 como **região de pullback**, não como gatilho isolado.
3. Combine com estrutura (HH/HL) e níveis de suporte/resistência.

## Limitações
- Cruzamentos chegam **depois** do movimento.
- Em lateralização, as EMAs se entrelaçam e os cruzamentos se repetem sem tendência.
- Popularidade não é garantia: só aumenta a chance de outros traders olharem a mesma coisa.
@summary
- 9: curtíssimo; 21: pullbacks; 50: intermediária; 200: longo prazo.
- 9×21 para impulsos; 50×200 para contexto.
- EMAs alinhadas = tendência forte; entrelaçadas = lateralização.
@glossary
Golden cross: EMA/SMA 50 cruzando a 200 para cima.
Death cross: EMA/SMA 50 cruzando a 200 para baixo.
Leque de médias: médias alinhadas e afastadas em tendência forte.
@quiz
? [chart] EMAs 9, 21, 50 e 200 alinhadas nessa ordem, de cima para baixo, e afastadas, indicam:
- (x) Tendência de alta forte :: As médias curtas acima das longas.
- ( ) Lateralização :: Em lateralização elas se entrelaçam.
- ( ) Tendência de baixa :: Seria a ordem inversa.
= Leque aberto para cima = alta forte.
~ chart ema-trend
? Como a EMA 200 é usada com mais frequência?
- (x) Como filtro de direção de longo prazo :: Acima dela, preferência por compras; abaixo, por vendas.
- ( ) Como gatilho exato de entrada :: É lenta demais para isso.
- ( ) Para calcular a taxa da corretora :: Não tem relação.
= EMA 200 = contexto.

@@lesson m04-l18-rsi
title: RSI (Índice de Força Relativa)
minutes: 10
objective: Configurar e interpretar o RSI, inclusive divergências, conhecendo suas limitações.
lab: indicadores
@body
## O que é
O **RSI** (Relative Strength Index), criado por J. Welles Wilder, mede a força das altas em relação às quedas recentes, numa escala de **0 a 100**.

## Como funciona
Compara a média dos ganhos com a média das perdas nos últimos N candles (padrão: **14**). Muitos ganhos recentes = RSI alto.

## Como configurar
Adicione "RSI", período 14, níveis 70 e 30 (alguns usam 80/20 em cripto).

## Como interpretar
- **Acima de 70**: sobrecompra — o preço subiu rápido. **Não é sinal de venda por si só.**
- **Abaixo de 30**: sobrevenda — o preço caiu rápido. **Não é sinal de compra por si só.**
- **Linha de 50**: acima, momento comprador; abaixo, vendedor.
- **Divergência de baixa**: preço faz topo mais alto, RSI faz topo mais baixo → perda de força.
- **Divergência de alta**: preço faz fundo mais baixo, RSI faz fundo mais alto.

::chart rsi-divergence

## Como utilizar
- Em tendência de alta, RSI voltando para 40–50 num pullback pode marcar região de compra.
- Divergências como **alerta** para proteger lucro ou esperar confirmação estrutural.

## Limitações
- Em tendências fortes, o RSI fica em sobrecompra (ou sobrevenda) por muito tempo.
- Divergências podem se repetir várias vezes antes de qualquer reversão.
- É derivado do preço: não traz informação nova, só outra forma de ver.
@summary
- RSI de 0 a 100, padrão 14, níveis 70/30.
- Sobrecompra/sobrevenda não são sinais isolados.
- Divergências alertam perda de força; confirme com estrutura.
@glossary
RSI: índice de força relativa, oscilador de 0 a 100.
Sobrecompra: condição de alta rápida (RSI alto).
Sobrevenda: condição de queda rápida (RSI baixo).
Divergência: preço e indicador apontando em direções diferentes.
@quiz
? RSI acima de 70 significa:
- ( ) Venda obrigatória :: Em tendências fortes, ele fica alto por muito tempo.
- (x) Que o preço subiu rápido recentemente (sobrecompra) :: Contexto, não gatilho isolado.
- ( ) Que o ativo está barato :: Indica o oposto.
= Sobrecompra descreve o passado recente.
? [chart] Preço faz topo mais alto e RSI faz topo mais baixo. Isso é:
- (x) Divergência de baixa :: Perda de força compradora.
- ( ) Divergência de alta :: Seria em fundos.
- ( ) Confirmação de alta :: O RSI não confirmou o novo topo.
= Divergência é alerta, não ordem de venda.
~ chart rsi-divergence

@@lesson m04-l19-macd
title: MACD
minutes: 9
objective: Configurar e interpretar o MACD, histograma e cruzamentos.
lab: indicadores
@body
## O que é
O **MACD** (Moving Average Convergence Divergence), criado por Gerald Appel, mostra a relação entre duas EMAs.

## Como funciona
- **Linha MACD** = EMA 12 − EMA 26.
- **Linha de sinal** = EMA 9 da linha MACD.
- **Histograma** = MACD − sinal.

## Como configurar
Padrão 12, 26, 9 com fonte no fechamento.

## Como interpretar
- **MACD acima de zero**: EMA curta acima da longa, momento de alta.
- **Cruzamento** da linha MACD acima da linha de sinal: momento ganhando força para cima.
- **Histograma** crescendo: aceleração; diminuindo: desaceleração.
- **Divergências**, como no RSI.

::chart macd

## Limitações
- Atrasado (é feito de médias).
- Muitos cruzamentos falsos em lateralização.
- Não tem níveis fixos de sobrecompra/sobrevenda.
@summary
- MACD = EMA12 − EMA26; sinal = EMA9 do MACD; histograma = diferença.
- Acima de zero e cruzando para cima = momento de alta.
- Atrasado e ruim em lateralização.
@glossary
MACD: indicador de convergência e divergência de médias móveis.
Linha de sinal: média da linha MACD.
Histograma do MACD: diferença entre MACD e linha de sinal.
@quiz
? O histograma do MACD diminuindo numa alta indica:
- (x) Desaceleração do momento comprador :: A diferença entre MACD e sinal está caindo.
- ( ) Aceleração :: Aceleração seria histograma crescendo.
- ( ) Reversão confirmada :: Não confirma reversão sozinho.
= Histograma mede aceleração.
? [tf] O MACD tem níveis fixos de sobrecompra e sobrevenda como o RSI.
- ( ) Verdadeiro :: Ele não tem escala fixa.
- (x) Falso :: Sua escala depende do preço do ativo.
= Use zero, cruzamentos e divergências.

@@lesson m04-l20-vwap
title: VWAP
minutes: 8
objective: Entender o preço médio ponderado por volume e seu uso intradiário.
lab: indicadores
@body
## O que é
A **VWAP** (Volume Weighted Average Price) é o **preço médio ponderado pelo volume** desde um ponto de início (normalmente o início do dia, em UTC nas corretoras de cripto).

## Como funciona
A cada candle: soma(preço típico × volume) ÷ soma(volume). O preço típico é (máxima + mínima + fechamento) ÷ 3.

## Como configurar
Adicione "VWAP", com âncora **sessão/dia**. Alguns usam também VWAP semanal ou ancorada em um evento (ex.: um topo importante).

## Como interpretar
- Preço **acima** da VWAP: compradores do dia, em média, estão no lucro — viés intradiário comprador.
- Preço **abaixo**: viés vendedor.
- **Retorno à VWAP** em tendência intradiária costuma ser região de reação.
- Bandas de desvio padrão ao redor da VWAP mostram extremos do dia.

::chart vwap

## Limitações
- Faz mais sentido no **intradiário**; perde significado em timeframes longos.
- Em cripto 24/7, o "dia" é uma convenção (UTC).
- Depende do volume da corretora usada.
@summary
- VWAP = preço médio ponderado por volume desde a âncora.
- Acima = viés comprador do dia; abaixo = vendedor.
- Útil para day trade e scalp; fraca em timeframes longos.
@glossary
VWAP: preço médio ponderado por volume.
VWAP ancorada: VWAP calculada a partir de um ponto escolhido.
Preço típico: (máxima + mínima + fechamento) ÷ 3.
@quiz
? Preço acima da VWAP diária indica:
- (x) Viés intradiário comprador :: Quem comprou no dia está, em média, no lucro.
- ( ) Que o preço vai cair :: Não indica isso.
- ( ) Que não há volume :: A VWAP usa volume.
= VWAP é a "linha justa" do dia.
? [tf] A VWAP é mais útil no gráfico mensal do que no intradiário.
- ( ) Verdadeiro :: Ela perde significado em períodos longos.
- (x) Falso :: É ferramenta principalmente intradiária.
= Use VWAP para day trade e scalp.

@@lesson m04-l21-bollinger
title: Bandas de Bollinger
minutes: 8
objective: Usar as Bandas de Bollinger para ler volatilidade e extremos.
lab: indicadores
@body
## O que é
Criadas por John Bollinger: uma **média de 20 períodos** com bandas a **2 desvios padrão** acima e abaixo.

## Como funciona
Quando a volatilidade sobe, as bandas se **abrem**; quando cai, se **fecham** (o *squeeze*).

## Como configurar
"Bollinger Bands", período 20, desvio 2.

## Como interpretar
- **Squeeze** (bandas estreitas): volatilidade baixa, muitas vezes antes de um movimento forte — sem dizer a direção.
- **Caminhar na banda**: em tendência forte, o preço pode "andar" na banda superior por muito tempo.
- **Retorno à média**: em lateralização, toques nas bandas podem voltar à média.

::chart bollinger

## Limitações
- Tocar a banda **não é** sinal de reversão.
- O squeeze não indica a direção do rompimento.
- Parâmetros diferentes mudam muito o resultado.
@summary
- Média 20 + bandas a 2 desvios.
- Squeeze = volatilidade comprimida; direção indefinida.
- Toque na banda não é sinal isolado.
@glossary
Bandas de Bollinger: bandas de volatilidade ao redor de uma média.
Squeeze: estreitamento das bandas por baixa volatilidade.
Desvio padrão: medida estatística de dispersão.
@quiz
? O que o squeeze das Bandas de Bollinger indica?
- (x) Volatilidade comprimida, que pode anteceder um movimento forte em qualquer direção :: Ele não diz a direção.
- ( ) Alta garantida :: Não indica direção.
- ( ) Fim do mercado :: Não faz sentido.
= Squeeze = energia acumulada, direção desconhecida.
? [tf] Sempre que o preço toca a banda superior, é hora de vender.
- ( ) Verdadeiro :: Em tendências o preço anda na banda.
- (x) Falso :: Toque não é sinal isolado.
= Contexto e estrutura decidem.

@@lesson m04-l22-atr
title: ATR (Average True Range)
minutes: 8
objective: Medir a volatilidade com o ATR e usá-lo para posicionar stops.
lab: risco
@body
## O que é
O **ATR**, também de J. Welles Wilder, mede a **amplitude média** dos candles, incluindo gaps. Não indica direção.

## Como funciona
*True range* = o maior entre: máxima − mínima, |máxima − fechamento anterior|, |mínima − fechamento anterior|. O ATR é a média desse valor (padrão: 14 períodos).

## Como configurar
"ATR", período 14.

## Como usar
- **Stop pela volatilidade**: colocar o stop a 1–1,5 ATR além do nível técnico evita stops dentro do ruído.
- **Alvos realistas**: um alvo de 5 ATR em um day trade é ambicioso.
- **Tamanho de posição**: ATR alto = stop mais largo = posição menor para o mesmo risco.
- **Filtro**: ATR muito baixo pode indicar mercado parado.

> [!exemplo] Ilustrativo: suporte em 100, ATR(14) de 1,2. Stop em 100 − 1,2 = 98,8. Com risco de 20 USDT: quantidade = 20 ÷ (entrada − 98,8).

## Limitações
- Atrasado e sem direção.
- Muda com o timeframe: ATR do 5m e do diário são números completamente diferentes.
@summary
- ATR = amplitude média dos candles, sem direção.
- Stop a 1–1,5 ATR além do nível; alvos e posição calibrados pela volatilidade.
- Depende do timeframe.
@glossary
ATR: média do true range, medida de volatilidade.
True range: maior amplitude do candle considerando o fechamento anterior.
@quiz
? Para que o ATR é mais usado na gestão de risco?
- (x) Para definir a distância do stop de acordo com a volatilidade :: Evita stops dentro do ruído.
- ( ) Para indicar a direção da tendência :: Ele não tem direção.
- ( ) Para calcular o funding :: Não tem relação.
= ATR ajusta stop e tamanho à volatilidade.
? [tf] ATR alto significa que o preço vai subir.
- ( ) Verdadeiro :: ATR não tem direção.
- (x) Falso :: Significa apenas candles maiores.
= Volatilidade ≠ direção.

@@lesson m04-l23-fibonacci
title: Fibonacci
minutes: 9
objective: Traçar retrações e extensões de Fibonacci e usá-las como confluência.
lab: estrategia
@body
## O que é
Ferramenta que marca níveis percentuais de um movimento: **23,6%, 38,2%, 50%, 61,8% e 78,6%** de retração, e **127,2% e 161,8%** de extensão. Os números vêm da sequência de Fibonacci (o 50% não vem, mas é usado por tradição).

## Como traçar
- Em alta: do **fundo** (início do impulso) ao **topo** (fim do impulso). Os níveis de retração aparecem abaixo do topo.
- Em baixa: do topo ao fundo.

::chart fibonacci

## Como interpretar
- **Zona 50%–61,8%** ("zona de ouro"): região comum de fim de correção em tendências saudáveis.
- Retrações rasas (23,6%–38,2%): tendência forte.
- Retrações profundas (78,6%+): tendência enfraquecida.
- Extensões 127,2%/161,8%: possíveis alvos.

## Limitações
- O resultado depende de **quais** topo e fundo você escolhe — subjetivo.
- Fibonacci sozinho não tem vantagem comprovada; vale como **confluência** com suporte, média ou bloco de ordens.
@summary
- Retrações 38,2–61,8% são as mais observadas; extensões para alvos.
- Traçar do início ao fim do impulso.
- Use como confluência, não como sinal isolado.
@glossary
Retração de Fibonacci: níveis percentuais de correção de um movimento.
Extensão de Fibonacci: níveis além do movimento, usados como alvos.
Zona de ouro: região entre 50% e 61,8% de retração.
@quiz
? Como traçar a retração de Fibonacci em uma tendência de alta?
- (x) Do fundo ao topo do impulso :: Os níveis aparecem como possíveis fins de correção.
- ( ) Do topo ao fundo :: Isso é para tendência de baixa.
- ( ) Entre dois candles quaisquer :: Precisa de um impulso claro.
= Impulso de alta: fundo → topo.
? [tf] Fibonacci é mais confiável quando coincide com outros níveis técnicos.
- (x) Verdadeiro :: Confluência aumenta a relevância da região.
- ( ) Falso :: Sozinho, ele é subjetivo.
= Fibonacci é ferramenta de confluência.

@@exam
? [chart] Qual é a tendência mostrada?
- (x) Alta: topos e fundos ascendentes :: Estrutura de HH e HL.
- ( ) Baixa :: Os fundos estão subindo.
- ( ) Lateral :: Há progressão clara de topos e fundos.
= Leia a sequência de topos e fundos.
~ chart trend-up
? Qual é a melhor forma de marcar um suporte?
- (x) Como uma zona, considerando corpos e pavios dos toques :: O preço não reage no mesmo centavo.
- ( ) Como uma linha exata no menor preço :: Linhas exatas falham com frequência.
- ( ) Não marcar, só usar indicadores :: Níveis são a base da análise.
= Zonas representam melhor a demanda.
? O que é um falso rompimento?
- (x) O preço passa do nível e volta a fechar dentro dele :: O rompimento não se sustentou.
- ( ) Um rompimento com volume alto :: Volume alto tende a confirmar.
- ( ) Um reteste bem-sucedido :: Reteste confirma o rompimento.
= Fakeout: passa e volta.
? RSI 14 abaixo de 30 indica:
- (x) Sobrevenda: queda rápida recente :: Não é sinal de compra isolado.
- ( ) Compra obrigatória :: Em tendência de baixa pode continuar.
- ( ) Volume baixo :: RSI não mede volume.
= Sobrevenda descreve o passado recente.
? [chart] Preço faz topo mais alto e o RSI faz topo mais baixo. Como interpretar?
- (x) Divergência de baixa: alerta de perda de força :: Confirme com estrutura.
- ( ) Confirmação de alta forte :: O indicador não acompanhou.
- ( ) Sinal de compra :: Indica o contrário.
= Divergência é alerta.
~ chart rsi-divergence
? Qual afirmação sobre a EMA 200 é correta?
- (x) É usada principalmente como filtro de tendência de longo prazo :: Contexto, não gatilho.
- ( ) Garante suporte em todos os toques :: Nada garante.
- ( ) É a média mais rápida :: É uma das mais lentas.
= EMA 200 = direção de longo prazo.
? [calc] Suporte em 50, ATR 0,8. Um stop a 1 ATR abaixo do suporte fica em:
- (x) 49,2 :: 50 − 0,8.
- ( ) 50,8 :: Isso fica acima do suporte.
- ( ) 49,92 :: Isso seria 0,1 ATR.
= Stop além do nível com folga de volatilidade.
? O squeeze das Bandas de Bollinger indica:
- (x) Volatilidade comprimida, sem direção definida :: Prepare cenários para os dois lados.
- ( ) Alta iminente :: Não indica direção.
- ( ) Que a tendência acabou :: Não necessariamente.
= Squeeze = energia acumulada.
? Preço acima da VWAP diária indica:
- (x) Viés comprador intradiário :: Compradores do dia em lucro médio.
- ( ) Tendência de longo prazo de alta :: VWAP diária é intradiária.
- ( ) Volume zero :: A VWAP usa volume.
= VWAP é referência do dia.
? Numa alta, o preço perde o último fundo mais alto (HL) com fechamento. Isso indica:
- (x) Primeiro sinal de quebra da estrutura de alta :: A sequência de fundos ascendentes foi interrompida.
- ( ) Continuação da alta :: Continuação seria um novo HH.
- ( ) Nada :: É um evento estrutural importante.
= Perder o HL = alerta de mudança.
? Por que um rompimento a favor da tendência maior tende a ser mais confiável?
- (x) Porque está alinhado com o fluxo dominante do timeframe de contexto :: Mais participantes do mesmo lado.
- ( ) Porque nunca falha :: Todos podem falhar.
- ( ) Porque tem menos taxas :: Taxas não mudam.
= Contexto aumenta a probabilidade, não dá certeza.
? [tf] Indicadores técnicos garantem o resultado quando usados juntos.
- ( ) Verdadeiro :: Confluência aumenta a probabilidade, não garante.
- (x) Falso :: Nenhuma combinação garante resultado.
= Sempre com stop e gestão de risco.
? Qual é a zona de retração de Fibonacci mais observada para fim de correções?
- (x) 50% a 61,8% :: A chamada zona de ouro.
- ( ) 0% a 10% :: Isso é praticamente sem correção.
- ( ) 161,8% :: Isso é extensão.
= Retrações moderadas em tendências saudáveis.
? Uma alta acompanhada de volume cada vez menor sugere:
- (x) Enfraquecimento do movimento :: Menos participação.
- ( ) Força crescente :: Força vem com volume crescente.
- ( ) Rompimento garantido :: Nada garante.
= Volume mede convicção.
? Onde fica o stop de um LONG no reteste de uma resistência rompida?
- (x) Abaixo da zona retestada :: Voltar para dentro invalida o rompimento.
- ( ) Acima da resistência :: Isso seria para SHORT.
- ( ) Em qualquer lugar :: O stop tem lugar técnico.
= Stop do outro lado do nível.
? [chart] Um pavio acima da resistência com fechamento abaixo dela sugere:
- (x) Possível falso rompimento :: Recusa acima do nível.
- ( ) Rompimento confirmado :: Precisaria fechar acima.
- ( ) Divergência de RSI :: Não há RSI nesta leitura.
= Pavio além + fechamento dentro = recusa.
~ chart false-breakout
