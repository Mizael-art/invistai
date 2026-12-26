@@module m08-ecossistema
code: Módulo 08
title: Trading Avançado e Ecossistema TRADEON
subtitle: Plano, multi-timeframe, backtest, forward test, IA e o acompanhamento correto das Calls VIP.
level: avancado
pass_pct: 70
exam_size: 15
completion: Concluir todas as aulas, o tutorial de Calls VIP no simulador e atingir 70% na avaliação.
objective: Validar uma estratégia com backtest e forward test antes de usar dinheiro real.
objective: Usar a TRADEON AI e o Achador como ferramentas de análise, não como ordens.
objective: Ler uma Call VIP (entrada, stop, TP1–TP4), dimensionar a posição e acompanhá-la.
objective: Entender os riscos de automação, DCA e Martingale.
@description
Este módulo junta tudo: plano, validação e as ferramentas do TRADEON. **Acompanhar uma Call VIP não significa copiar automaticamente nem garante resultado.** Calls são operações de alto risco, publicadas manualmente pela equipe, com histórico registrado — e cada pessoa é responsável por decidir se, quanto e onde operar, respeitando as regras da sua residência (Módulo 02, aula 2).
@videos
- Pesquisa direcionada: backtest e forward test explicação | YouTube (pesquisa) | https://www.youtube.com/results?search_query=backtest+forward+test+estrat%C3%A9gia+trading+explica%C3%A7%C3%A3o | Vídeos complementares. | |
- Pesquisa direcionada: martingale riscos trading | YouTube (pesquisa) | https://www.youtube.com/results?search_query=martingale+riscos+trading | Vídeos complementares. | |

@@lesson m08-l01-plano
title: Construindo um plano de trading
minutes: 7
objective: Transformar o plano operacional em um documento vivo com metas de processo.
@body
## Do plano operacional ao plano de trading
No Módulo 07 você escreveu as regras. O **plano de trading** acrescenta:
- **Metas de processo** (não de lucro): "seguir o checklist em 95% das operações", "não ultrapassar o limite diário".
- **Fases**: simulação → valor pequeno → valor planejado, com critérios objetivos para subir de fase.
- **Revisão**: quando e como revisar regras (ex.: a cada 50 operações).

## Critérios de fase (exemplo)
| Fase | Para avançar |
|---|---|
| 1. Simulação (Lab, simulador) | 100+ operações, expectativa > 0 com custos, disciplina ≥ 90% |
| 2. Valor mínimo real | 50+ operações com resultado coerente com a fase 1 |
| 3. Valor planejado | manter limites e disciplina |

> [!atencao] Metas de "X% ao mês" levam a forçar operações. Meta boa é de comportamento.
@summary
- Plano de trading = regras + metas de processo + fases + revisão.
- Avance de fase por critérios, não por ansiedade.
@glossary
Meta de processo: meta sobre comportamento (seguir regras), não sobre lucro.
@quiz
? Qual é uma boa meta para um trader iniciante?
- (x) Seguir o checklist em 95% das operações :: Meta de processo.
- ( ) Ganhar 20% ao mês :: Meta de resultado incentiva forçar operações.
- ( ) Operar todos os dias :: Leva ao overtrading.
= Processo antes de resultado.
? [tf] Passar da simulação para dinheiro real deve depender de critérios objetivos.
- (x) Verdadeiro :: Amostra, expectativa e disciplina.
- ( ) Falso :: Sem critérios, a decisão vira emocional.
= Fases com critérios.

@@lesson m08-l02-mtf
title: Análise multi-timeframe
minutes: 7
objective: Aplicar o top-down de forma consistente.
@body
## Três camadas
1. **Alto (diário/4h)**: direção e grandes zonas.
2. **Médio (1h)**: zona de operação e estrutura recente.
3. **Baixo (15m/5m)**: gatilho e stop curto.

## Regras de convivência
- Opere a favor do timeframe alto.
- Se o médio contradiz o alto, **aguarde**.
- O baixo nunca muda a direção, só a precisão.

## Erro comum
Descer de timeframe até encontrar um sinal que confirme o que você quer. Isso é **viés de confirmação**.
@summary
- Alto = direção; médio = zona; baixo = gatilho.
- Conflito = aguardar.
- Não procure o timeframe que confirma o seu desejo.
@glossary
Viés de confirmação: buscar apenas informações que confirmam o que já se acredita.
@quiz
? O que o timeframe baixo NÃO deve fazer?
- (x) Mudar a direção definida pelo timeframe alto :: Ele só refina a entrada.
- ( ) Dar o gatilho de entrada :: Essa é a função dele.
- ( ) Permitir stop mais curto :: É uma vantagem dele.
= Hierarquia de timeframes.
? [tf] Trocar de timeframe até achar o sinal desejado é uma boa prática.
- ( ) Verdadeiro :: É viés de confirmação.
- (x) Falso :: Defina os timeframes antes.
= Regras fixas evitam o viés.

@@lesson m08-l03-confluencias-avancadas
title: Confluências avançadas
minutes: 6
objective: Combinar contexto, liquidez, zona, fluxo e tempo.
@body
## Cinco dimensões
| Dimensão | Pergunta |
|---|---|
| Contexto | A tendência do timeframe alto está a favor? |
| Liquidez | Houve varredura do lado oposto? Onde está o alvo? |
| Zona | Estou em OB/FVG/suporte, em discount (compra)? |
| Fluxo | Volume, CVD e open interest confirmam? (o TRADEON Radar mostra CVD e OI) |
| Tempo | Estou em horário de liquidez? Há notícia macro? |

Exija **um mínimo** (ex.: 4 de 5) e não invente dimensões no meio do trade.
@summary
- Contexto, liquidez, zona, fluxo e tempo.
- Mínimo definido antes; sem improviso.
@glossary
CVD: volume delta acumulado, diferença entre volume comprador e vendedor agressivo.
Open interest: total de contratos em aberto em um derivativo.
@quiz
? Qual dimensão responde "há notícia macro relevante agora?"
- (x) Tempo :: Horário e eventos.
- ( ) Zona :: Fala do local no gráfico.
- ( ) Liquidez :: Fala das ordens acumuladas.
= O horário também é confluência.
? [tf] Definir o mínimo de confluências antes da operação reduz decisões impulsivas.
- (x) Verdadeiro :: O critério já está decidido.
- ( ) Falso :: É justamente o objetivo.
= Regra antes, execução depois.

