@@module m05-smc
code: Módulo 05
title: Smart Money Concepts (SMC)
subtitle: Estrutura, liquidez, BOS, CHoCH, FVG, Order Blocks, Premium e Discount — com marcações e limitações.
level: avancado
pass_pct: 70
exam_size: 15
completion: Concluir todas as aulas, fazer os desafios de estrutura e SMC do Trading Lab e atingir 70% na avaliação.
objective: Ler estrutura de mercado com HH, HL, LH, LL, BOS, CHoCH e MSS.
objective: Identificar liquidez (buy side, sell side, equal highs/lows) e varreduras.
objective: Marcar FVG, Order Blocks, Breakers e Mitigation Blocks.
objective: Montar uma análise SMC completa com confluências e invalidação.
@description
"Smart Money Concepts" é um conjunto de conceitos populares sobre como grandes participantes deixariam rastros no gráfico. **Não há comprovação de que exista um "dinheiro inteligente" coordenado**, e boa parte do vocabulário renomeia ideias clássicas (suporte, resistência, gaps, liquidez). Use o SMC como uma **linguagem organizada para ler estrutura e liquidez** — sempre com stop, gestão de risco e validação estatística. Todos os gráficos são **demonstrativos**.
@videos
- Pesquisa direcionada: smart money concepts em português | YouTube (pesquisa) | https://www.youtube.com/results?search_query=smart+money+concepts+portugu%C3%AAs+aula+BOS+CHoCH | Há muito conteúdo de qualidade variável; compare com o que você aprendeu aqui. | |
- Pesquisa direcionada: fair value gap order block explicação | YouTube (pesquisa) | https://www.youtube.com/results?search_query=fair+value+gap+order+block+explica%C3%A7%C3%A3o | Vídeos complementares. | |

@@lesson m05-l01-intro
title: Introdução ao Smart Money Concepts
minutes: 7
objective: Entender a proposta do SMC e seus limites.
@body
## A ideia
O SMC parte da premissa de que **ordens grandes** (fundos, tesourarias, formadores de mercado) precisam de liquidez para serem executadas e, por isso, deixam marcas: varreduras de topos e fundos, deslocamentos fortes, desequilíbrios de preço e zonas de origem de movimentos.

## O que o SMC organiza bem
- Leitura de **estrutura** (para onde o mercado está indo).
- Leitura de **liquidez** (onde estão os stops).
- **Zonas de interesse** com invalidação clara (onde o stop fica).

## Críticas honestas
- Muitos termos são nomes novos para conceitos antigos.
- É fácil "encontrar" Order Blocks e FVGs depois que o movimento já aconteceu (viés retrospectivo).
- Não há estudos sólidos mostrando vantagem consistente do SMC por si só.

> [!atencao] Nesta formação, SMC é uma **ferramenta de leitura**. Qualquer estratégia baseada nele precisa de regras objetivas e de backtest/forward test (Módulo 08) antes de dinheiro real.
@summary
- SMC lê estrutura, liquidez e zonas de interesse.
- Útil como linguagem; não é prova de manipulação nem garantia de vantagem.
- Regras objetivas e validação são obrigatórias.
@glossary
Smart Money: termo para grandes participantes do mercado.
Viés retrospectivo: tendência de ver padrões "óbvios" depois que o resultado é conhecido.
@quiz
? Qual é a forma mais correta de usar o SMC?
- (x) Como linguagem de leitura de estrutura e liquidez, com regras objetivas e validação :: Assim ele se torna testável.
- ( ) Como prova de que o mercado é manipulado contra você :: Não há essa comprovação.
- ( ) Como garantia de acerto :: Nenhum método garante.
= SMC organiza a leitura; o resultado depende de regras e gestão.
? [tf] É fácil identificar Order Blocks perfeitos olhando o gráfico depois que o movimento aconteceu.
- (x) Verdadeiro :: Esse é o viés retrospectivo; o difícil é identificá-los antes.
- ( ) Falso :: No passado, tudo parece óbvio.
= Treine no Trading Lab com revelação progressiva para evitar esse viés.

@@lesson m05-l02-estrutura-institucional
title: Estrutura institucional
minutes: 6
objective: Entender a ideia de acumulação, manipulação e distribuição.
@body
## Um ciclo descrito pelo SMC
Muitos materiais descrevem o comportamento do preço em três fases:
1. **Acumulação**: preço lateral; ordens grandes sendo montadas aos poucos.
2. **Manipulação**: um movimento rápido contra a direção que virá, varrendo stops (liquidez).
3. **Expansão/Distribuição**: o movimento real, forte, seguido de realização.

Essa leitura se parece com o **método Wyckoff** (acumulação, *spring*, *markup*, distribuição), que é mais antigo.

::chart liquidity-sweep

## Como usar
- Em um range, espere a **varredura** de um dos lados antes de assumir a direção.
- O lado varrido é, muitas vezes, o lado **oposto** ao do movimento seguinte — mas nem sempre.

> [!risco] Chamar todo movimento contra você de "manipulação" é uma forma de não aceitar o stop. Se a estrutura quebrou, a ideia falhou.
@summary
- Acumulação → manipulação (varredura) → expansão.
- Lembra o método Wyckoff.
- Não use "manipulação" como desculpa para não respeitar o stop.
@glossary
Acumulação: fase lateral de construção de posição.
Manipulação (SMC): movimento rápido que varre liquidez antes do movimento principal.
Wyckoff: metodologia clássica de leitura de acumulação e distribuição.
@quiz
? Na leitura SMC, a fase de "manipulação" costuma ser:
- (x) Um movimento rápido que varre stops antes do movimento principal :: Captura de liquidez.
- ( ) O movimento principal da tendência :: Esse é a expansão.
- ( ) Uma fase sem volume :: Pode ter volume alto.
= Varredura → expansão.
? [tf] Se a estrutura quebrou contra a sua posição, é correto chamar de manipulação e manter sem stop.
- ( ) Verdadeiro :: Isso é negar o erro.
- (x) Falso :: Quebra de estrutura invalida a ideia.
= O stop existe para esses momentos.

@@lesson m05-l03-market-structure
title: Market Structure
minutes: 6
objective: Separar estrutura interna e externa e saber qual timeframe define a direção.
lab: estrutura
@body
## Estrutura externa e interna
- **Externa (swing)**: os topos e fundos principais do timeframe de contexto. Define a **tendência**.
- **Interna**: os pequenos topos e fundos dentro de uma perna. Define o **momento** e o gatilho de entrada.

Uma correção dentro de uma alta pode ter estrutura interna de baixa (LH, LL) sem que a estrutura externa mude.

## Regra de ouro
A direção vem da estrutura **externa** do timeframe maior. A estrutura interna do timeframe menor serve para **entrar** na direção da externa, quando ela vira a favor.