@@lesson m08-l04-backtest
title: Backtesting
minutes: 9
objective: Fazer um backtest honesto, sem vieses.
@body
## O que é
**Backtest** é aplicar regras objetivas a dados **passados** para estimar como a estratégia teria se comportado.

## Regras de um backtest honesto
1. **Regras escritas antes** de olhar os resultados.
2. **Sem olhar o futuro** (*lookahead*): cada decisão usa só os candles já fechados.
3. **Custos incluídos**: taxa, spread, slippage, funding.
4. **Regra conservadora** quando stop e alvo cabem no mesmo candle: considere o stop.
5. **Amostra grande** e períodos diferentes (alta, baixa, lateral).
6. **Separar dados**: ajuste em uma parte e teste em outra que você não usou (*out-of-sample*).

## Os vieses que mais enganam
- **Sobreajuste**: mexer nos parâmetros até o passado ficar lindo.
- **Viés de sobrevivência**: testar só moedas que existem hoje.
- **Viés retrospectivo**: "eu teria visto esse OB".

> [!dica] O TRADEON Radar (app de desktop VIP) faz backtests candle a candle com walk-forward e período reservado (*holdout*) — e mostra quando uma estratégia **não** passou na validação.
@summary
- Backtest = regras objetivas em dados passados.
- Sem lookahead, com custos, regra conservadora, amostra grande e fora da amostra.
- Cuidado com sobreajuste, sobrevivência e viés retrospectivo.
@glossary
Backtest: teste de uma estratégia em dados passados.
Lookahead: uso indevido de informação futura no teste.
Out-of-sample: dados não usados para ajustar a estratégia.
Walk-forward: ajustar em uma janela e testar na seguinte, repetidamente.
@quiz
? Qual destes erros invalida um backtest?
- (x) Usar informação de candles que ainda não tinham fechado :: Lookahead.
- ( ) Incluir taxas :: É obrigatório.
- ( ) Testar em períodos de alta e de baixa :: É recomendado.
= Sem olhar o futuro.
? [tf] Ajustar parâmetros até o backtest ficar perfeito aumenta a confiança no resultado futuro.
- ( ) Verdadeiro :: É sobreajuste.
- (x) Falso :: Tende a piorar o resultado fora da amostra.
= Robustez > perfeição.

@@lesson m08-l05-forward
title: Forward testing
minutes: 6
objective: Validar a estratégia em tempo real antes do dinheiro real.
@body
## O teste que o passado não faz
**Forward test** é seguir as regras **em tempo real**, registrando cada sinal, sem saber o futuro. Pode ser em simulação (paper trading, Trading Lab, conta demo) ou com valor mínimo.

## O que ele revela
- Se você **consegue executar** as regras (horário, atenção, emoção).
- Se o resultado se parece com o do backtest.
- Custos e slippage reais.

## Quando o forward contradiz o backtest
Se a diferença for grande e persistente, **acredite no forward**: o backtest provavelmente tinha viés.
@summary
- Forward = regras em tempo real, registradas.
- Revela execução, emoção e custos reais.
- Divergência grande = desconfie do backtest.
@glossary
Forward test: teste da estratégia em tempo real, sem conhecer o futuro.
Paper trading: operar em simulação, sem dinheiro real.
@quiz
? O que o forward test revela que o backtest não revela?
- (x) Sua capacidade de executar as regras em tempo real :: Emoção e rotina.
- ( ) O resultado de 10 anos atrás :: Isso é backtest.
- ( ) Garantia de lucro :: Nada garante.
= Execução real.
? [tf] Se o forward test é muito pior que o backtest, o backtest provavelmente tinha viés.
- (x) Verdadeiro :: Lookahead, sobreajuste ou custos subestimados.
- ( ) Falso :: É o sinal mais comum de viés.
= Tempo real é o juiz.

@@lesson m08-l06-diario-pro
title: Diário profissional de trading
minutes: 6
objective: Evoluir o diário para análise por estratégia, horário e emoção.
@body
## Campos avançados
Além do diário básico (Módulo 07):
- **Estratégia/setup** (tag padronizada).
- **Qualidade do setup** (A, B, C) antes de entrar.
- **Horário e sessão**.
- **MFE/MAE**: quanto a operação andou a favor e contra antes de fechar.
- **Erro cometido** (lista fixa: entrou cedo, moveu stop, saiu cedo…).

## Relatórios semanais
- Resultado por setup e por qualidade (A/B/C).
- Resultado por horário.
- Erros mais frequentes.
Muitas vezes você descobre que os setups "C" pagam toda a perda.
@summary
- Tags de setup, qualidade, horário, MFE/MAE e erros.
- Relatórios semanais por setup, horário e erro.
@glossary
MFE: excursão máxima favorável.
MAE: excursão máxima adversa.
@quiz
? O que é MAE?
- (x) Quanto a operação andou contra você antes de fechar :: Excursão adversa máxima.
- ( ) O lucro máximo possível :: Isso é MFE.
- ( ) Uma média móvel :: Não é indicador.
= MAE ajuda a calibrar o stop.
? [tf] Classificar setups em A, B e C pode revelar que os setups fracos geram as perdas.
- (x) Verdadeiro :: É uma das descobertas mais comuns.
- ( ) Falso :: É um uso típico.
= Qualidade importa.

@@lesson m08-l07-avaliar-estrategias
title: Avaliação de estratégias
minutes: 7
objective: Decidir com critérios se uma estratégia é aprovada, reprovada ou precisa de mais dados.
@body
## Critérios mínimos (exemplo)
- Amostra: **≥ 100 operações** (e de mais de um regime de mercado).
- Expectativa **positiva depois dos custos**.
- Fator de lucro **> 1,2** com custos.
- **Fora da amostra** coerente com dentro da amostra.
- Resiste a **custos dobrados** (teste de estresse).
- Drawdown máximo **aceitável** para você.