::chart structure-bos
@summary
- Externa = tendência; interna = momento.
- Correções podem ter estrutura interna contrária.
- Direção na externa, gatilho na interna.
@glossary
Estrutura externa: topos e fundos principais que definem a tendência.
Estrutura interna: oscilações menores dentro de uma perna.
@quiz
? O que define a tendência na leitura SMC?
- (x) A estrutura externa do timeframe de contexto :: Os swings principais.
- ( ) Qualquer pequeno topo do 1 minuto :: Isso é estrutura interna.
- ( ) A cor do último candle :: Não define tendência.
= Externa manda; interna refina.
? [tf] Uma correção pode ter estrutura interna de baixa dentro de uma tendência externa de alta.
- (x) Verdadeiro :: É exatamente o que é uma correção.
- ( ) Falso :: Isso é comum.
= Não confunda pullback com reversão.

@@lesson m05-l04-hh
title: HH — Higher High
minutes: 4
objective: Identificar um topo mais alto e o que ele confirma.
lab: estrutura
@body
## Topo mais alto
**HH** é um topo acima do topo anterior. Numa tendência de alta, cada novo HH mostra que compradores conseguiram levar o preço a um patamar inédito naquela sequência.

## Como confirmar
- O topo precisa ser um **swing**: candles mais baixos dos dois lados.
- O rompimento do topo anterior deve ocorrer com **fechamento** (não só pavio) para contar como BOS (aula 8).

## Atenção
Um HH formado só por **pavio**, com fechamento de volta abaixo do topo anterior, pode ser uma **varredura de liquidez** (aula 14), não continuação.

::chart trend-up
@summary
- HH = topo acima do anterior.
- Confirme com swing e fechamento.
- HH só de pavio pode ser varredura.
@glossary
HH: Higher High, topo mais alto que o anterior.
@quiz
? Um "novo topo" feito só por pavio, fechando abaixo do topo anterior, pode ser:
- (x) Uma varredura de liquidez :: Os stops acima foram pegos, mas o preço não se sustentou.
- ( ) Um BOS confirmado :: BOS pede fechamento.
- ( ) Um LL :: LL é fundo mais baixo.
= Fechamento separa continuação de varredura.
? [tf] Em tendência de alta, espera-se uma sequência de HH e HL.
- (x) Verdadeiro :: É a definição de estrutura de alta.
- ( ) Falso :: É exatamente isso.
= HH + HL = alta.

@@lesson m05-l05-hl
title: HL — Higher Low
minutes: 4
objective: Identificar o fundo mais alto e por que ele é o ponto de invalidação da alta.
lab: estrutura
@body
## Fundo mais alto
**HL** é um fundo acima do fundo anterior. Ele mostra que, na correção, os compradores voltaram **antes** de o preço chegar ao fundo anterior.

## Por que o HL é tão importante
- É a **zona de compra** das correções em uma tendência de alta.
- É o **ponto de invalidação**: se o preço fechar abaixo do último HL que gerou o último HH, a estrutura de alta foi quebrada (CHoCH, aula 9).
- Por isso, o stop de compras em tendência costuma ficar **abaixo do HL**.

::chart trend-up
@summary
- HL = fundo acima do anterior.
- É zona de compra em pullbacks e o ponto de invalidação da alta.
- Stop de compras abaixo do HL.
@glossary
HL: Higher Low, fundo mais alto que o anterior.
Ponto de invalidação: nível que, se rompido, anula a leitura.
@quiz
? Em tendência de alta, onde costuma ficar o stop de uma compra no pullback?
- (x) Abaixo do último HL :: Perder o HL invalida a estrutura de alta.
- ( ) Acima do último HH :: Isso seria o alvo.
- ( ) No meio da perna :: Sem lógica estrutural.
= HL é a linha de invalidação.
? [tf] Perder o HL que originou o último HH é um sinal de mudança de caráter.
- (x) Verdadeiro :: É o CHoCH.
- ( ) Falso :: É justamente o primeiro sinal de reversão.
= HL perdido = alerta máximo para compras.

@@lesson m05-l06-lh
title: LH — Lower High
minutes: 4
objective: Identificar topos mais baixos e usá-los em tendências de baixa.
lab: estrutura
@body
## Topo mais baixo
**LH** é um topo abaixo do topo anterior. Mostra que, no repique, os vendedores voltaram **antes** de o preço alcançar o topo anterior.

## Usos
- Em tendência de baixa, o LH é a **zona de venda** nos repiques.
- É o **ponto de invalidação** da baixa: fechar acima do último LH que originou o último LL quebra a estrutura de baixa.
- Stop de vendas fica **acima do LH**.

## O primeiro LH depois de uma alta
Depois de uma tendência de alta, o **primeiro LH** é um dos primeiros indícios de perda de força — principalmente se vier depois de uma varredura do topo.

::chart trend-down
@summary
- LH = topo abaixo do anterior.
- Zona de venda e ponto de invalidação da baixa.
- O primeiro LH após uma alta é sinal de alerta.
@glossary
LH: Lower High, topo mais baixo que o anterior.
@quiz
? Em tendência de baixa, o stop de uma venda costuma ficar:
- (x) Acima do último LH :: Romper o LH invalida a baixa.
- ( ) Abaixo do último LL :: Isso seria o alvo.
- ( ) Exatamente na entrada :: Sem margem técnica.
= LH é a invalidação da baixa.
? [tf] O primeiro topo mais baixo após uma alta pode indicar perda de força dos compradores.
- (x) Verdadeiro :: Compradores não conseguiram renovar o topo.
- ( ) Falso :: É um sinal clássico de enfraquecimento.
= Confirme com quebra do HL.

@@lesson m05-l07-ll
title: LL — Lower Low
minutes: 4
objective: Identificar fundos mais baixos e o que eles confirmam.
lab: estrutura
@body
## Fundo mais baixo
**LL** é um fundo abaixo do fundo anterior. Em tendência de baixa, cada LL confirma que vendedores levaram o preço a um patamar inédito na sequência.

## Como confirmar
- Fechamento abaixo do fundo anterior (BOS de baixa).
- Fundo de swing com candles mais altos dos dois lados.

## Atenção
Um LL só de pavio, com fechamento de volta acima do fundo anterior, pode ser uma **varredura de sell side liquidity** — muitas vezes o início de uma reversão para alta.

::chart trend-down
@summary
- LL = fundo abaixo do anterior.
- Confirme com fechamento (BOS de baixa).
- LL só de pavio pode ser varredura.
@glossary
LL: Lower Low, fundo mais baixo que o anterior.
@quiz
? Qual sequência define uma tendência de baixa?
- (x) LH e LL :: Topos e fundos descendentes.
- ( ) HH e HL :: Isso é alta.
- ( ) Topos e fundos iguais :: Isso é lateral.
= LH + LL = baixa.
? [tf] Um LL feito só por pavio, com fechamento acima do fundo anterior, confirma a continuação da baixa.
- ( ) Verdadeiro :: Sem fechamento, não há confirmação.
- (x) Falso :: Pode ser varredura de liquidez.
= Fechamento confirma; pavio sugere varredura.

@@lesson m05-l08-bos
title: BOS — Break of Structure
minutes: 6
objective: Identificar o rompimento de estrutura que confirma a continuação.
lab: estrutura
@body
## Continuação confirmada
**BOS** é o rompimento, **com fechamento**, do último swing **a favor** da tendência:
- Em alta: fechar acima do último HH.
- Em baixa: fechar abaixo do último LL.

::chart structure-bos

## Como usar
- BOS confirma que a tendência continua e cria um **novo HL** (ou LH) como ponto de invalidação.
- Depois do BOS, muitos traders esperam o **pullback** para a zona que originou o rompimento (Order Block ou FVG) para entrar.

## Erros comuns
- Contar pavio como BOS.
- Contar BOS de estrutura interna como mudança de tendência.
- Entrar comprando no topo logo depois do BOS, longe do ponto de invalidação.
@summary
- BOS = fechamento além do último swing a favor da tendência.
- Confirma continuação e atualiza o ponto de invalidação.
- Entrada costuma vir no pullback, não no topo.
@glossary
BOS: Break of Structure, rompimento de estrutura a favor da tendência.
@quiz
? [chart] Numa alta, o preço fecha acima do último topo. Isso é:
- (x) BOS de alta :: Continuação confirmada.
- ( ) CHoCH :: CHoCH é contra a tendência.
- ( ) Liquidity sweep :: Sweep não fecha além do nível.
= BOS = continuação.
~ chart structure-bos
? [tf] Um pavio acima do topo, sem fechamento, já é um BOS.
- ( ) Verdadeiro :: BOS exige fechamento.
- (x) Falso :: Sem fechamento pode ser varredura.
= Fechamento é o critério.

@@lesson m05-l09-choch
title: CHoCH — Change of Character
minutes: 6
objective: Identificar o primeiro rompimento contra a tendência.
lab: estrutura
@body
## Mudança de caráter
**CHoCH** é o primeiro rompimento, com fechamento, **contra** a tendência:
- Em alta: fechar **abaixo do último HL** (o fundo que originou o último HH).
- Em baixa: fechar **acima do último LH**.

::chart structure-choch

## O que ele significa
O CHoCH diz: "a tendência anterior perdeu o controle". Ele **não** garante que uma nova tendência começou — o mercado pode lateralizar.

## Como usar
- Para quem está posicionado a favor da tendência antiga: **proteger ou encerrar**.
- Para quem quer operar a reversão: esperar o **pullback** para a zona que causou o CHoCH e um BOS na nova direção (estrutura interna) como confirmação.
@summary
- CHoCH = primeiro rompimento contra a tendência.
- Em alta, fechar abaixo do último HL.
- Sinaliza perda de controle, não nova tendência garantida.
@glossary
CHoCH: Change of Character, primeiro rompimento de estrutura contra a tendência.
@quiz
? [chart] Numa alta, o preço fecha abaixo do último fundo mais alto. Isso é:
- (x) CHoCH :: Primeira quebra contra a tendência.
- ( ) BOS de alta :: BOS de alta seria acima do topo.
- ( ) HH :: É o oposto.
= CHoCH = mudança de caráter.
~ chart structure-choch
? [tf] Depois de um CHoCH, a nova tendência está garantida.
- ( ) Verdadeiro :: O mercado pode lateralizar.
- (x) Falso :: Ele mostra perda de controle, não certeza de reversão.
= Espere confirmação.

@@lesson m05-l10-mss
title: MSS — Market Structure Shift
minutes: 5
objective: Diferenciar MSS de CHoCH.
lab: estrutura
@body
## Uma mudança com deslocamento
Muitos autores usam **MSS** como sinônimo de CHoCH. Outros (na linha ICT) chamam de MSS o rompimento contra a tendência que acontece **logo após uma varredura de liquidez** e com **deslocamento** — candles fortes que deixam um FVG.

## A sequência típica
1. Preço varre um topo (liquidez acima).
2. Volta com força e fecha abaixo do último fundo interno (MSS), deixando um **FVG**.
3. O preço retorna ao FVG ou ao Order Block → zona de entrada vendedora.

::chart smc-setup

## Por que diferenciar
A combinação **varredura + deslocamento + MSS** tem mais "intenção" do que um CHoCH lento. Ainda assim, é um padrão — teste antes de confiar.
@summary
- MSS pode ser sinônimo de CHoCH ou, na linha ICT, um CHoCH após varredura com deslocamento.
- Sequência: varredura → deslocamento + MSS → retorno à zona.
@glossary
MSS: Market Structure Shift, mudança de estrutura.
Deslocamento: movimento forte e rápido, com candles grandes, que costuma deixar FVG.
ICT: Inner Circle Trader, autor que popularizou parte do vocabulário SMC.
@quiz
? Na leitura ICT, o que diferencia um MSS de um CHoCH comum?
- (x) Ele acontece após uma varredura de liquidez e com deslocamento forte :: Mostra mais intenção.
- ( ) Ele acontece a favor da tendência :: Isso é BOS.
- ( ) Ele não rompe estrutura :: Ele rompe.
= Varredura + deslocamento + quebra.
? [tf] Todo MSS é garantia de reversão.
- ( ) Verdadeiro :: Nenhum padrão garante.
- (x) Falso :: É um padrão a ser testado.
= Sempre com stop.

@@lesson m05-l11-liquidity
title: Liquidity
minutes: 5
objective: Entender liquidez como alvo e como combustível do preço.
lab: smc
@body
## Onde estão as ordens
No SMC, **liquidez** é a concentração de ordens (principalmente stops) em regiões óbvias:
- Acima de topos e de topos iguais.
- Abaixo de fundos e de fundos iguais.
- Acima/abaixo de linhas de tendência muito tocadas.
- Em extremos de sessão (máxima/mínima do dia anterior, da sessão asiática).

## Duas formas de usar
1. **Alvo**: o preço tende a buscar a liquidez mais próxima.
2. **Sinal**: depois de capturar a liquidez de um lado, o preço pode reverter.

## Pergunta-chave antes de cada operação
"Onde está a liquidez mais próxima acima e abaixo?" Ela costuma ser **o alvo** de um lado e **a armadilha** do outro.

::chart equal-highs
@summary
- Liquidez = stops em regiões óbvias.
- Serve como alvo e como sinal de reversão após a captura.
- Sempre mapeie a liquidez acima e abaixo.
@glossary
Pool de liquidez: região com concentração de ordens.
@quiz
? Qual destas regiões tende a concentrar liquidez?
- (x) Topos iguais bem visíveis :: Muitos stops no mesmo lugar.
- ( ) O meio de um candle grande :: Não é região óbvia de stops.
- ( ) Um preço sem nenhum toque :: Sem referência para stops.
= Lugares óbvios acumulam stops.
? [tf] A liquidez mais próxima pode funcionar como alvo do preço.
- (x) Verdadeiro :: O preço frequentemente busca essas regiões.
- ( ) Falso :: É uma das leituras centrais do SMC.
= Mapear liquidez ajuda a escolher alvos.

@@lesson m05-l12-bsl
title: Buy Side Liquidity
minutes: 4
objective: Identificar a liquidez do lado comprador.
lab: smc
@body
## Acima do preço
**Buy Side Liquidity (BSL)** são as ordens de **compra** acumuladas **acima** de topos:
- **Stops de quem está SHORT** (stop de venda é uma ordem de compra).
- **Ordens de compra em rompimento** (buy stop).

Quando o preço sobe até ali, essas ordens viram compras a mercado — dando liquidez para quem quer **vender** em grande quantidade.