## Três resultados possíveis
1. **Aprovada**: passa em tudo → forward test.
2. **Reprovada**: falha → descarte ou reformule (sem "ajustar até passar").
3. **Inconclusiva**: amostra insuficiente → mais dados.

> [!atencao] Nunca aprove uma estratégia só por lucro bruto ou taxa de acerto alta.
@summary
- Amostra, expectativa líquida, fator de lucro, fora da amostra, estresse e drawdown.
- Aprovada, reprovada ou inconclusiva.
@glossary
Teste de estresse: repetir o teste com custos ou condições piores.
@quiz
? Qual critério NÃO basta para aprovar uma estratégia?
- (x) Taxa de acerto alta :: Pode ter perdas grandes que anulam os ganhos.
- ( ) Expectativa positiva depois dos custos :: É critério central.
- ( ) Resultado fora da amostra coerente :: É critério central.
= Acerto sozinho engana.
? [tf] Resistir a custos dobrados é um bom sinal de robustez.
- (x) Verdadeiro :: Mostra margem de segurança.
- ( ) Falso :: É um teste de estresse clássico.
= Robustez antes de dinheiro.

@@lesson m08-l08-historico
title: Como analisar o histórico de operações
minutes: 6
objective: Ler o histórico (seu ou das Calls VIP) de forma crítica.
@body
## Perguntas que todo histórico precisa responder
1. **Quantas** operações? Amostra suficiente?
2. **Quais critérios** de resultado? (bruto ou líquido; sobre margem ou capital; parciais consideradas?)
3. Há **canceladas** ou **excluídas**? Por quê?
4. Qual o **pior período** (drawdown)?
5. O resultado é **consistente** ao longo do tempo ou vem de poucas operações?

## Aplicando às Calls VIP
A aba **Resultados** das Calls VIP mostra a quantidade de calls, encerradas, positivas, alvos e stops atingidos, resultado médio bruto e líquido (quando os custos foram informados) e o desempenho por mês. Os critérios estão escritos na página: só entram calls **encerradas** com preço de saída registrado; o resultado é calculado **sobre a margem** (com alavancagem); **saídas parciais não são consideradas**.

> [!risco] Resultado sobre margem com alavancagem não é o resultado sobre o seu capital. Um +40% sobre a margem pode ser +2% sobre a conta — ou um prejuízo grande, se o tamanho estiver errado.
@summary
- Amostra, critérios, exclusões, drawdown e consistência.
- Calls VIP: critérios publicados na aba Resultados.
- Resultado sobre margem ≠ resultado sobre capital.
@glossary
Critério de resultado: regra que define como o resultado de cada operação é calculado.
@quiz
? Por que é importante saber se o resultado é "sobre a margem"?
- (x) Porque com alavancagem ele é muito maior que o efeito sobre o capital total :: Pode enganar.
- ( ) Porque é sempre igual ao capital :: Não é.
- ( ) Porque não inclui alavancagem :: Inclui.
= Converta para o seu capital e risco.
? [tf] Um histórico com poucas operações é suficiente para tirar conclusões firmes.
- ( ) Verdadeiro :: Amostra pequena engana.
- (x) Falso :: Busque amostra e consistência.
= Estatística pede volume.

@@lesson m08-l09-ia
title: Como utilizar ferramentas de inteligência artificial
minutes: 6
objective: Usar IA como assistente de análise, com senso crítico.
@body
## O que a IA faz bem
- Resumir muita informação (notícias, indicadores, vários ativos).
- Explicar conceitos e organizar um raciocínio.
- Montar uma triagem inicial para você aprofundar.

## O que a IA não faz
- **Prever o futuro**.
- Garantir que um dado está correto (pode errar ou "inventar").
- Conhecer o **seu** risco, capital e plano, a menos que você informe — e mesmo assim a decisão é sua.

## Boas práticas
1. Peça **fontes e dados** usados.
2. Peça o **cenário contrário** e a **invalidação**.
3. Confira os níveis no gráfico antes de qualquer decisão.
4. Nunca entre só porque "a IA disse".
@summary
- IA resume, explica e faz triagem.
- Não prevê o futuro e pode errar.
- Peça fontes, cenário contrário e invalidação; confira no gráfico.
@glossary
Alucinação (IA): resposta com informação inventada ou incorreta.
@quiz
? Qual é o uso correto da IA na análise?
- (x) Assistente para resumir, explicar e triar, com conferência no gráfico :: Ferramenta, não oráculo.
- ( ) Executar entradas sem conferir :: A decisão é sua.
- ( ) Garantir lucro :: Não existe.
= IA apoia; você decide.
? [tf] Pedir à IA o cenário contrário e a invalidação melhora a análise.
- (x) Verdadeiro :: Combate o viés de confirmação.
- ( ) Falso :: É uma boa prática.
= Sempre pergunte "e se eu estiver errado?".

@@lesson m08-l10-tradeon-ai
title: Como utilizar a TRADEON AI
minutes: 6
objective: Conhecer os recursos da TRADEON AI e usá-los no processo de análise.
@body
## Onde fica
Menu **TRADEON AI**. No plano Free há um limite de mensagens; nos planos PRO e MAX, mensagens ilimitadas (política de uso justo).

## O que você pode pedir
- "Analise o BTC agora" — análise com viés (alta, baixa, aguardar ou dados insuficientes), pontos a favor e contra, riscos, níveis técnicos, invalidação e alvo.
- "Quais as melhores moedas no momento?" — triagem técnica em 1h e 4h.
- "Como está o mercado hoje?" — panorama com notícias consultadas.
- Explicações de conceitos ("o que é um FVG?").

## Recursos
- **Salvar análise** para revisar depois.
- **Conversas** organizadas por histórico.
- Fontes e notícias consultadas aparecem na resposta.

> [!atencao] Toda resposta traz o aviso: conteúdo educacional gerado por IA a partir de dados de mercado, **não é recomendação de investimento**.
@summary
- TRADEON AI: análises, triagem, panorama e explicações.
- Salve análises e confira fontes.
- Conteúdo educacional, não recomendação.
@glossary
Triagem técnica: filtro de vários ativos por critérios técnicos.
@quiz
? Quais elementos a análise da TRADEON AI costuma trazer?
- (x) Viés, pontos a favor e contra, riscos, níveis, invalidação e alvo :: Estrutura completa.
- ( ) Garantia de resultado :: Não existe.
- ( ) Ordem automática na corretora :: A IA não envia ordens.
= Use a estrutura para conferir no gráfico.
? [tf] A TRADEON AI envia ordens para a sua corretora.
- ( ) Verdadeiro :: Ela não executa ordens.
- (x) Falso :: Ela analisa; a decisão e a execução são suas.
= Análise ≠ execução.

@@lesson m08-l11-interpretar-ia
title: Como interpretar análises da IA
minutes: 6
objective: Transformar a resposta da IA em um plano verificável — ou em "não operar".
@body
## Roteiro de leitura
1. **Viés**: alta, baixa, aguardar ou dados insuficientes. "Aguardar" é uma resposta válida.
2. **Pontos a favor e contra**: quantos contra existem? Algum é decisivo?
3. **Níveis**: confira cada um no gráfico. Batem com suportes/resistências que você vê?
4. **Invalidação**: ela é um bom lugar para o stop? Com folga?
5. **Alvo**: o R:R até o alvo atende ao seu plano?
6. **Confiança e dados**: a resposta se baseou em quê? Os dados são recentes?

## Resultado do roteiro
- Tudo confere e atende ao plano → vira um **setup candidato** (ainda sujeito ao seu gatilho).
- Algo não confere → **não operar**.
@summary
- Leia viés, prós/contras, níveis, invalidação, alvo e dados.
- Confira no gráfico; se não fechar com o plano, não opere.
@glossary
Setup candidato: oportunidade que ainda depende do seu gatilho e checklist.
@quiz
? A IA indicou "aguardar". Como interpretar?
- (x) Como uma resposta válida: não há setup claro agora :: Não operar também é posição.
- ( ) Como erro da IA :: Pode ser a melhor resposta.
- ( ) Como sinal de compra :: Não é.
= Aguardar protege capital.
? [tf] Os níveis indicados pela IA devem ser conferidos no gráfico antes de qualquer decisão.
- (x) Verdadeiro :: A IA pode errar.
- ( ) Falso :: Conferir é obrigatório.
= Confie, mas verifique.

@@lesson m08-l12-acompanhar-calls
title: Como acompanhar Calls VIP
minutes: 7
objective: Navegar pela aba Calls VIP e entender o que cada parte mostra.
@body
## Onde fica e quem acessa
**VIP → Calls VIP** (ou menu Calls). Exclusivo dos planos **PRO** e **MAX**. Quando uma call é publicada, assinantes recebem **notificação** no app (e no celular, se as notificações push estiverem ativas).

## As três abas
| Aba | O que mostra |
|---|---|
| **Ativas** | calls em andamento: ativo, direção, entrada, stop, TP1–TP4, alavancagem sugerida, situação |
| **Histórico** | calls encerradas ou canceladas, com o que foi atingido |
| **Resultados** | estatísticas: publicadas, encerradas, positivas, alvos, stops, resultado médio bruto/líquido, por mês |

Filtros: ativo, mercado (cripto spot, cripto futuros, forex, ações) e período.

## A página de cada call
Ao abrir uma call você vê os **níveis** com o percentual de distância, o **R/R** de cada alvo, o responsável técnico, a data de publicação e a **linha do tempo** (publicada, alvo atingido, stop, editada, encerrada).

::fig call-card

> [!atencao] As calls são publicadas **manualmente** pela equipe. Elas **não** são copiadas automaticamente para a sua conta e **não** garantem resultado.
@summary
- Calls VIP: PRO e MAX; notificação a cada nova call.
- Abas Ativas, Histórico e Resultados, com filtros.
- Página da call: níveis, R/R, responsável e linha do tempo.
@glossary
Call: operação publicada com ativo, direção, entrada, stop e alvos.
@quiz
? Onde você encontra a taxa de calls positivas e o resultado médio?
- (x) Na aba Resultados :: Estatísticas com critérios publicados.
- ( ) Na aba Ativas :: Mostra calls em andamento.
- ( ) No perfil :: Não fica lá.
= Resultados = estatísticas.
? [tf] As Calls VIP são copiadas automaticamente para a conta do assinante.
- ( ) Verdadeiro :: Não há cópia automática.
- (x) Falso :: Cada assinante decide e executa por conta própria.
= Acompanhar ≠ copiar automaticamente.

@@lesson m08-l13-interpretar-call
title: Como interpretar uma call
minutes: 8
objective: Ler LONG/SHORT, entrada, stop e TP1–TP4 e calcular o R/R.
lab: risco
@body
## A anatomia de uma call (exemplo ilustrativo)
| Campo | Valor | Leitura |
|---|---|---|
| Ativo | BTCUSDT | contrato perpétuo linear em USDT |
| Mercado | Cripto (futuros) | derivativo |
| Direção | **LONG** | ganha com a alta |
| Entrada | 60.000 | preço de referência para abrir |
| Stop | 58.800 | −2,0% da entrada |
| TP1 | 61.500 | +2,5% (R/R 1,25) |
| TP2 | 62.700 | +4,5% (R/R 2,25) |
| TP3 | 64.000 | +6,7% (R/R 3,33) |
| TP4 | 66.000 | +10% (R/R 5) |
| Alavancagem | 5× | sugestão; não muda o risco se a quantidade for calculada pelo stop |

::chart call-example

## LONG e SHORT
- **LONG**: stop **abaixo** da entrada; TPs **acima**, em ordem crescente.
- **SHORT**: stop **acima**; TPs **abaixo**, em ordem decrescente.
O sistema do TRADEON só aceita calls com níveis coerentes (ex.: LONG exige stop < entrada < TP1 < TP2…).