## Como usar
- Em LONG: o BSL acima é um **alvo**.
- Em SHORT: espere o preço **varrer** o BSL e mostrar rejeição antes de vender (aula 14).
@summary
- BSL = ordens de compra acima de topos (stops de vendidos e buy stops).
- Alvo para compras; possível armadilha para quem compra no rompimento.
@glossary
Buy Side Liquidity: ordens de compra acumuladas acima dos topos.
Buy stop: ordem de compra que dispara acima do preço atual.
@quiz
? O stop de quem está SHORT é uma ordem de:
- (x) Compra, colocada acima do preço :: Por isso compõe o BSL.
- ( ) Venda, abaixo do preço :: Isso é stop de LONG.
- ( ) Nenhuma ordem :: Stop é uma ordem.
= Fechar SHORT = comprar.
? [tf] O BSL fica abaixo dos fundos.
- ( ) Verdadeiro :: Abaixo dos fundos fica o SSL.
- (x) Falso :: BSL fica acima dos topos.
= Buy side = acima.

@@lesson m05-l13-ssl
title: Sell Side Liquidity
minutes: 4
objective: Identificar a liquidez do lado vendedor.
lab: smc
@body
## Abaixo do preço
**Sell Side Liquidity (SSL)** são as ordens de **venda** acumuladas **abaixo** de fundos:
- **Stops de quem está LONG**.
- **Ordens de venda em rompimento** (sell stop).

Quando o preço cai até ali, essas vendas a mercado dão liquidez para quem quer **comprar** em grande quantidade.

## Como usar
- Em SHORT: o SSL abaixo é um **alvo**.
- Em LONG: espere a **varredura** do SSL com rejeição antes de comprar.
- Não coloque o seu stop exatamente no fundo óbvio: dê uma folga técnica (ATR) ou use a estrutura maior.
@summary
- SSL = ordens de venda abaixo de fundos (stops de comprados e sell stops).
- Alvo para vendas; varredura do SSL pode anteceder compras.
@glossary
Sell Side Liquidity: ordens de venda acumuladas abaixo dos fundos.
Sell stop: ordem de venda que dispara abaixo do preço atual.
@quiz
? Onde fica o SSL?
- (x) Abaixo dos fundos :: Stops de quem está comprado.
- ( ) Acima dos topos :: Ali fica o BSL.
- ( ) No preço atual :: Não.
= Sell side = abaixo.
? [tf] Uma varredura do SSL seguida de rejeição pode anteceder um movimento de alta.
- (x) Verdadeiro :: Os vendedores foram absorvidos.
- ( ) Falso :: É uma leitura clássica de reversão.
= Confirme com estrutura.

@@lesson m05-l14-sweep
title: Liquidity Sweep
minutes: 7
objective: Identificar uma varredura de liquidez e operar a reversão com stop definido.
lab: smc
@body
## Varrer e voltar
**Liquidity sweep** é quando o preço passa rapidamente de um topo ou fundo, **ativa os stops** e **volta** para dentro do range, geralmente com um pavio longo.

::chart liquidity-sweep

## Como identificar
1. Nível de liquidez claro (topo/fundo relevante, ou iguais).
2. Pavio além do nível.
3. **Fechamento de volta** para dentro.
4. Idealmente, deslocamento forte na direção oposta e quebra de estrutura interna.

## Como operar (exemplo: sweep do SSL)
- Entrada: após o fechamento de volta e/ou no retorno à zona do deslocamento.
- Stop: abaixo da mínima do pavio da varredura.
- Alvo: liquidez do lado oposto (BSL) ou resistência.

## Limitações
- Nem toda passagem do nível é varredura: às vezes é rompimento real.
- O fechamento é obrigatório para diferenciar.
@summary
- Sweep = passa do nível, pega os stops e volta.
- Exige fechamento de volta; melhor com deslocamento e quebra interna.
- Stop além do pavio; alvo na liquidez oposta.
@glossary
Liquidity sweep: varredura rápida de liquidez além de um nível, com retorno.
@quiz
? [chart] O preço perde um fundo com pavio longo e fecha de volta acima dele. Isso sugere:
- (x) Varredura de liquidez do lado vendedor :: Stops pegos e preço recusado abaixo.
- ( ) Rompimento de baixa confirmado :: Precisaria fechar abaixo.
- ( ) BOS de alta :: Não houve rompimento de topo.
= Sweep: pavio além, fechamento dentro.
~ chart liquidity-sweep
? Onde fica o stop de uma compra após o sweep de um fundo?
- (x) Abaixo da mínima do pavio da varredura :: Se o preço voltar lá, a leitura falhou.
- ( ) Acima do topo :: Isso é alvo.
- ( ) Na entrada :: Sem margem técnica.
= O pavio da varredura é a invalidação.

@@lesson m05-l15-stop-hunt
title: Stop Hunt
minutes: 4
objective: Entender o "caça-stops" e como proteger o próprio stop.
@body
## O nome popular
**Stop hunt** é o nome popular para a varredura de liquidez: o preço "caça" os stops em regiões óbvias. Não implica, necessariamente, alguém mirando o **seu** stop: é consequência de muitos stops estarem no mesmo lugar.

## Como se proteger
1. Coloque o stop no **ponto de invalidação**, com **folga** (ex.: 0,5–1 ATR), e não exatamente no fundo óbvio.
2. Prefira stops abaixo de **estrutura relevante**, não de qualquer micro-fundo.
3. Reduza a quantidade para que um stop mais largo caiba no seu risco.
4. Evite entrar logo antes de grandes notícias, quando pavios extremos são comuns.

> [!risco] "Me caçaram" não pode virar desculpa para operar sem stop. Um stop atingido faz parte do jogo; uma conta sem stop acaba.
@summary
- Stop hunt = varredura de stops acumulados.
- Stop com folga técnica e posição menor protegem.
- Nunca opere sem stop por medo de ser "caçado".
@glossary
Stop hunt: movimento que aciona muitos stops concentrados em uma região.
@quiz
? Qual é a melhor proteção contra stop hunt?
- (x) Stop no ponto de invalidação com folga técnica e posição menor :: O risco em dinheiro fica igual.
- ( ) Não usar stop :: Aumenta o risco sem limite.
- ( ) Stop exatamente no fundo óbvio :: É onde todo mundo coloca.
= Folga + tamanho certo.
? [tf] Stop hunt significa que alguém está olhando especificamente o seu stop.
- ( ) Verdadeiro :: É efeito da concentração de stops.
- (x) Falso :: Muitos stops no mesmo lugar formam liquidez.
= Evite ficar no lugar mais óbvio.

@@lesson m05-l16-eqh
title: Equal Highs
minutes: 4
objective: Reconhecer topos iguais como pool de liquidez.
lab: smc
@body
## Topos no mesmo nível
**Equal Highs (EQH)** são dois ou mais topos praticamente no mesmo preço. Para muitos traders, é uma "resistência dupla". Para o SMC, é um **pool de BSL**: muitos stops de vendidos e buy stops logo acima.

::chart equal-highs

## Leitura comum
- O preço tende a **voltar** a esses topos.
- Ao passar deles, pode **varrer e reverter** ou **romper e continuar**. O fechamento e a reação decidem.

## Como usar
- Alvo para LONGs que estão abaixo.
- Zona de atenção para SHORT após varredura com rejeição.
@summary
- EQH = topos iguais = pool de BSL.
- Tende a atrair o preço; varredura ou rompimento se decide no fechamento.
@glossary
Equal Highs: dois ou mais topos no mesmo nível.
@quiz
? [chart] Dois topos no mesmo nível, para o SMC, representam:
- (x) Um pool de liquidez acima deles :: BSL acumulado.
- ( ) Uma garantia de que o preço não vai passar :: Nada garante.
- ( ) Um FVG :: FVG é outra coisa.
= EQH = liquidez acima.
~ chart equal-highs
? [tf] Quando o preço passa de equal highs, ele sempre reverte.
- ( ) Verdadeiro :: Pode romper e continuar.
- (x) Falso :: O fechamento e a reação decidem.
= Leia o fechamento.

@@lesson m05-l17-eql
title: Equal Lows
minutes: 4
objective: Reconhecer fundos iguais como pool de liquidez.
lab: smc
@body
## Fundos no mesmo nível
**Equal Lows (EQL)** são dois ou mais fundos praticamente no mesmo preço. Abaixo deles há um pool de **SSL**: stops de comprados e sell stops.

## Leitura comum
- Em tendência de baixa, EQL é **alvo**.
- Em range ou tendência de alta, a **varredura** dos EQL com fechamento de volta pode ser o gatilho de compra.

## Cuidado
"Suporte duplo" é um dos lugares mais óbvios para stops. Se o seu stop está ali, ele faz parte da liquidez. Use a folga técnica.
@summary
- EQL = fundos iguais = pool de SSL.
- Alvo em baixa; varredura pode gerar compra.
- Evite stop exatamente abaixo dos fundos iguais.
@glossary
Equal Lows: dois ou mais fundos no mesmo nível.
@quiz
? Abaixo de equal lows há principalmente:
- (x) Stops de quem está comprado e sell stops (SSL) :: Liquidez vendedora.
- ( ) Stops de quem está vendido :: Esses ficam acima de topos.
- ( ) Nenhuma ordem :: É um dos pools mais óbvios.
= EQL = SSL.
? [tf] Colocar o stop exatamente abaixo de dois fundos iguais é o lugar mais protegido.
- ( ) Verdadeiro :: É o lugar mais óbvio para stops.
- (x) Falso :: Dê folga técnica.
= Óbvio = liquidez.

@@lesson m05-l18-fvg
title: FVG — Fair Value Gap
minutes: 7
objective: Identificar e marcar um FVG pela regra dos três candles.
lab: smc
@body
## A regra dos três candles
Um **FVG** (desequilíbrio de valor justo) aparece em um movimento forte quando há um "buraco" entre o **pavio do candle 1** e o **pavio do candle 3**:
- **FVG de alta**: a **mínima do candle 3** fica **acima da máxima do candle 1**. A zona é [máxima do 1, mínima do 3].
- **FVG de baixa**: a **máxima do candle 3** fica **abaixo da mínima do candle 1**. A zona é [máxima do 3, mínima do 1].

::chart fvg

## Leitura
Nesse trecho o preço andou tão rápido que houve pouca negociação dos dois lados. É comum o preço **voltar** a essa zona (preencher, ou "mitigar") antes de continuar.

## Como usar
- Em tendência de alta, um FVG de alta deixado por um BOS é **zona de compra** no pullback.
- Stop: abaixo do FVG ou do fundo que originou o movimento.
- FVG **totalmente preenchido** com fechamento além dele perde validade.

## Limitações
- Em timeframes curtos há FVGs o tempo todo; a maioria não significa nada.
- Prefira FVGs que **romperam estrutura** e estão em **discount** (aula 25) para compras.
@summary
- FVG de alta: mínima do candle 3 acima da máxima do candle 1.
- O preço tende a voltar à zona; ela vira área de entrada.
- Prefira FVGs com quebra de estrutura e na região correta.
@glossary
FVG: Fair Value Gap, desequilíbrio entre os pavios do 1º e do 3º candle.
Mitigação: retorno do preço a uma zona de desequilíbrio.
@exercises
? Candle 1: máxima 100. Candle 2: grande, de alta. Candle 3: mínima 102. Há FVG? Qual a zona?
> Sim, FVG de alta entre 100 e 102.
@quiz
? [calc] Candle 1 máxima 50, candle 3 mínima 51,5, num movimento de alta forte. O FVG fica entre:
- (x) 50 e 51,5 :: Entre a máxima do 1 e a mínima do 3.
- ( ) 49 e 50 :: Fora do intervalo.
- ( ) Não há FVG :: Há, porque a mínima do 3 está acima da máxima do 1.
= Zona = [máxima do 1, mínima do 3].
? [chart] Por que o preço costuma voltar a um FVG?
- (x) Porque ali houve pouca negociação dos dois lados, deixando um desequilíbrio :: O mercado tende a "rebalancear".
- ( ) Porque é obrigatório preencher todos os gaps :: Não é obrigatório.
- ( ) Porque a corretora manda :: Não tem relação.
= Tendência, não regra.
~ chart fvg

@@lesson m05-l19-imbalance
title: Imbalance
minutes: 4
objective: Diferenciar imbalance, FVG e gap.
lab: smc
@body
## Três nomes parecidos
- **Imbalance** (desequilíbrio): termo geral para trechos em que um lado dominou e o preço andou rápido com pouca negociação contrária.
- **FVG**: a forma específica de imbalance definida pela regra dos três candles (aula anterior).
- **Gap**: espaço entre o fechamento de um candle e a abertura do seguinte. Comum em ações (o mercado fecha à noite); **raro em cripto**, que negocia 24/7 — mas acontece em CME (futuros de Bitcoin na bolsa de Chicago, que fecha no fim de semana).

## Como usar
A lógica é a mesma: zonas de desequilíbrio tendem a ser revisitadas, e a reação ali (ou a falta dela) é informação.

> [!dica] Na prática, quando alguém diz "imbalance" no SMC, quase sempre está falando de um FVG.
@summary
- Imbalance = termo geral; FVG = regra dos três candles; gap = espaço entre fechamento e abertura.
- Em cripto, gaps são raros (exceto no gráfico do CME).
@glossary
Imbalance: trecho de preço com forte domínio de um lado.
Gap: espaço entre o fechamento de um candle e a abertura do seguinte.
CME: bolsa de Chicago, onde há futuros de Bitcoin com horário de pregão.
@quiz
? Por que gaps são raros no gráfico de cripto das corretoras?
- (x) Porque o mercado de cripto negocia 24 horas por dia, 7 dias por semana :: Não há fechamento noturno.
- ( ) Porque são proibidos :: Não são.
- ( ) Porque não existe volume :: Existe volume.
= Sem pregão, sem gap de abertura.
? [tf] FVG é uma forma específica de imbalance.
- (x) Verdadeiro :: Definida pela regra dos três candles.
- ( ) Falso :: É exatamente isso.
= Todo FVG é imbalance; nem todo imbalance é chamado de FVG.