## R/R de cada alvo
R/R = distância até o alvo ÷ distância até o stop. No exemplo: TP2 → 2.700 ÷ 1.200 = 2,25.

## O que a call NÃO diz
- **Quanto você deve arriscar** — isso vem do seu plano (Módulo 07).
- **Se você deve entrar** se o preço já passou muito da entrada.
@summary
- Call = ativo, mercado, direção, entrada, stop, TP1–TP4 e alavancagem sugerida.
- LONG: stop abaixo, alvos acima. SHORT: o inverso.
- R/R por alvo; o tamanho vem do seu risco.
@glossary
TP1–TP4: alvos parciais em ordem de distância.
Alavancagem sugerida: referência da call; não define o seu risco.
@quiz
? [calc] Call LONG: entrada 2.000, stop 1.950, TP2 2.150. R/R até o TP2:
- (x) 3 :: 150 ÷ 50.
- ( ) 1,5 :: Conta errada.
- ( ) 0,33 :: Invertido.
= Distância ao alvo ÷ distância ao stop.
? Em uma call SHORT, como ficam os alvos?
- (x) Abaixo da entrada, do TP1 ao TP4 cada vez mais baixos :: SHORT lucra na queda.
- ( ) Acima da entrada :: Ali fica o stop.
- ( ) Iguais ao stop :: Não faz sentido.
= SHORT: stop acima, alvos abaixo.

@@lesson m08-l14-entrada-stop-alvos
title: Como identificar entrada, stop e alvos
minutes: 6
objective: Decidir o que fazer quando o preço atual está longe da entrada da call.
lab: risco
@body
## Entrada é referência, não ordem
Quando você vê a call, o preço pode estar:
1. **Na entrada ou muito perto**: o plano está válido como publicado.
2. **Antes da entrada** (ainda não chegou): use **ordem limitada** na entrada.
3. **Já andou a favor**: entrar agora **piora o R/R**. Recalcule com o seu preço; se o R/R até o alvo escolhido ficar abaixo do seu mínimo, **não entre**.
4. **Já atingiu o stop ou o TP1**: a call perdeu a validade para novas entradas.

## Exemplo ilustrativo
Call LONG: entrada 100, stop 96, TP2 110. Preço atual: 104.
- R/R original até TP2: 10 ÷ 4 = 2,5.
- R/R entrando em 104: 6 ÷ 8 = **0,75** → abaixo do mínimo → não entrar.

## O stop é obrigatório
Mesmo acompanhando uma call, **o stop entra na ordem** antes de confirmar. "Vou ver se volta" não é gestão.
@summary
- Entrada é referência; recalcule o R/R com o seu preço.
- Preço longe a favor → R/R ruim → não entre.
- Stop sempre configurado.
@glossary
Validade da call: período em que as condições publicadas ainda fazem sentido para novas entradas.
@quiz
? [calc] Call LONG: entrada 50, stop 48, TP2 56. Preço atual 53. R/R entrando agora até TP2:
- (x) 0,6 :: (56 − 53) ÷ (53 − 48) = 3 ÷ 5.
- ( ) 3 :: Esse é o R/R original.
- ( ) 1,5 :: Conta errada.
= Entrar atrasado piora o R/R.
? [tf] Se o preço já passou do TP1, ainda é uma boa ideia abrir a posição.
- ( ) Verdadeiro :: O R/R restante costuma ser ruim.
- (x) Falso :: A call perdeu a validade para novas entradas.
= Respeite o plano publicado.

@@lesson m08-l15-executar-call
title: Como executar manualmente uma call (tutorial)
minutes: 12
objective: Dimensionar a posição e montar a ordem completa — no simulador da Academy.
lab: risco
@intro
Este tutorial usa o **Simulador** da Academy. Em uma corretora real, siga o mesmo raciocínio **apenas** se você estiver legalmente habilitado a operar aquele produto na sua região. Residentes no Brasil não têm acesso a derivativos na Bybit desde 2026.
@body
## 1. Acesse a aba Calls VIP e escolha uma call ativa
Confira: ativo, direção, mercado, se o preço está perto da entrada e a linha do tempo (nada atingido ainda).

## 2. Calcule a quantidade
Use a **calculadora de risco**:
- Capital: o seu capital de trading.
- Risco: ex.: 1%.
- Entrada e stop: os da call (ou o seu preço real de entrada).
- Resultado: **quantidade** e **margem** para a alavancagem escolhida.

::tool risk-calc

> [!exemplo] Ilustrativo: capital 1.500 USDT, risco 1% (15 USDT), entrada 60.000, stop 58.800 (1.200). Quantidade = 0,0125 BTC. Nocional 750 USDT. Com 5×, margem 150 USDT.

## 3. Configure a ordem (esquema)
::fig order-panel

1. Contrato certo (ex.: BTCUSDT perpétuo) e **margem isolada**.
2. Alavancagem: a da call ou menor; confira a **liquidação depois do stop**.
3. Lado: **LONG = Comprar**; **SHORT = Vender**.
4. Tipo: **Limitada** na entrada (ou a mercado, se o preço está na entrada e o R/R continua ok).
5. Quantidade: a calculada.
6. **Stop loss**: o da call (Stop Market, Reduce Only).
7. **Take profit**: escolha a gestão (ex.: 50% no TP1, 25% no TP2, 25% no TP3).
8. Revise o resumo e confirme.

## 4. Acompanhe a operação
- Na TRADEON, a linha do tempo da call mostra **alvo atingido**, **stop** e **atualizações** da equipe.
- Na sua conta, acompanhe a posição, o stop e os alvos ativos.
- Regra comum (escolha sua, defina antes): após o TP1, mover o stop para a entrada.

## 5. Encerre manualmente quando necessário
- Se a equipe publicar **encerramento** ou **atualização**, avalie conforme o seu plano.
- Feche com o botão **Fechar** da posição ou com ordem **Reduce Only**.
- Confira se não ficaram ordens pendentes.

## 6. Registre no diário
Call, seu preço de entrada, tamanho, risco, gestão escolhida e resultado em R.
@summary
- Call ativa → quantidade pela calculadora → ordem completa com stop e alvos → acompanhar → encerrar → registrar.
- Pratique no simulador; opere real só onde estiver habilitado.
@glossary
Gestão por parciais: realizar partes da posição em alvos diferentes.
@exercises
? No simulador, execute a call ilustrativa da aula com capital fictício de 1.500 USDT e risco de 1%. Qual a margem com 5×?
> Quantidade 0,0125 BTC; nocional 750 USDT; margem 150 USDT.
@quiz
? [calc] Capital 1.000, risco 1%, call LONG entrada 25, stop 24. Quantidade:
- (x) 10 unidades :: 10 ÷ 1.
- ( ) 40 unidades :: Usa o capital, não o risco.
- ( ) 1 unidade :: Conta errada.
= Risco ÷ distância do stop.
? Qual é a configuração correta do stop ao seguir uma call?
- (x) Stop Market com Reduce Only, no nível da call :: Execução e proteção.
- ( ) Sem stop, acompanhando a tela :: Proibido no plano.
- ( ) Stop Limit sem Reduce Only :: Pode não executar e inverter a posição.
= Proteção primeiro.

@@lesson m08-l16-acompanhar-resultado
title: Como acompanhar o resultado
minutes: 6
objective: Medir o seu resultado com calls em R e sobre o capital.
@body
## Seu resultado não é o resultado da call
O resultado publicado da call usa **o preço de saída registrado e a alavancagem**, sem parciais. O seu depende de:
- Seu **preço de entrada** real.
- Seu **tamanho** (risco).
- Sua **gestão** (parciais, breakeven).
- **Taxas** e funding.

## Como medir
- **Em R**: resultado ÷ risco inicial. Permite comparar calls diferentes.
- **Sobre o capital**: resultado ÷ capital de trading.
- **Mensal**: some os R e veja o drawdown do mês.

> [!exemplo] Ilustrativo: risco 15 USDT; saída parcial em TP1 (+1,25R em 50%) e stop no zero no restante → resultado ≈ +0,63R ≈ +9,4 USDT (antes das taxas). A página da call pode mostrar outro número, porque não considera parciais.
@summary
- Seu resultado depende de entrada, tamanho, gestão e custos.
- Meça em R e sobre o capital.
@glossary
Resultado em R: resultado dividido pelo risco inicial.
@quiz
? Por que o seu resultado pode diferir do resultado publicado da call?
- (x) Porque entrada, tamanho, parciais e custos são diferentes :: Cada execução é única.
- ( ) Porque a call está errada :: Os critérios são diferentes.
- ( ) Nunca difere :: Pode diferir.
= Meça o seu próprio resultado.
? [tf] Medir em R permite comparar calls com riscos diferentes.
- (x) Verdadeiro :: Normaliza pelo risco.
- ( ) Falso :: É a vantagem do R.
= R é a régua.

@@lesson m08-l17-carteiras
title: Como utilizar as Carteiras VIP
minutes: 4
objective: Saber o que são as Carteiras VIP e o estado atual do recurso.
@body
## O que são
As **Carteiras VIP** serão carteiras com composição, perfil e histórico, para os planos PRO e MAX. **No momento, o recurso aparece como "Em breve" na área VIP.**

## Como avaliar qualquer carteira (quando estiver disponível)
1. **Objetivo e perfil**: conservador, moderado, arrojado?
2. **Composição**: quais ativos, em que proporção?
3. **Rebalanceamento**: com que frequência e por qual regra?
4. **Histórico**: desde quando, com que critérios de cálculo?
5. **Risco**: maior queda histórica.

> [!atencao] Esta aula será atualizada quando as Carteiras VIP forem lançadas. Nenhuma carteira garante rentabilidade.
@summary
- Carteiras VIP estão em desenvolvimento ("Em breve").
- Avalie objetivo, composição, rebalanceamento, histórico e risco.
@glossary
Rebalanceamento: ajuste periódico da composição da carteira.
@quiz
? Qual é o estado atual das Carteiras VIP?
- (x) Em breve, ainda em desenvolvimento :: Aparece assim na área VIP.
- ( ) Disponíveis para todos :: Não estão.
- ( ) Desativadas para sempre :: Estão em desenvolvimento.
= Informação atual da plataforma.
? [tf] Uma carteira com bom histórico garante rentabilidade futura.
- ( ) Verdadeiro :: Histórico não garante futuro.
- (x) Falso :: Resultados passados não garantem resultados futuros.
= Avalie risco e critérios.

@@lesson m08-l18-bots
title: Introdução aos Trading Bots
minutes: 6
objective: Entender o que um robô faz e o que ele não resolve.
@body
## Regras executadas por software
Um **trading bot** executa regras automaticamente: entra, sai, ajusta ordens. Ele não "pensa": faz exatamente o que foi programado, inclusive erros.

## Vantagens
- Execução sem emoção e sem cansaço.
- Disciplina nas regras.
- Opera horários que você não acompanha.

## O que o robô não resolve
- Uma estratégia sem vantagem continua sem vantagem — só perde mais rápido.
- Falhas de conexão, de API, de lógica.
- Mudanças de regime de mercado.

## No TRADEON
Os **Trading Bots** (DCA e Martingale com limites de risco, plano MAX) aparecem como **"Em breve"**. O TRADEON Radar tem um **bot de scalp somente em modo demo**, sem ordens reais.
@summary
- Bot executa regras sem emoção, mas também sem julgamento.
- Não cria vantagem; amplifica a estratégia que tiver.
- No TRADEON: bots em breve; Radar com bot demo.
@glossary
Trading bot: programa que executa regras de negociação automaticamente.
API: interface que permite a um programa enviar ordens à corretora.
@quiz
? Um robô aplicado a uma estratégia sem vantagem:
- (x) Continua sem vantagem e pode perder mais rápido :: Automação não cria vantagem.
- ( ) Passa a ganhar sempre :: Não existe.
- ( ) Elimina o risco :: Não elimina.
= Automação amplifica, não corrige.
? [tf] Bots eliminam o risco de falhas técnicas.
- ( ) Verdadeiro :: Introduzem riscos técnicos próprios.
- (x) Falso :: Conexão, API e lógica podem falhar.
= Monitore e limite o risco.