@@lesson m05-l20-order-blocks
title: Order Blocks
minutes: 7
objective: Identificar um Order Block válido e marcar sua zona.
lab: smc
@body
## A zona de origem
**Order Block (OB)** é o **último candle contrário** antes de um movimento forte que **rompe estrutura**. A ideia: ali teriam sido montadas as ordens que causaram o movimento, e o preço tende a reagir ao voltar.

::chart order-block

## Critérios de um OB válido
1. É o último candle oposto antes do deslocamento.
2. O deslocamento **rompeu estrutura** (BOS ou CHoCH).
3. Idealmente, deixou um **FVG**.
4. Ainda **não foi mitigado** (o preço não voltou a ele desde então).
5. Está do lado certo do range (discount para compras, premium para vendas).

## Como marcar
Do **corpo** à **mínima** (OB de alta) ou do corpo à **máxima** (OB de baixa). Alguns usam o candle inteiro; seja consistente.
@summary
- OB = último candle contrário antes de um deslocamento que rompe estrutura.
- Válido com BOS/CHoCH, FVG, não mitigado e na região certa.
- Marque de forma consistente.
@glossary
Order Block: último candle contrário antes de um movimento forte que rompe estrutura.
OB não mitigado: OB ao qual o preço ainda não voltou.
@quiz
? Qual destes é critério de um Order Block válido?
- (x) O movimento que saiu dele rompeu estrutura :: Sem quebra de estrutura, é só um candle.
- ( ) Qualquer candle vermelho numa alta :: Precisa de critérios.
- ( ) Já ter sido testado várias vezes :: OB mitigado perde força.
= Deslocamento + quebra de estrutura.
? [tf] Um OB que já foi mitigado várias vezes é mais forte.
- ( ) Verdadeiro :: Cada retorno consome as ordens.
- (x) Falso :: OB não mitigado é o preferido.
= Primeiro retorno costuma ter a melhor reação.

@@lesson m05-l21-bullish-ob
title: Bullish Order Block
minutes: 5
objective: Operar um Order Block de alta com entrada, stop e alvo.
lab: smc
@body
## Definição
**Bullish OB**: o **último candle de baixa** antes de um impulso de alta que rompeu estrutura.

::chart order-block

## Plano típico
- **Contexto**: tendência de alta no timeframe maior ou CHoCH de alta recente.
- **Entrada**: no retorno do preço à zona do OB (limitada no topo da zona ou após rejeição).
- **Stop**: abaixo da mínima do OB (com folga).
- **Alvo**: próximo BSL / topo anterior.
- **Invalidação**: fechamento abaixo do OB.
@summary
- Bullish OB = último candle de baixa antes do impulso de alta com quebra de estrutura.
- Entrada no retorno, stop abaixo, alvo no BSL.
@glossary
Bullish Order Block: Order Block que origina movimento de alta.
@quiz
? Onde fica o stop de uma compra em um Bullish OB?
- (x) Abaixo da mínima do OB, com folga :: Fechar abaixo invalida a zona.
- ( ) Acima do OB :: Seria acima da entrada.
- ( ) No topo anterior :: Isso é alvo.
= OB perdido = ideia falhou.
? [tf] O Bullish OB é o último candle de alta antes da queda.
- ( ) Verdadeiro :: Esse seria um Bearish OB.
- (x) Falso :: É o último candle de BAIXA antes do impulso de alta.
= Último candle contrário ao movimento.

@@lesson m05-l22-bearish-ob
title: Bearish Order Block
minutes: 5
objective: Operar um Order Block de baixa com entrada, stop e alvo.
lab: smc
@body
## Definição
**Bearish OB**: o **último candle de alta** antes de um impulso de baixa que rompeu estrutura.

## Plano típico
- **Contexto**: tendência de baixa ou CHoCH de baixa recente.
- **Entrada**: no retorno à zona do OB, preferencialmente na região de **premium**.
- **Stop**: acima da máxima do OB.
- **Alvo**: próximo SSL / fundo anterior.
- **Invalidação**: fechamento acima do OB.

## Exemplo ilustrativo
Preço em 100 sobe até 106 (varre topos), último candle verde entre 104 e 106, e então cai forte até 98, rompendo o último fundo. Bearish OB: 104–106. Venda no retorno a 104–105, stop 106,6, alvo 96 (fundos iguais). Risco ~2; retorno ~8,5.
@summary
- Bearish OB = último candle de alta antes do impulso de baixa com quebra de estrutura.
- Entrada no retorno, stop acima, alvo no SSL.
@glossary
Bearish Order Block: Order Block que origina movimento de baixa.
@quiz
? Um Bearish OB é:
- (x) O último candle de alta antes de um impulso de baixa que rompe estrutura :: Definição.
- ( ) O primeiro candle de baixa :: É o último contrário antes do movimento.
- ( ) Qualquer topo :: Precisa dos critérios.
= Último candle contrário + quebra de estrutura.
? Qual é a invalidação de uma venda em Bearish OB?
- (x) Fechamento acima do OB :: A zona não segurou.
- ( ) Um candle verde dentro da zona :: Ainda é reação esperada.
- ( ) Atingir o alvo :: Isso é sucesso.
= Fechou acima, saiu.

@@lesson m05-l23-breaker
title: Breaker Blocks
minutes: 5
objective: Entender o Breaker como OB que falhou e trocou de papel.
lab: smc
@body
## O OB que falhou
Um **Breaker Block** é um Order Block que **foi rompido** com força. Ele troca de papel — como a resistência que vira suporte:
- Um Bearish OB rompido para cima vira **Breaker de alta** (zona de compra no reteste).
- Um Bullish OB rompido para baixo vira **Breaker de baixa**.

::chart breaker

## Sequência típica (breaker de alta)
1. Preço faz um fundo, sobe, cria um topo (com um Bearish OB).
2. Cai e **varre** o fundo anterior (SSL).
3. Sobe com força e **rompe** o topo e o Bearish OB.
4. No reteste, o antigo Bearish OB vira suporte → **breaker**.
@summary
- Breaker = OB rompido que troca de papel.
- Costuma surgir após varredura + rompimento forte.
@glossary
Breaker Block: Order Block rompido que passa a funcionar no sentido oposto.
@quiz
? Um Bearish OB rompido para cima com força pode virar:
- (x) Breaker de alta, zona de compra no reteste :: Troca de papel.
- ( ) Bearish OB mais forte :: Ele falhou como resistência.
- ( ) FVG :: É outra estrutura.
= OB falhou → breaker.
? [tf] Breaker é parecido com a inversão de papéis de suporte e resistência.
- (x) Verdadeiro :: A lógica é a mesma.
- ( ) Falso :: É a mesma ideia com outro nome.
= Muitos conceitos SMC renomeiam ideias clássicas.

@@lesson m05-l24-mitigation
title: Mitigation Blocks
minutes: 4
objective: Diferenciar Mitigation Block de Breaker.
lab: smc
@body
## Quase um breaker
O **Mitigation Block** se parece com o Breaker, com uma diferença: **não há varredura** do fundo (ou topo) anterior.