@@lesson m08-l19-dca
title: Como funciona DCA
minutes: 6
objective: Entender o DCA como acumulação e como estratégia de bot.
@body
## Dollar Cost Averaging
**DCA** é comprar valores **fixos** em intervalos **regulares** (ex.: 100 reais por semana), independente do preço. O preço médio se suaviza e a decisão emocional de "acertar o fundo" desaparece.

## DCA de acumulação (Spot)
- Indicado para longo prazo, sem alavancagem.
- Funciona melhor em ativos que você quer manter por anos.
- Não protege contra um ativo que cai para sempre.

## DCA em bots de trading
Alguns bots compram mais a cada queda percentual (ex.: a cada −2%) e saem no lucro sobre o preço médio. Isso **se aproxima do Martingale** quando cada compra é maior que a anterior. Com quantidades fixas e **limite total de exposição**, o risco é mais controlado.

> [!risco] DCA em ativo com alavancagem ou sem limite de exposição pode crescer a posição até a liquidação.
@summary
- DCA = valor fixo em intervalos regulares.
- Ótimo para acumulação de longo prazo no Spot.
- Em bots, exija quantidade fixa e limite total de exposição.
@glossary
DCA: aporte fixo em intervalos regulares (Dollar Cost Averaging).
@quiz
? O que caracteriza o DCA de acumulação?
- (x) Comprar valores fixos em intervalos regulares, sem tentar acertar o fundo :: Suaviza o preço médio.
- ( ) Dobrar a compra a cada queda :: Isso é Martingale.
- ( ) Usar alavancagem máxima :: Não faz parte do DCA de acumulação.
= Regularidade e valor fixo.
? [tf] DCA protege contra um ativo que perde valor permanentemente.
- ( ) Verdadeiro :: Comprar mais de algo que só cai aumenta a perda.
- (x) Falso :: Escolha do ativo continua essencial.
= DCA não substitui análise.

@@lesson m08-l20-martingale
title: Como funciona Martingale
minutes: 7
objective: Entender a matemática do Martingale e por que ele é perigoso.
@body
## Dobrar depois de perder
**Martingale** é aumentar (geralmente **dobrar**) a posição após cada perda, esperando que um único ganho recupere tudo.

## A matemática
| Perdas seguidas | Tamanho da próxima | Exposição acumulada |
|---|---|---|
| 0 | 1 | 1 |
| 1 | 2 | 3 |
| 2 | 4 | 7 |
| 3 | 8 | 15 |
| 5 | 32 | 63 |
| 8 | 256 | 511 |

Ganhos pequenos e frequentes; **uma sequência ruim** consome a conta inteira. Em trading, a tendência pode durar muito mais do que o seu capital aguenta.

## Por que parece funcionar
Na maior parte do tempo, ele ganha. O gráfico do saldo sobe suavemente — até o dia em que cai de uma vez. É o perfil "ganha pouco muitas vezes, perde tudo uma vez".

> [!risco] **Martingale pode ampliar rapidamente a exposição.** Se usado em bots, exija número máximo de ordens, exposição total limitada e stop geral. Para iniciantes, a recomendação é não usar.
@summary
- Martingale dobra após perdas.
- Exposição cresce exponencialmente.
- Ganha pouco muitas vezes e pode perder tudo de uma vez.
@glossary
Martingale: aumentar a posição após perdas para recuperar com um único ganho.
Risco de ruína: probabilidade de perder todo o capital.
@quiz
? [calc] Martingale começando com 1 unidade, dobrando a cada perda. Após 4 perdas seguidas, a exposição acumulada (já perdida) é:
- (x) 15 unidades :: 1+2+4+8.
- ( ) 4 unidades :: Ignora o dobro.
- ( ) 16 unidades :: Esse é o tamanho da próxima entrada.
= Crescimento exponencial.
? [tf] Martingale tem risco controlado porque ganha na maioria das vezes.
- ( ) Verdadeiro :: A sequência ruim pode zerar a conta.
- (x) Falso :: Taxa de acerto alta não compensa o risco de ruína.
= Perfil assimétrico perigoso.

@@lesson m08-l21-riscos-automacao
title: Riscos da automação
minutes: 5
objective: Listar os riscos técnicos e de comportamento ao automatizar.
@body
## Riscos técnicos
- Chave de API com permissão de **saque** (nunca habilite).
- Queda de internet, servidor ou corretora.
- Bug de lógica: ordens repetidas, stop não enviado.
- Mudança na API da corretora.

## Riscos de comportamento
- Ligar e esquecer.
- Aumentar o tamanho depois de bons resultados.
- Desligar no pior momento e religar no melhor.

## Boas práticas
1. API **somente leitura** para acompanhar; para operar, sem permissão de saque e com IP restrito.
2. Começar em **demo** ou com valor mínimo.
3. Alertas de erro e revisão diária.
4. Stop geral da conta (limite de perda total).
@summary
- Riscos técnicos: API, conexão, bugs.
- Riscos de comportamento: esquecer, aumentar, intervir mal.
- API sem saque, demo primeiro, alertas e stop geral.
@glossary
Chave de API: credencial que permite a um programa acessar a conta.
API somente leitura: permite ver dados, mas não operar nem sacar.
@quiz
? Qual permissão nunca deve ser habilitada na API de um bot?
- (x) Saque :: Permite que os fundos saiam da conta.
- ( ) Leitura :: Necessária para ver dados.
- ( ) Nenhuma :: A de saque é a crítica.
= Sem saque, sempre.
? [tf] Começar um bot em demo ou com valor mínimo é boa prática.
- (x) Verdadeiro :: Revela falhas sem grande custo.
- ( ) Falso :: É a recomendação.
= Teste pequeno primeiro.