| | Breaker | Mitigation |
|---|---|---|
| Varre a liquidez anterior? | sim (faz fundo mais baixo) | não (faz fundo mais alto) |
| Depois rompe o OB? | sim | sim |
| Uso no reteste | zona de entrada | zona de entrada |

## A ideia por trás do nome
Participantes que ficaram presos no OB original aproveitariam o retorno do preço para "mitigar" (reduzir) a perda, fechando posições — o que reforça a reação.

> [!atencao] São distinções finas. Na prática, o que importa é: houve quebra de estrutura, a zona está no lugar certo e o stop tem lógica?
@summary
- Mitigation: como breaker, mas sem varrer a liquidez anterior.
- Uso semelhante: zona de reteste após o rompimento.
@glossary
Mitigation Block: OB rompido sem varredura prévia da liquidez, usado como zona de reteste.
@quiz
? Qual é a diferença entre Breaker e Mitigation Block?
- (x) No breaker há varredura da liquidez anterior; no mitigation, não :: Fundo mais baixo x fundo mais alto.
- ( ) O mitigation só existe em ações :: Existe em qualquer mercado.
- ( ) Não há diferença nenhuma :: Há essa diferença de estrutura.
= Varredura é o ponto de distinção.
? [tf] O mais importante, em ambos, é a quebra de estrutura e um stop com lógica.
- (x) Verdadeiro :: Nomes importam menos que regras.
- ( ) Falso :: Regras objetivas valem mais que rótulos.
= Foque no plano.

@@lesson m05-l25-premium-discount
title: Premium e Discount
minutes: 6
objective: Dividir o range em premium e discount para escolher o lado certo da operação.
lab: smc
@body
## Caro e barato dentro do movimento
Pegue o último **range de swing** (do fundo ao topo de uma perna relevante) e divida ao meio (nível de **50%**, o "equilíbrio"):
- Acima de 50%: **premium** (caro) — região preferida para **vendas**.
- Abaixo de 50%: **discount** (barato) — região preferida para **compras**.

::chart premium-discount

## Como usar
- Em tendência de alta, compre FVG/OB que estejam em **discount**.
- Em tendência de baixa, venda FVG/OB em **premium**.
- Evite comprar em premium e vender em discount: a relação risco/retorno piora.

## Limitações
O resultado muda conforme os swings escolhidos. Use sempre o range do **timeframe de contexto**, definido por regras.
@summary
- 50% do range = equilíbrio.
- Premium (acima) para vendas; discount (abaixo) para compras.
- Range escolhido por regra, no timeframe de contexto.
@glossary
Premium: metade superior do range, região "cara".
Discount: metade inferior do range, região "barata".
Equilíbrio: nível de 50% do range.
@quiz
? [chart] Em tendência de alta, onde é preferível comprar?
- (x) Em discount, abaixo de 50% do range :: Melhor relação risco/retorno.
- ( ) Em premium, no topo :: Ali é região preferida para vendas.
- ( ) Exatamente no topo anterior :: Pior preço.
= Compra barata, venda cara.
~ chart premium-discount
? [calc] Range de 100 (fundo) a 120 (topo). Qual é o equilíbrio?
- (x) 110 :: Metade do range.
- ( ) 105 :: Isso é 25%.
- ( ) 120 :: É o topo.
= (100 + 120) ÷ 2.

@@lesson m05-l26-fib-estrutura
title: Fibonacci aplicado à estrutura
minutes: 5
objective: Usar Fibonacci para refinar zonas de premium e discount.
lab: estrategia
@body
## Juntando as ferramentas
Trace o Fibonacci do **fundo ao topo** da perna que fez o BOS (em alta):
- **50%** = equilíbrio (premium/discount).
- **61,8%–78,6%**: o chamado **OTE** (*Optimal Trade Entry*) em parte do material SMC — região "profunda" de discount.

## Confluência ideal (exemplo de compra)
- FVG ou Bullish OB **dentro** da zona 61,8–78,6%.
- Abaixo do equilíbrio (discount).
- Estrutura externa de alta.
- Liquidez acima como alvo.

::chart fibonacci

> [!atencao] Mais confluências não significa certeza, e procurar "a zona perfeita" faz você perder operações e cair em análise excessiva. Defina **quais** confluências são obrigatórias no seu plano.
@summary
- Fibonacci da perna do BOS marca equilíbrio e OTE (61,8–78,6%).
- Confluência: FVG/OB + discount + estrutura + liquidez como alvo.
@glossary
OTE: Optimal Trade Entry, zona entre 61,8% e 78,6% de retração.
@quiz
? Em uma compra, qual combinação representa boa confluência?
- (x) Bullish OB dentro da zona 61,8–78,6%, em discount, com estrutura de alta :: Vários motivos alinhados.
- ( ) Comprar no topo, em premium, contra a estrutura :: Tudo desalinhado.
- ( ) Qualquer candle verde :: Sem critério.
= Confluência = motivos independentes alinhados.
? [tf] Quanto mais confluências, maior a certeza de acerto.
- ( ) Verdadeiro :: Aumenta a probabilidade, nunca dá certeza.
- (x) Falso :: Não existe certeza.
= Defina confluências obrigatórias e respeite o stop.

@@lesson m05-l27-confluencias
title: Confluências
minutes: 5
objective: Montar uma lista objetiva de confluências para o seu plano.
@body
## Confluência é independência
Duas ferramentas feitas do mesmo dado (por exemplo, duas médias quase iguais) **não** são duas confluências. Bons motivos são **independentes**:

| Tipo | Exemplos |
|---|---|
| Contexto | tendência do timeframe maior, estrutura externa |
| Local | OB, FVG, suporte/resistência, premium/discount |
| Liquidez | varredura recente, liquidez como alvo |
| Gatilho | CHoCH/BOS interno, candle de rejeição |
| Fluxo | volume, VWAP |
| Risco | stop lógico, R:R ≥ 2 |

## Um checklist simples (exemplo)
Obrigatórios: contexto a favor + zona válida + stop lógico + R:R ≥ 2.
Opcionais (pelo menos 1): varredura recente, FVG junto do OB, volume no deslocamento.

Escreva o seu e **não mude no meio do trade**.
@summary
- Confluências precisam ser independentes.
- Contexto, local, liquidez, gatilho, fluxo e risco.
- Checklist escrito com obrigatórios e opcionais.
@glossary
Checklist operacional: lista objetiva de condições para entrar em uma operação.
@quiz
? Qual par de motivos é mais independente?
- (x) Estrutura de alta no 4h e varredura de liquidez no 15m :: Informações diferentes.
- ( ) EMA 20 e EMA 21 :: Praticamente o mesmo dado.
- ( ) RSI 14 e RSI 15 :: Quase idênticos.
= Confluência real vem de fontes diferentes.
? [tf] O checklist pode ser alterado durante a operação para justificar ficar posicionado.
- ( ) Verdadeiro :: Isso é racionalização.
- (x) Falso :: O checklist é decidido antes.
= Plano antes, execução depois.