@@lesson m08-l22-limites
title: Como configurar limites de risco
minutes: 6
objective: Definir limites para operações manuais, calls e bots.
@body
## Limites que valem para tudo
| Limite | Exemplo |
|---|---|
| Risco por operação | 0,5–1% |
| Perda diária | 2% ou 3 stops |
| Perda semanal | 5% |
| Drawdown máximo (revisão) | 10% |
| Exposição simultânea | soma dos riscos ≤ 3% |
| Alavancagem máxima | definida no plano, com liquidação ≥ 2× a distância do stop |
| Número de ordens (bots) | máximo fixo |

## Onde aplicar
- **Na corretora**: margem isolada, alavancagem máxima por contrato, Reduce Only nos alvos e stops.
- **No plano**: limites escritos e visíveis.
- **No diário**: marque quando um limite foi atingido e respeitado.
@summary
- Limites por operação, dia, semana, drawdown, exposição, alavancagem e ordens.
- Aplicar na corretora, no plano e no diário.
@glossary
Exposição simultânea: soma dos riscos de todas as posições abertas.
@quiz
? Qual limite controla a soma dos riscos de várias posições abertas?
- (x) Exposição simultânea :: Soma dos riscos.
- ( ) Risco por operação :: É individual.
- ( ) Perda semanal :: É temporal.
= Várias posições somam risco.
? [tf] Limites só precisam ser escritos para bots, não para operações manuais.
- ( ) Verdadeiro :: Valem para tudo.
- (x) Falso :: Operações manuais e calls também precisam de limites.
= Mesmas regras para tudo.

@@exam
? Qual destes é um critério de aprovação de estratégia?
- (x) Expectativa positiva depois dos custos, com amostra suficiente e fora da amostra coerente :: Critérios robustos.
- ( ) Taxa de acerto acima de 70% em 15 trades :: Amostra pequena e métrica incompleta.
- ( ) Lucro bruto alto no último mês :: Insuficiente.
= Robustez estatística.
? O que é lookahead em um backtest?
- (x) Usar informação futura na decisão :: Invalida o teste.
- ( ) Usar dados antigos :: Isso é normal.
- ( ) Incluir taxas :: É obrigatório.
= Cada decisão usa só o passado.
? [calc] Call SHORT: entrada 300, stop 309, TP2 282. R/R até TP2:
- (x) 2 :: 18 ÷ 9.
- ( ) 0,5 :: Invertido.
- ( ) 3 :: Conta errada.
= Distância ao alvo ÷ ao stop.
? [calc] Capital 2.000, risco 1%, call LONG entrada 120, stop 116. Quantidade:
- (x) 5 unidades :: 20 ÷ 4.
- ( ) 16,7 unidades :: Usou o capital.
- ( ) 0,2 unidade :: Conta errada.
= Risco ÷ distância.
? Call LONG com entrada 100 e stop 95; o preço já está em 104 e o TP1 é 106. O que fazer?
- (x) Recalcular o R/R a partir de 104 e não entrar se ficar abaixo do mínimo :: (106 − 104) ÷ (104 − 95) ≈ 0,22.
- ( ) Entrar a mercado imediatamente :: R/R péssimo.
- ( ) Entrar sem stop :: Nunca.
= Entrada atrasada destrói o R/R.
? [tf] Acompanhar uma Call VIP garante o resultado publicado.
- ( ) Verdadeiro :: Não há garantia de resultado.
- (x) Falso :: O resultado depende do mercado e da sua execução.
= Calls não garantem rentabilidade.
? Na aba Resultados das Calls VIP, as saídas parciais:
- (x) Não são consideradas no cálculo :: Critério publicado na página.
- ( ) São sempre consideradas :: O critério diz o contrário.
- ( ) Dobram o resultado :: Não.
= Leia os critérios.
? Qual permissão de API nunca deve ser ativada para um robô?
- (x) Saque :: Risco de perda total dos fundos.
- ( ) Leitura :: Necessária.
- ( ) Nenhuma é perigosa :: A de saque é crítica.
= Sem saque.
? [calc] Martingale começando em 2 unidades e dobrando. Após 3 perdas, o tamanho da próxima entrada é:
- (x) 16 :: 2 → 4 → 8 → 16.
- ( ) 8 :: É a terceira entrada.
- ( ) 6 :: Soma errada.
= Crescimento exponencial.
? O que o forward test avalia que o backtest não avalia?
- (x) Execução real, com emoção, rotina e custos reais :: Teste em tempo real.
- ( ) Dados de 10 anos :: Isso é backtest.
- ( ) Garantia de lucro :: Não existe.
= Tempo real.
? A TRADEON AI respondeu "aguardar". Como agir?
- (x) Não operar agora e acompanhar :: Resposta válida.
- ( ) Entrar mesmo assim :: Contraria a análise e o plano.
- ( ) Usar alavancagem maior :: Sem sentido.
= Aguardar é posição.
? Qual é o estado atual das Carteiras VIP e dos Trading Bots na área VIP?
- (x) Em breve :: Estão em desenvolvimento.
- ( ) Disponíveis para o plano Free :: Não estão disponíveis.
- ( ) Encerrados :: Estão em desenvolvimento.
= Informação atual.
? [tf] Ao seguir uma call, o stop deve ser configurado antes de confirmar a ordem.
- (x) Verdadeiro :: Proteção obrigatória.
- ( ) Falso :: Sempre com stop.
= Stop é parte da ordem.
? Qual é o perfil de risco do Martingale?
- (x) Ganha pouco muitas vezes e pode perder tudo de uma vez :: Assimetria perigosa.
- ( ) Perde pouco e ganha muito :: É o oposto.
- ( ) Sem risco :: Risco de ruína alto.
= Evite.
? Como medir o seu desempenho com calls?
- (x) Em R e sobre o capital, considerando sua entrada, tamanho, gestão e custos :: Resultado próprio.
- ( ) Copiando o percentual da página da call :: Os critérios são outros.
- ( ) Só pelo ROI da corretora :: ROI sobre margem engana.
= Sua régua é o R.