@@lesson m05-l28-analise-smc
title: Como montar uma análise utilizando SMC
minutes: 10
objective: Executar uma análise completa, de cima para baixo, com invalidação.
lab: smc, estrutura
@body
## Roteiro em 7 passos
1. **Timeframe de contexto (4h/diário)**: estrutura externa — alta, baixa ou lateral?
2. **Range atual**: marque o swing e o equilíbrio (premium/discount).
3. **Liquidez**: onde estão BSL e SSL? EQH/EQL? Máximas e mínimas do dia anterior?
4. **Zonas**: OB e FVG não mitigados no lado certo (discount para compra, premium para venda).
5. **Timeframe de execução (15m/5m)**: espere o preço chegar na zona e mostrar **gatilho** (varredura + CHoCH/MSS interno).
6. **Plano**: entrada, stop além da zona/pavio, alvos na liquidez oposta, R:R mínimo, risco em % do capital.
7. **Invalidação**: o que faria você **não** entrar ou sair antes? (ex.: fechamento abaixo do OB, notícia relevante).

::chart smc-setup

## Exemplo ilustrativo (gráfico acima)
- Contexto: alta (HH/HL).
- Preço corrige até discount e **varre** o fundo interno (SSL).
- Fecha de volta acima e faz **MSS** interno, deixando FVG.
- Entrada no FVG, stop abaixo do pavio da varredura, alvo no BSL acima do último topo.

## Depois do trade
Registre no **diário** (Módulo 07): a zona, o gatilho, o resultado e se você seguiu o plano. É assim que um método vira estatística.
@summary
- Contexto → range → liquidez → zonas → gatilho → plano → invalidação.
- Entrada só com gatilho na zona certa.
- Registre tudo no diário.
@glossary
Análise top-down: análise do timeframe maior para o menor.
@quiz
? Qual é a ordem correta de uma análise SMC?
- (x) Contexto → range → liquidez → zonas → gatilho → plano → invalidação :: De cima para baixo.
- ( ) Gatilho no 1m → depois ver o contexto :: Contexto vem primeiro.
- ( ) Entrar e depois definir o stop :: O stop é parte do plano.
= Top-down, com plano antes da entrada.
? [tf] Na leitura SMC, a entrada deve acontecer quando o preço chega na zona, mesmo sem gatilho.
- ( ) Verdadeiro :: O gatilho no timeframe menor reduz entradas ruins.
- (x) Falso :: Zona + gatilho.
= Esperar o gatilho é parte do método.

@@exam
? [chart] O que está acontecendo no gráfico?
- (x) Um BOS de alta: fechamento acima do último topo :: Continuação.
- ( ) Um CHoCH de baixa :: Seria quebra do último fundo.
- ( ) Uma varredura sem fechamento :: Houve fechamento além.
= BOS confirma continuação.
~ chart structure-bos
? [chart] Numa alta, o preço fecha abaixo do último HL. Isso é:
- (x) CHoCH :: Primeira quebra contra a tendência.
- ( ) BOS :: BOS é a favor.
- ( ) FVG :: FVG é desequilíbrio entre pavios.
= CHoCH = mudança de caráter.
~ chart structure-choch
? Onde fica a Buy Side Liquidity?
- (x) Acima de topos :: Stops de vendidos e buy stops.
- ( ) Abaixo de fundos :: Ali fica o SSL.
- ( ) Dentro do FVG :: Não é a definição.
= BSL acima, SSL abaixo.
? [calc] Candle 1 mínima 80, candle 3 máxima 78, num movimento forte de baixa. O FVG de baixa fica entre:
- (x) 78 e 80 :: Entre a máxima do 3 e a mínima do 1.
- ( ) 80 e 82 :: Fora do intervalo.
- ( ) Não há FVG :: Há, a máxima do 3 está abaixo da mínima do 1.
= FVG de baixa = [máxima do 3, mínima do 1].
? O que torna um Order Block mais confiável?
- (x) Ter originado um movimento que rompeu estrutura e ainda não ter sido mitigado :: Critérios centrais.
- ( ) Ser o maior candle do gráfico :: Tamanho sozinho não basta.
- ( ) Ter sido tocado muitas vezes :: Cada toque consome ordens.
= Quebra de estrutura + não mitigado.
? [chart] Onde é preferível vender em uma tendência de baixa?
- (x) Em premium, acima do equilíbrio do range :: Melhor relação risco/retorno.
- ( ) Em discount :: Pior região para vender.
- ( ) No fundo anterior :: É alvo, não entrada.
= Vende caro, compra barato.
~ chart premium-discount
? [chart] Pavio abaixo de fundos iguais e fechamento de volta acima. Leitura:
- (x) Varredura do sell side liquidity :: Possível gatilho de compra com confirmação.
- ( ) Rompimento de baixa confirmado :: Não fechou abaixo.
- ( ) BOS de alta :: Não rompeu topo.
= Sweep: além e de volta.
~ chart liquidity-sweep
? Qual é a diferença entre Breaker e Mitigation Block?
- (x) O breaker vem após varrer a liquidez anterior; o mitigation, não :: Fundo mais baixo x mais alto.
- ( ) Só o breaker rompe estrutura :: Ambos envolvem rompimento.
- ( ) Nenhuma :: Há a diferença da varredura.
= Varredura é o diferencial.
? [tf] O SMC tem comprovação científica de vantagem consistente por si só.
- ( ) Verdadeiro :: Não há estudos sólidos que comprovem.
- (x) Falso :: Trate como linguagem de leitura e valide suas regras.
= Teste antes de confiar.
? Qual é a melhor proteção contra stop hunt?
- (x) Stop no ponto de invalidação com folga técnica e quantidade ajustada :: Risco igual, stop menos óbvio.
- ( ) Não usar stop :: Risco ilimitado.
- ( ) Stop exatamente no fundo :: Lugar mais óbvio.
= Folga + tamanho.
? Em uma compra após sweep de SSL, o stop fica:
- (x) Abaixo do pavio da varredura :: É a invalidação.
- ( ) Acima do topo :: É alvo.
- ( ) Na metade do candle :: Sem lógica.
= Pavio da varredura = invalidação.
? O que significa MSS na leitura ICT?
- (x) Quebra de estrutura contra a tendência após varredura de liquidez e com deslocamento :: Mais intenção que um CHoCH lento.
- ( ) Continuação de tendência :: Isso é BOS.
- ( ) Um tipo de média móvel :: Não é indicador.
= Varredura + deslocamento + quebra.
? [tf] Estrutura interna de baixa dentro de uma alta maior significa reversão confirmada.
- ( ) Verdadeiro :: Pode ser só uma correção.
- (x) Falso :: A estrutura externa define a tendência.
= Externa manda.
? Duas confluências independentes são, por exemplo:
- (x) Estrutura de alta no 4h e FVG em discount no 1h :: Fontes diferentes de informação.
- ( ) EMA 50 e EMA 51 :: Quase o mesmo dado.
- ( ) Dois RSIs com períodos parecidos :: Redundantes.
= Independência é o que dá valor.
? Qual é o primeiro passo de uma análise SMC?
- (x) Definir a estrutura do timeframe de contexto :: Tudo parte da direção.
- ( ) Procurar FVG no 1 minuto :: Sem contexto.
- ( ) Escolher a alavancagem :: Vem depois do plano.
= Top-down.
