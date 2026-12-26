@@module m03-spot-futures
code: Módulo 03
title: Mercado Spot e Futures
subtitle: Margem, alavancagem, liquidação, funding, LONG, SHORT, stop e alvo — e como montar uma ordem sem erro.
level: iniciante
pass_pct: 70
exam_size: 14
completion: Concluir todas as aulas, praticar no simulador e atingir pelo menos 70% na avaliação do módulo.
objective: Diferenciar Spot e Futures e entender o contrato perpétuo.
objective: Calcular margem, alavancagem, PnL e o preço aproximado de liquidação.
objective: Montar uma ordem completa (lado, tipo, quantidade, stop e alvo) em ambiente simulado.
objective: Conhecer os tipos de ordem avançados e os erros mais comuns.
@description
Futures é onde o iniciante mais perde dinheiro — e também onde estão as Calls VIP do TRADEON. Por isso este módulo é detalhado. **Toda a prática é feita no simulador da Academy e no Trading Lab, sem dinheiro real.** Lembre: residentes no Brasil não têm acesso a derivativos na Bybit desde 2026 (Módulo 02, aula 2). As telas mostradas são **ilustrações esquemáticas**, baseadas no padrão das corretoras, e não capturas reais.
@videos
- Pacote inicial de trading da Bybit (guia oficial) | Bybit Learn | https://learn.bybit.com/pt-PT/bybit-guide/bybit-trading-starter-pack | Conceitos de derivativos, tipos de ordem e fechamento de posições, segundo a própria corretora. | | 2026-11-29
- Pesquisa direcionada: alavancagem e liquidação explicadas | YouTube (pesquisa) | https://www.youtube.com/results?search_query=alavancagem+margem+liquida%C3%A7%C3%A3o+futuros+cripto+explica%C3%A7%C3%A3o | Vídeos complementares em português. | |

@@lesson m03-l01-spot
title: O que é mercado Spot?
minutes: 6
objective: Entender a compra e venda à vista, com entrega imediata do ativo.
@body
## Comprar e ter
No **Spot** (mercado à vista) você compra o ativo e ele passa a ser seu na hora. Comprou 0,01 BTC com USDT? Os 0,01 BTC aparecem na sua conta e você pode guardá-los, vendê-los ou sacá-los.

## Características
- **Sem alavancagem** (no Spot simples): você só compra com o dinheiro que tem.
- **Sem liquidação**: se o preço cair 50%, você tem um prejuízo de 50% no papel, mas continua com o ativo.
- **Lucro só na alta**: no Spot simples, você ganha se o preço subir depois da compra.
- **Sem prazo**: pode manter por quanto tempo quiser.

> [!exemplo] Ilustrativo: você compra 1 ETH a 3.000 USDT. Se subir para 3.300, o ganho é +300 USDT (+10%). Se cair para 2.700, o prejuízo é −300 USDT (−10%) — e você ainda tem o 1 ETH.

## Para quem é
É o ponto de partida natural: o risco máximo é o valor investido, e não existe o risco de liquidação. Ainda assim, quedas grandes acontecem e exigem plano de saída.
@summary
- Spot = compra à vista; o ativo é seu.
- Sem alavancagem e sem liquidação; o risco máximo é o valor investido.
- Ganha na alta, perde na queda.
@glossary
Mercado Spot: mercado à vista, com entrega imediata do ativo.
Prejuízo no papel: perda ainda não realizada, porque a posição não foi vendida.
@quiz
? No Spot simples, o que acontece se o preço cair 40% depois da compra?
- (x) Você tem prejuízo de 40% no papel, mas continua com o ativo :: Não há liquidação no Spot simples.
- ( ) Sua posição é liquidada :: Liquidação é coisa de posição alavancada.
- ( ) Você perde mais do que investiu :: No Spot simples a perda máxima é o valor investido.
= Spot sem alavancagem limita a perda ao capital aplicado.
? [tf] No Spot simples é possível lucrar com a queda do preço.
- ( ) Verdadeiro :: Para ganhar na queda é preciso vender a descoberto (short), que é feito com derivativos ou margem.
- (x) Falso :: No Spot simples você ganha quando o preço sobe.
= Short é recurso de derivativos e margem.

@@lesson m03-l02-futures
title: O que é mercado Futures?
minutes: 7
objective: Entender o que é um contrato futuro e por que ele permite operar alta e baixa com margem.
@body
## Um contrato sobre o preço
No mercado **Futures** você não compra o ativo: você negocia um **contrato** cujo valor acompanha o preço do ativo. Ganha ou perde a **diferença de preço** entre a abertura e o fechamento da posição.

## O que isso permite
- **Operar a alta (LONG) e a baixa (SHORT)** com a mesma facilidade.
- **Usar margem**: você deposita uma garantia menor que o valor total da posição.
- **Alavancagem**: posição maior que o seu capital — com risco multiplicado.

## Tipos de contrato
| | Futuro com vencimento | Perpétuo |
|---|---|---|
| Prazo | tem data de vencimento | não vence |
| Ajuste ao preço à vista | converge no vencimento | via funding rate periódica |
| Exemplo | mini-índice na B3 | BTCUSDT perpétuo |

> [!risco] Em Futures você pode perder toda a margem da operação em pouco tempo. Com margem cruzada, a perda pode atingir o saldo da conta. Entenda margem e liquidação antes de qualquer posição.
@summary
- Futures = contratos sobre o preço, não o ativo em si.
- Permitem LONG e SHORT, com margem e alavancagem.
- Há futuros com vencimento e perpétuos (sem vencimento).
@glossary
Contrato futuro: acordo de compra ou venda de um ativo por um preço, com liquidação financeira da diferença.
Contrato perpétuo: contrato futuro sem data de vencimento.
Margem: garantia depositada para manter uma posição alavancada.
@quiz
? O que você negocia no mercado Futures?
- ( ) O próprio ativo, que vai para a sua carteira :: Isso é Spot.
- (x) Um contrato cujo valor acompanha o preço do ativo :: Você ganha ou perde a variação.
- ( ) Uma ação da corretora :: Não tem relação.
= Futures é exposição ao preço via contrato.
? [tf] Em Futures é possível ganhar com a queda do preço.
- (x) Verdadeiro :: Com uma posição SHORT.
- ( ) Falso :: SHORT é justamente isso.
= LONG ganha na alta; SHORT ganha na baixa.

@@lesson m03-l03-diferencas
title: Diferenças entre Spot e Futures
minutes: 6
objective: Comparar os dois mercados em risco, custos e uso.
@body
## Lado a lado
| | Spot | Futures |
|---|---|---|
| Você possui o ativo? | sim | não, possui um contrato |
| Ganha na queda? | não (Spot simples) | sim, com SHORT |
| Alavancagem | não | sim |
| Liquidação | não | sim |
| Custos extras | taxa de negociação | taxa + funding (perpétuos) |
| Saque do ativo | pode sacar | não há ativo para sacar |
| Perda máxima | valor investido | margem (isolada) ou saldo da conta (cruzada) |

## Quando cada um faz sentido
- **Spot**: acumular um ativo, prazos longos, quem está começando.
- **Futures**: operações de curto prazo, proteção (*hedge*) de uma carteira, operar baixas — sempre com stop e risco pequeno.

## O erro clássico
Usar Futures com alavancagem alta para "ganhar mais rápido". O mesmo movimento que multiplica o ganho multiplica a perda, e a liquidação pode acontecer em movimentos que, no Spot, seriam apenas oscilações normais.
@summary
- Spot: possui o ativo, sem alavancagem e sem liquidação.
- Futures: contrato, permite SHORT e alavancagem, tem liquidação e funding.
- Futures exige stop e risco pequeno sempre.
@glossary
Hedge: operação para proteger uma carteira contra uma queda.
@quiz
? Em qual mercado existe risco de liquidação?
- ( ) Spot simples :: Sem alavancagem não há liquidação.
- (x) Futures :: Posições com margem podem ser liquidadas.
- ( ) Nos dois :: Só em produtos com margem/alavancagem.
= Liquidação é consequência da margem.
? [tf] Em Futures você pode sacar o BTC do contrato para uma carteira.
- ( ) Verdadeiro :: Não existe BTC entregue no contrato perpétuo.
- (x) Falso :: Você possui um contrato, não o ativo.
= Para ter o ativo, é preciso comprar no Spot.

@@lesson m03-l04-perpetuo
title: O que é contrato perpétuo?
minutes: 7
objective: Entender como o perpétuo acompanha o preço do Spot sem vencimento.
@body
## Futuro sem vencimento
O **contrato perpétuo** é o derivativo mais negociado do mercado cripto. Ele não vence, então você pode manter a posição pelo tempo que quiser — desde que tenha margem.

## Como ele não "descola" do Spot
Sem vencimento, nada obrigaria o preço do contrato a convergir para o preço à vista. A solução é a **funding rate** (aula 10): pagamentos periódicos entre quem está comprado e quem está vendido, que empurram o preço do perpétuo de volta para perto do Spot.

## Três preços que você vai ver
| Preço | O que é | Usado para |
|---|---|---|
| Último preço | último negócio do contrato | gráfico, execução |
| Preço de marcação (*mark price*) | preço "justo" calculado a partir de índices | PnL não realizado e **liquidação** |
| Preço de índice | média do preço à vista em várias corretoras | cálculo do mark price |

> [!atencao] A liquidação usa o **preço de marcação**, não o último preço. Isso evita que um pavio isolado em uma corretora liquide todo mundo — mas não elimina o risco.

## Contratos lineares e inversos
- **Lineares (USDT-M)**: margem e lucro em USDT (ex.: BTCUSDT). São os usados nas Calls VIP.
- **Inversos (Coin-M)**: margem e lucro na própria moeda (ex.: BTCUSD com margem em BTC).
@summary
- Perpétuo = futuro sem vencimento.
- A funding rate mantém o preço perto do Spot.
- Liquidação usa o preço de marcação.
- Lineares (USDT) x inversos (moeda).
@glossary
Mark price: preço de marcação usado para calcular PnL não realizado e liquidação.
Preço de índice: média de preços à vista de várias corretoras.
Contrato linear: contrato com margem e liquidação em stablecoin.
Contrato inverso: contrato com margem e liquidação na própria criptomoeda.
@quiz
? Qual preço é usado para disparar a liquidação?
- ( ) Último preço negociado :: É usado para execução e gráfico.
- (x) Preço de marcação (mark price) :: Calculado a partir de índices.
- ( ) Preço de abertura do dia :: Não tem relação.
= O mark price protege contra manipulação em uma única corretora.
? O que mantém o preço do perpétuo próximo do preço à vista?
- (x) A funding rate :: Pagamentos periódicos entre comprados e vendidos.
- ( ) O vencimento mensal :: Perpétuos não vencem.
- ( ) A taxa de saque :: Não tem relação.
= Funding é o mecanismo de ancoragem do perpétuo.

@@lesson m03-l05-margem
title: O que é margem?
minutes: 7
objective: Entender margem inicial, margem de manutenção e por que a margem é o seu risco real.
@body
## A garantia da posição
**Margem** é o dinheiro que você separa como garantia para abrir e manter uma posição. Com margem, você controla um **valor nocional** maior do que o depositado.

## Os dois níveis
- **Margem inicial**: o mínimo para abrir a posição. É o valor nocional dividido pela alavancagem.
- **Margem de manutenção**: o mínimo para mantê-la aberta. Se o seu saldo de margem (considerando o prejuízo) cair abaixo dela, a posição é **liquidada**.

## Fórmulas
- Valor nocional = quantidade × preço
- Margem inicial = valor nocional ÷ alavancagem

> [!exemplo] Ilustrativo: posição de 0,1 BTC a 60.000 USDT → nocional de 6.000 USDT. Com alavancagem 10×, a margem inicial é 600 USDT. Uma queda de ~10% no preço consome praticamente toda essa margem.

::fig margin-bar

## O ponto que muda tudo
O risco da operação não é a margem que você colocou: é **a distância até o stop** multiplicada pela quantidade. A margem só define quanto prejuízo cabe antes da liquidação. Você vai aprender a calcular isso no Módulo 07.
@summary
- Margem = garantia; nocional = quantidade × preço.
- Margem inicial = nocional ÷ alavancagem.
- Abaixo da margem de manutenção, a posição é liquidada.
@glossary
Valor nocional: valor total da posição (quantidade × preço).
Margem inicial: margem necessária para abrir a posição.
Margem de manutenção: margem mínima para manter a posição aberta.
@quiz
? [calc] Posição de 2 ETH a 3.000 USDT com alavancagem 5×. Qual é a margem inicial?
- ( ) 6.000 USDT :: Esse é o valor nocional.
- (x) 1.200 USDT :: 6.000 ÷ 5.
- ( ) 600 USDT :: Isso seria alavancagem 10×.
= Nocional 2 × 3.000 = 6.000; margem = 6.000 ÷ 5 = 1.200.
? O que acontece quando a margem cai abaixo da margem de manutenção?
- (x) A posição é liquidada :: O sistema encerra a posição.
- ( ) A corretora aumenta a alavancagem :: Não é isso.
- ( ) Nada :: A liquidação é automática.
= Margem de manutenção é a linha de liquidação.

@@lesson m03-l06-alavancagem
title: O que é alavancagem?
minutes: 8
objective: Entender que alavancagem multiplica ganhos e perdas na mesma proporção.
@body
## Um multiplicador nos dois sentidos
**Alavancagem** é a relação entre o valor da posição e a margem usada. Com 10×, cada 1% de variação do preço vira ~10% de variação sobre a margem.

| Alavancagem | Variação do preço | Resultado sobre a margem |
|---|---|---|
| 1× | −5% | −5% |
| 5× | −5% | −25% |
| 10× | −5% | −50% |
| 20× | −5% | −100% (liquidação) |
| 50× | −2% | −100% (liquidação) |

## A alavancagem não muda o risco se o stop e a quantidade forem os mesmos
Isso é contraintuitivo e muito importante: se você abre **a mesma quantidade** com o **mesmo stop**, o prejuízo em dinheiro no stop é **igual** com 3× ou com 20×. A alavancagem muda apenas **quanta margem fica presa** e **quão perto fica a liquidação**. O que define o risco é o tamanho da posição e a distância do stop.

O problema é que alavancagem alta **convida** o iniciante a abrir posições grandes demais — e aí o risco explode.

> [!risco] Alavancagem alta + sem stop = a forma mais rápida de zerar uma conta. Nas Calls VIP e nesta formação, a alavancagem é ferramenta de eficiência de margem, nunca de "ganhar mais".
@summary
- Alavancagem multiplica o efeito do preço sobre a margem.
- Com a mesma quantidade e o mesmo stop, o prejuízo em dinheiro é igual em qualquer alavancagem.
- Alavancagem alta aproxima a liquidação e incentiva posições grandes demais.
@glossary
Alavancagem: relação entre o valor da posição e a margem.
Eficiência de margem: usar menos margem para a mesma posição, deixando saldo livre.
@quiz
? Com alavancagem 10×, uma queda de 3% no preço de uma posição LONG representa sobre a margem:
- ( ) −3% :: Isso seria sem alavancagem.
- (x) cerca de −30% :: 3% × 10.
- ( ) −0,3% :: A alavancagem multiplica, não divide.
= Variação do preço × alavancagem ≈ variação sobre a margem.
? [tf] Com a mesma quantidade e o mesmo stop, o prejuízo em dinheiro no stop é o mesmo com 3× ou com 20×.
- (x) Verdadeiro :: O prejuízo depende de quantidade × distância do stop.
- ( ) Falso :: A alavancagem muda a margem presa e a distância da liquidação, não o prejuízo no stop.
= O risco real é quantidade × distância do stop.

@@lesson m03-l07-isolada
title: O que é margem isolada?
minutes: 6
objective: Entender como a margem isolada limita a perda de cada posição.
@body
## Cada posição com sua própria garantia
Na **margem isolada**, cada posição usa apenas a margem que você atribuiu a ela. Se for liquidada, você perde **só aquela margem** — o resto do saldo fica protegido.

## Vantagens
- Perda máxima de cada posição é conhecida.
- Uma operação ruim não contamina as outras.
- Ideal para iniciantes e para seguir uma call específica.

## Desvantagens
- Liquidação mais próxima, porque a posição não usa o restante do saldo como reforço.
- Exige atenção para não colocar margem demais "para não liquidar".

::fig isolated-cross

> [!dica] Adicionar margem a uma posição perdedora para "afastar a liquidação" é, muitas vezes, aumentar o prejuízo. O stop é que deve encerrar a operação, não a liquidação.
@summary
- Isolada: perda limitada à margem daquela posição.
- Protege o restante do saldo; liquidação fica mais próxima.
- Recomendada para quem está começando.
@glossary
Margem isolada: modo em que cada posição usa somente a margem atribuída a ela.
@quiz
? Na margem isolada, se a posição for liquidada, você perde:
- (x) A margem atribuída àquela posição :: O restante do saldo fica protegido.
- ( ) Todo o saldo da conta :: Isso pode acontecer na cruzada.
- ( ) Nada :: A liquidação consome a margem.
= Isolada limita o estrago a cada posição.
? [tf] Adicionar margem a uma posição perdedora é sempre uma boa forma de gestão de risco.
- ( ) Verdadeiro :: Normalmente só aumenta o valor em risco.
- (x) Falso :: O stop planejado deve encerrar a operação.
= Respeitar o stop é melhor do que alimentar uma posição perdedora.

@@lesson m03-l08-cruzada
title: O que é margem cruzada?
minutes: 6
objective: Entender como a margem cruzada compartilha o saldo entre posições e por que é mais arriscada para iniciantes.
@body
## O saldo inteiro como garantia
Na **margem cruzada**, todo o saldo disponível da conta de trading serve de garantia para as posições abertas. Um prejuízo grande em uma posição pode consumir o saldo que sustentaria as outras.

## Quando é usada
Por traders experientes que mantêm várias posições relacionadas (por exemplo, uma posição e seu *hedge*) e querem evitar liquidações isoladas.

## O risco para iniciantes
- A liquidação fica mais distante, o que dá falsa sensação de segurança.
- Quando acontece, pode levar **todo o saldo da conta de trading**.
- Torna mais difícil saber quanto se está arriscando em cada operação.

| | Isolada | Cruzada |
|---|---|---|
| Garantia | margem da posição | saldo da conta |
| Perda máxima | margem da posição | saldo da conta |
| Liquidação | mais próxima | mais distante |
| Indicada para | iniciantes, calls | posições combinadas, experientes |
@summary
- Cruzada usa todo o saldo como garantia.
- Liquidação mais distante, mas pode levar o saldo inteiro.
- Para iniciantes, prefira isolada.
@glossary
Margem cruzada: modo em que o saldo inteiro da conta serve de garantia às posições.
@quiz
? Qual é o principal risco da margem cruzada para iniciantes?
- (x) Uma liquidação pode consumir todo o saldo da conta de trading :: O saldo inteiro é garantia.
- ( ) Não é possível abrir SHORT :: É possível.
- ( ) As taxas são o dobro :: O modo de margem não dobra a taxa.
= Cruzada mistura o risco de todas as posições.
? [tf] Na margem cruzada, a liquidação tende a ficar mais distante do que na isolada.
- (x) Verdadeiro :: O saldo extra funciona como reforço.
- ( ) Falso :: É justamente o reforço do saldo que afasta a liquidação.
= Mais distante, porém com perda potencial maior.

@@lesson m03-l09-liquidacao
title: O que é liquidação?
minutes: 8
objective: Entender a liquidação e estimar o preço de liquidação de uma posição.
@body
## Encerramento forçado
**Liquidação** é o encerramento automático da posição pela corretora quando a margem não é mais suficiente para cobrir o prejuízo. Você perde a margem daquela posição (na isolada) e ainda pode pagar uma taxa de liquidação.

## Estimativa simples (margem isolada, sem taxas)
- LONG: preço de liquidação ≈ entrada × (1 − 1/alavancagem + margem de manutenção)
- SHORT: preço de liquidação ≈ entrada × (1 + 1/alavancagem − margem de manutenção)

| Alavancagem | LONG: queda até liquidar (aprox.) |
|---|---|
| 2× | ~50% |
| 5× | ~20% |
| 10× | ~10% |
| 25× | ~4% |
| 50× | ~2% |
| 100× | ~1% |

O valor exato depende da margem de manutenção, das taxas e das regras da corretora — **a corretora mostra o preço de liquidação estimado antes de você confirmar a ordem**. Leia sempre.

::fig liquidation

## A regra desta formação
**O stop sempre deve estar muito antes da liquidação.** Se a liquidação vem antes do stop, a alavancagem está alta demais para aquele plano.

> [!risco] Em movimentos muito rápidos, a liquidação pode ser executada a um preço pior do que o estimado. Em produtos de margem cruzada, isso pode consumir mais saldo do que você imaginava.
@summary
- Liquidação = encerramento forçado por falta de margem.
- Quanto maior a alavancagem, menor a distância até a liquidação.
- Stop sempre antes da liquidação.
@glossary
Liquidação: fechamento automático de uma posição por margem insuficiente.
Preço de liquidação: nível de preço em que a liquidação é disparada.
@quiz
? [calc] LONG com alavancagem 10×, entrada 100. Aproximadamente, em que preço ocorreria a liquidação (ignorando taxas e manutenção)?
- ( ) 50 :: Isso seria com 2×.
- (x) 90 :: Queda de ~10% com 10×.
- ( ) 99 :: Isso seria ~100×.
= 100 × (1 − 1/10) = 90.
? Qual destas situações mostra alavancagem alta demais para o plano?
- (x) O preço de liquidação está antes do stop :: A liquidação encerraria a operação antes do stop.
- ( ) O stop está antes da liquidação :: Essa é a situação correta.
- ( ) A posição tem take profit :: Não tem relação.
= Se a liquidação vem primeiro, reduza a alavancagem ou a posição.

@@lesson m03-l10-funding
title: O que é funding rate?
minutes: 7
objective: Entender quem paga e quem recebe o funding e quanto ele custa ao longo do tempo.
@body
## Pagamentos entre traders
A **funding rate** é uma taxa trocada periodicamente **entre os próprios traders** (não é taxa da corretora):
- **Funding positivo**: quem está **LONG paga** quem está SHORT. Acontece quando o perpétuo está acima do Spot.
- **Funding negativo**: quem está **SHORT paga** quem está LONG.

Em muitos contratos, a cobrança acontece **a cada 8 horas**; alguns têm intervalos diferentes. A tela do contrato mostra a taxa atual e o horário da próxima cobrança.

## Quanto custa
O valor é aplicado sobre o **valor nocional** da posição, não sobre a margem.

> [!exemplo] Ilustrativo: posição LONG de 10.000 USDT nocionais, funding de +0,01% a cada 8 horas → você paga 1 USDT a cada 8 horas, ~3 USDT por dia, ~90 USDT em 30 dias. Com alavancagem alta e margem pequena, isso pesa muito.

## O que o funding diz sobre o mercado
Funding muito positivo por muito tempo indica muita gente comprada com alavancagem. Isso não prevê o futuro, mas sinaliza posições "lotadas", que podem ser liquidadas em cascata se o preço virar.
@summary
- Funding é trocado entre comprados e vendidos, periodicamente.
- Positivo: LONG paga SHORT. Negativo: SHORT paga LONG.
- Incide sobre o nocional; pesa em posições longas no tempo.
@glossary
Funding rate: taxa periódica entre comprados e vendidos em contratos perpétuos.
Posição lotada: muitos traders do mesmo lado, com alavancagem.
@quiz
? Com funding positivo, quem paga?
- (x) Quem está LONG :: Paga para quem está SHORT.
- ( ) Quem está SHORT :: Isso acontece com funding negativo.
- ( ) A corretora :: O funding é entre traders.
= Positivo: comprados pagam vendidos.
? [calc] Nocional de 5.000 USDT e funding de 0,01% por período. Quanto você paga por período?
- (x) 0,50 USDT :: 5.000 × 0,0001.
- ( ) 5 USDT :: Isso seria 0,1%.
- ( ) 50 USDT :: Isso seria 1%.
= O funding incide sobre o valor nocional.

@@lesson m03-l11-pnl
title: O que é PnL?
minutes: 7
objective: Calcular lucro e prejuízo realizados e não realizados, e o ROI sobre a margem.
@body
## Profit and Loss
**PnL** é o resultado da posição.
- **Não realizado**: enquanto a posição está aberta, calculado pelo preço de marcação. Muda a cada segundo.
- **Realizado**: o que fica depois de fechar (total ou parcial), já com taxas e funding.

## Fórmulas (contrato linear, em USDT)
- LONG: PnL = (preço de saída − preço de entrada) × quantidade
- SHORT: PnL = (preço de entrada − preço de saída) × quantidade
- ROI sobre a margem = PnL ÷ margem inicial

> [!exemplo] Ilustrativo: LONG de 0,05 BTC a 60.000, saída a 61.200. PnL = 1.200 × 0,05 = **+60 USDT** (antes das taxas). Com 10×, a margem foi 300 USDT → ROI de +20%. O mesmo trade com 20× mostraria ROI de +40% — **mas o lucro em dinheiro é o mesmo: 60 USDT**.

## Cuidado com o ROI
Corretoras destacam o ROI em %. Ele cresce com a alavancagem e engana: o que importa é o resultado **em dinheiro** e **em relação ao seu capital total**, não à margem.
@summary
- PnL não realizado (posição aberta) x realizado (posição fechada).
- LONG: (saída − entrada) × qtd. SHORT: (entrada − saída) × qtd.
- ROI sobre margem cresce com alavancagem; avalie em dinheiro e sobre o capital.
@glossary
PnL: lucro ou prejuízo (Profit and Loss).
PnL não realizado: resultado de uma posição ainda aberta.
ROI: retorno sobre o valor aplicado (aqui, sobre a margem).
@quiz
? [calc] SHORT de 1 ETH a 3.000, fechado a 2.850. Qual é o PnL bruto?
- (x) +150 USDT :: (3.000 − 2.850) × 1.
- ( ) −150 USDT :: No SHORT, preço caindo é lucro.
- ( ) +2.850 USDT :: Esse é o preço de saída.
= SHORT ganha a diferença quando o preço cai.
? [tf] Aumentar a alavancagem com a mesma quantidade aumenta o lucro em dinheiro.
- ( ) Verdadeiro :: Aumenta o ROI sobre a margem, não o lucro em dinheiro.
- (x) Falso :: O lucro em dinheiro depende da quantidade e da variação do preço.
= ROI alto pode ser só efeito da alavancagem.

@@lesson m03-l12-long
title: Como funciona LONG?
minutes: 5
objective: Entender a posição comprada: quando ganha, quando perde e onde ficam stop e alvo.
@body
## Comprado
**LONG** é apostar na **alta**: você abre comprando e fecha vendendo.
- Ganha se o preço **subir** acima da entrada.
- Perde se o preço **cair**.

## Onde ficam os níveis
- **Stop loss**: **abaixo** da entrada (região que invalida a ideia de alta).
- **Take profit**: **acima** da entrada.
- **Liquidação**: abaixo da entrada — e precisa estar **abaixo do stop**.

::chart rr-long

> [!exemplo] Ilustrativo: LONG em 100, stop em 97, alvo em 106. Risco: 3. Retorno potencial: 6. Relação risco/retorno: 1:2.
@summary
- LONG = compra para vender mais caro.
- Stop abaixo, alvo acima, liquidação bem abaixo do stop.
@glossary
LONG: posição comprada, que ganha com a alta.
@quiz
? Em uma posição LONG, onde fica o stop loss?
- (x) Abaixo do preço de entrada :: É onde a ideia de alta deixa de valer.
- ( ) Acima do preço de entrada :: Ali fica o alvo.
- ( ) No preço de entrada :: Isso seria um stop no zero a zero, só depois de o trade andar.
= LONG: stop abaixo, alvo acima.
? [tf] Em um LONG, o preço de liquidação deve ficar abaixo do stop.
- (x) Verdadeiro :: Assim o stop encerra o trade antes da liquidação.
- ( ) Falso :: Se a liquidação vier antes, a alavancagem está alta demais.
= Stop primeiro, liquidação muito depois.

@@lesson m03-l13-short
title: Como funciona SHORT?
minutes: 5
objective: Entender a posição vendida: quando ganha, quando perde e onde ficam stop e alvo.
@body
## Vendido
**SHORT** é apostar na **queda**: você abre vendendo e fecha recomprando.
- Ganha se o preço **cair** abaixo da entrada.
- Perde se o preço **subir**.

## Onde ficam os níveis
- **Stop loss**: **acima** da entrada.
- **Take profit**: **abaixo** da entrada.
- **Liquidação**: acima da entrada, e precisa estar **acima do stop**.

::chart rr-short

## Particularidade do SHORT
No Spot, a perda máxima de uma compra é o valor investido (o preço não fica abaixo de zero). No SHORT, o preço pode subir sem limite teórico — por isso o stop é ainda mais obrigatório.
@summary
- SHORT = vende primeiro, recompra mais barato.
- Stop acima, alvo abaixo, liquidação acima do stop.
- A alta não tem limite teórico: stop obrigatório.
@glossary
SHORT: posição vendida, que ganha com a queda.
@quiz
? Em uma posição SHORT, onde fica o take profit?
- ( ) Acima da entrada :: Acima fica o stop.
- (x) Abaixo da entrada :: O SHORT lucra com a queda.
- ( ) Igual à liquidação :: Não tem relação.
= SHORT: stop acima, alvo abaixo.
? Por que o stop é ainda mais importante no SHORT?
- (x) Porque o preço pode subir sem limite teórico :: A perda potencial não tem teto.
- ( ) Porque SHORT não tem taxa :: Tem taxa.
- ( ) Porque SHORT nunca perde :: Perde quando o preço sobe.
= Sem stop, um SHORT pode crescer contra você sem limite.

@@lesson m03-l14-abrir-posicao
title: Como abrir uma posição (tutorial esquemático)
minutes: 12
objective: Montar uma ordem completa, na ordem certa, sem pular nenhuma etapa.
lab: risco
@intro
O tutorial abaixo segue o padrão de tela das principais corretoras. As imagens são **ilustrações esquemáticas** numeradas — a sua corretora pode ter nomes e posições diferentes. Pratique no simulador da Academy.
@body
::fig order-panel

## As 13 etapas
1. **Selecione o ativo** — confira o ticker (ex.: BTCUSDT) e se é o contrato perpétuo.
2. **Escolha o mercado** — Spot ou derivativos (onde permitido para você).
3. **Escolha o modo de margem** — **Isolada** (recomendado).
4. **Configure a alavancagem** — baixa; confira se a liquidação fica bem depois do stop.
5. **Escolha LONG (comprar) ou SHORT (vender)**.
6. **Escolha o tipo de ordem** — **Limitada** (preço definido) ou **A mercado** (executa já).
7. **Informe o preço** (na limitada).
8. **Defina a quantidade** — calculada pelo seu risco (Módulo 07), **nunca** "o máximo que a margem permite".
9. **Configure o stop loss** — no nível que invalida a ideia.
10. **Configure o take profit** — no alvo planejado.
11. **Revise o resumo** — custo, margem, preço de liquidação estimado e taxas.
12. **Confirme a operação**.
13. **Acompanhe a posição** na aba de posições: PnL, stop e alvo ativos.

## Checklist antes de confirmar
- [ ] Ativo e contrato corretos
- [ ] Margem isolada
- [ ] Quantidade calculada pelo risco
- [ ] Stop e alvo preenchidos
- [ ] Liquidação depois do stop
- [ ] Risco total ≤ 1% a 2% do capital

> [!atencao] Pratique primeiro em simulação. A Bybit mantém um ambiente de testes (testnet) e um modo de negociação demo para algumas regiões; confira a disponibilidade para a sua residência na Central de Ajuda. Na Academy, use o **Simulador** e o **Trading Lab**.
@summary
- Ativo → mercado → margem isolada → alavancagem → lado → tipo → preço → quantidade → stop → alvo → revisão → confirmar → acompanhar.
- Quantidade vem do risco, não da margem disponível.
- Stop e alvo sempre preenchidos antes de confirmar.
@glossary
Resumo da ordem: tela final que mostra custo, margem, taxas e preço de liquidação.
Testnet: ambiente de testes com saldo fictício.
@exercises
? Monte no Simulador uma operação LONG com capital fictício de 1.000 USDT, risco de 1%, entrada 100, stop 97 e alvo 106. Qual quantidade aparece?
! Risco em dinheiro = 10 USDT; distância do stop = 3.
> 10 ÷ 3 ≈ 3,33 unidades. Nocional ≈ 333 USDT.
@quiz
? Como deve ser definida a quantidade da ordem?
- (x) Pelo risco em dinheiro dividido pela distância do stop :: É o position sizing.
- ( ) Usando toda a margem disponível :: Isso ignora o risco.
- ( ) Pela alavancagem máxima :: Alavancagem não define quantidade.
= Quantidade = risco ÷ distância do stop.
? O que conferir no resumo antes de confirmar?
- (x) Margem, taxas e preço de liquidação estimado, e se a liquidação fica depois do stop :: É a última barreira contra erros.
- ( ) Somente o ROI estimado :: ROI não mostra o risco.
- ( ) Nada, o resumo é igual sempre :: Cada ordem tem números próprios.
= O resumo é o último checklist.

@@lesson m03-l15-fechar-posicao
title: Como fechar uma posição
minutes: 6
objective: Encerrar total ou parcialmente uma posição, a mercado ou com ordem limitada.
@body
## Formas de fechar
1. **Pelo stop ou pelo alvo** já configurados (automático).
2. **Fechar a mercado**: encerra agora, ao melhor preço disponível.
3. **Fechar com limitada**: define um preço de saída e espera.
4. **Fechamento parcial**: encerra só uma parte (ex.: 50% no TP1) e deixa o resto correr.

## Cuidados
- Fechar uma posição LONG é **vender** a mesma quantidade; fechar SHORT é **comprar**. Use sempre o botão **Fechar** da posição ou marque **Reduce Only** (aula 19) para não abrir uma posição contrária por engano.
- Ao fechar parcialmente, **ajuste a quantidade do stop** para o que sobrou (muitas corretoras ajustam sozinhas).
- Depois de fechar, confira se não ficaram **ordens pendentes** de stop ou alvo sem posição.
@summary
- Fecha pelo stop/alvo, a mercado, com limitada ou parcialmente.
- Use "Fechar" ou Reduce Only para não inverter a posição.
- Confira ordens pendentes depois de fechar.
@glossary
Fechamento parcial: encerrar apenas parte da posição.
@quiz
? Para fechar um LONG sem risco de abrir um SHORT por engano, você deve:
- (x) Usar o botão Fechar da posição ou marcar Reduce Only :: Garante que a ordem só reduz.
- ( ) Clicar em Vender com o dobro da quantidade :: Isso abriria um SHORT.
- ( ) Aumentar a alavancagem :: Não tem relação.
= Reduce Only impede a inversão acidental.
? [tf] Depois de fechar uma posição, podem ficar ordens pendentes de stop ou alvo.
- (x) Verdadeiro :: Por isso é preciso conferir.
- ( ) Falso :: Pode acontecer, dependendo de como a ordem foi criada.
= Ordem órfã pode abrir uma posição indesejada depois.

@@lesson m03-l16-preco-medio
title: Como funciona o preço médio?
minutes: 6
objective: Calcular o preço médio ao entrar em partes e entender o risco de "fazer preço médio" no prejuízo.
@body
## Entradas em partes
Se você entra em mais de uma vez, a corretora calcula o **preço médio ponderado** da posição:

Preço médio = (qtd₁ × preço₁ + qtd₂ × preço₂) ÷ (qtd₁ + qtd₂)

> [!exemplo] Ilustrativo: compra 1 unidade a 100 e 1 unidade a 90. Preço médio = 95. A posição agora tem 2 unidades — o dobro do tamanho.

## Entrada escalonada planejada x médio no prejuízo
- **Escalonada planejada**: você decide **antes** entrar em partes dentro de uma região, com o **stop único** e o risco total já calculado. É uma técnica válida.
- **Preço médio no prejuízo** (comprar mais porque caiu, sem plano): aumenta a posição justamente quando a ideia está errando. É uma das principais causas de grandes perdas — e é a lógica do Martingale (Módulo 08).
@summary
- Preço médio ponderado pela quantidade.
- Escalonar dentro do plano, com stop e risco total definidos, é válido.
- "Médio no prejuízo" sem plano aumenta o risco quando você está errando.
@glossary
Preço médio: preço ponderado de todas as entradas de uma posição.
Entrada escalonada: entrada em partes, planejada antes.
@quiz
? [calc] Compra de 2 unidades a 50 e 2 unidades a 40. Qual é o preço médio?
- ( ) 50 :: Ignora a segunda compra.
- (x) 45 :: (2×50 + 2×40) ÷ 4.
- ( ) 40 :: Ignora a primeira compra.
= Média ponderada pela quantidade.
? Qual é o problema de "fazer preço médio" sem plano numa queda?
- (x) Aumenta a posição justamente quando a ideia está errada :: O risco cresce sem controle.
- ( ) Diminui o risco sempre :: O tamanho da posição aumenta.
- ( ) Garante o lucro no repique :: Nada garante repique.
= Aumentar posição perdedora sem stop é o caminho do Martingale.

@@lesson m03-l17-take-profit
title: Como funciona o take profit?
minutes: 6
objective: Definir alvos de forma técnica e usar saídas parciais.
@body
## Realizar o lucro planejado
O **take profit (TP)** é a ordem que encerra a posição quando o preço atinge o alvo. Ele transforma lucro no papel em lucro realizado.

## Como definir o alvo
- Na próxima **resistência** (LONG) ou **suporte** (SHORT) relevante.
- Em um múltiplo do risco: 1R, 2R, 3R (Módulo 07).
- Em regiões de **liquidez** (topos e fundos anteriores) — Módulo 05.

## Alvos múltiplos
As Calls VIP do TRADEON trazem **TP1 a TP4**. Uma forma comum de gerenciar é realizar parte em cada alvo e, depois do TP1, mover o stop para a entrada. Essa é uma **escolha de gestão**, não uma regra obrigatória — e cada escolha muda o resultado médio.

> [!dica] O take profit é decidido antes de entrar. Mover o alvo para longe "porque está subindo" é decisão emocional, não plano.
@summary
- TP realiza o lucro no nível planejado.
- Alvos técnicos: resistência/suporte, múltiplos de R, liquidez.
- Saídas parciais em TP1–TP4 são uma escolha de gestão.
@glossary
Take profit (TP): ordem que encerra a posição no alvo de lucro.
R (múltiplo de risco): unidade de medida igual ao valor arriscado na operação.
@quiz
? Uma boa referência técnica para o take profit de um LONG é:
- (x) A próxima resistência relevante :: É onde a venda tende a aparecer.
- ( ) Um número redondo escolhido ao acaso :: Precisa de lógica técnica.
- ( ) Nenhuma, basta esperar :: Sem alvo não há plano.
= Alvos vêm da estrutura do gráfico ou de múltiplos do risco.
? [tf] Mover o alvo para mais longe no meio da operação, por empolgação, faz parte de um bom plano.
- ( ) Verdadeiro :: É decisão emocional.
- (x) Falso :: O alvo é decidido antes, com critérios.
= Plano escrito antes; execução fiel depois.

@@lesson m03-l18-stop-loss
title: Como funciona o stop loss?
minutes: 8
objective: Posicionar o stop no lugar técnico certo, e não por quanto você "aceita perder".
@body
## A ordem mais importante
O **stop loss** encerra a posição quando o preço chega ao nível em que **a ideia do trade deixou de ser válida**.

## Onde colocar
- LONG: abaixo do fundo, do suporte ou da zona que justifica a compra — com uma pequena folga.
- SHORT: acima do topo, da resistência ou da zona que justifica a venda.
- A folga pode usar o **ATR** (ex.: 0,5 a 1 ATR além do nível) para não ser atingido pelo ruído.

## A ordem correta de decisão
1. Primeiro o **stop técnico** (onde a ideia falha).
2. Depois o **risco em dinheiro** (ex.: 1% do capital).
3. Por fim a **quantidade** = risco ÷ distância do stop.

Fazer o contrário — escolher a quantidade e depois "encaixar" o stop onde cabe — coloca o stop em lugares sem lógica.

## Stop móvel
- **Stop na entrada (breakeven)**: depois de um avanço, o stop vai para o preço de entrada.
- **Trailing stop**: segue o preço a uma distância fixa ou pela estrutura.
Ambos protegem lucro, mas também podem tirar você cedo demais de um bom movimento. Defina a regra antes.

> [!risco] Nunca opere sem stop. "Vou acompanhar e saio na mão" falha justamente nos piores momentos: queda de internet, notícia, pânico.
@summary
- Stop = nível em que a ideia falha.
- Ordem: stop técnico → risco em dinheiro → quantidade.
- Breakeven e trailing protegem lucro com regras definidas antes.
@glossary
Stop técnico: stop colocado na região que invalida a análise.
Breakeven: levar o stop ao preço de entrada.
Trailing stop: stop que acompanha o preço.
@quiz
? Qual é a sequência correta para definir uma operação?
- (x) Stop técnico → risco em dinheiro → quantidade :: A quantidade se ajusta ao stop.
- ( ) Quantidade → stop onde couber → risco :: Coloca o stop sem lógica.
- ( ) Alavancagem → quantidade máxima → sem stop :: Receita de liquidação.
= O mercado define o stop; você define o risco; a conta define a quantidade.
? [tf] Operar sem stop é aceitável se você ficar olhando a tela.
- ( ) Verdadeiro :: Imprevistos acontecem e a emoção atrapalha.
- (x) Falso :: Sempre opere com stop configurado.
= O stop protege você de você mesmo e dos imprevistos.

@@lesson m03-l19-ordens-avancadas
title: Stop Market, Stop Limit, Reduce Only, Post Only e ordens condicionais
minutes: 10
objective: Conhecer as ordens avançadas e quando cada uma é útil.
@body
## Ordens com gatilho
Uma **ordem condicional** fica "adormecida" até o preço atingir um **preço de gatilho**.

| Ordem | Quando o gatilho é atingido | Vantagem | Risco |
|---|---|---|---|
| Stop Market | envia uma ordem **a mercado** | execução quase garantida | slippage em movimentos rápidos |
| Stop Limit | envia uma ordem **limitada** no preço definido | preço controlado | pode **não executar** se o preço passar direto |

Para **stop loss**, a maioria dos traders prefere **Stop Market**: é melhor sair com algum slippage do que não sair.

## Tipo de gatilho
Algumas corretoras permitem escolher se o gatilho usa o **último preço**, o **preço de marcação** ou o **preço de índice**. O preço de marcação reduz o efeito de pavios isolados.

## Opções da ordem
- **Reduce Only**: a ordem só pode **reduzir ou fechar** a posição, nunca abrir ou aumentar. Essencial para stops e alvos.
- **Post Only**: a ordem limitada só entra se ficar no livro como **maker**; se fosse executada na hora, é cancelada. Útil para pagar taxa de maker.
- **Validade (Time in Force)**: GTC (até cancelar), IOC (executa o que der e cancela o resto), FOK (tudo ou nada).

## Ordem condicional de entrada
Você pode usar uma ordem com gatilho para **entrar** no rompimento de um nível: ex. "comprar se o preço passar de 105". Sempre com stop e alvo anexados.
@summary
- Stop Market executa a mercado; Stop Limit pode não executar.
- Gatilho por último preço, marcação ou índice.
- Reduce Only protege contra inverter a posição; Post Only garante maker.
- GTC, IOC e FOK definem a validade.
@glossary
Preço de gatilho: nível que ativa uma ordem condicional.
Stop Market: ordem condicional que vira ordem a mercado.
Stop Limit: ordem condicional que vira ordem limitada.
Reduce Only: opção que só permite reduzir a posição.
Post Only: opção que só aceita a ordem como maker.
GTC: válida até ser cancelada (Good Till Cancelled).
@quiz
? Qual é o risco de usar Stop Limit como stop loss?
- (x) Em um movimento rápido, o preço pode passar direto e a ordem não ser executada :: Você continua posicionado no prejuízo.
- ( ) Pagar taxa de maker :: Não é um risco.
- ( ) Abrir posição contrária :: Isso é evitado com Reduce Only.
= Para proteção, execução importa mais que preço.
? Para que serve o Reduce Only?
- ( ) Reduzir a taxa :: Isso é o Post Only.
- (x) Garantir que a ordem apenas reduza ou feche a posição :: Evita abrir posição contrária.
- ( ) Reduzir a alavancagem automaticamente :: Não faz isso.
= Use Reduce Only em todas as ordens de saída.
? [tf] Uma ordem Post Only pode ser executada na hora como taker.
- ( ) Verdadeiro :: Se fosse executada na hora, ela é cancelada.
- (x) Falso :: Ela só entra como maker.
= Post Only = só maker.

@@lesson m03-l20-erros-comuns
title: Erros comuns ao abrir operações
minutes: 9
objective: Reconhecer e evitar os erros que mais causam perdas em Futures.
lab: risco, gestao
@body
## Os erros mais caros
| Erro | Consequência | Como evitar |
|---|---|---|
| Operar sem stop | prejuízo sem limite, liquidação | stop configurado antes de confirmar |
| Alavancagem alta "para ganhar mais" | liquidação em oscilações normais | alavancagem baixa, checar liquidação |
| Quantidade pela margem disponível | risco de 10–50% do capital em um trade | quantidade = risco ÷ distância do stop |
| Margem cruzada sem saber | uma posição leva o saldo todo | margem isolada |
| Confundir LONG e SHORT | posição ao contrário | conferir o lado no resumo |
| Clicar em "Vender" para fechar e abrir SHORT | posição dupla ou invertida | botão Fechar / Reduce Only |
| Stop Limit como stop | não executa no movimento rápido | Stop Market |
| Esquecer o funding | custo invisível em posições longas | checar a taxa e o horário |
| Entrar antes do candle fechar | sinal que desaparece | esperar o fechamento |
| Operar na notícia sem plano | slippage e pavios extremos | evitar minutos de grandes divulgações |
| Mover o stop para longe | prejuízo maior que o planejado | stop só se move a favor |
| Operar para recuperar perda | sequência de perdas maiores | limite de perda diária e pausa |

## O hábito que evita quase todos
Um **checklist escrito** antes de cada ordem (aula 14) e um **limite de perda diária** (Módulo 07). Se bateu o limite, o dia acabou.
@summary
- Sem stop, alavancagem alta e quantidade errada são os erros mais caros.
- Use margem isolada, Reduce Only e Stop Market.
- Checklist antes de cada ordem e limite de perda diária.
@glossary
Limite de perda diária: perda máxima aceita em um dia; ao atingir, para de operar.
@quiz
? Qual destes é o erro mais perigoso para um iniciante em Futures?
- (x) Operar com alavancagem alta e sem stop :: Combinação que leva à liquidação.
- ( ) Usar ordem limitada :: Não é um erro.
- ( ) Usar margem isolada :: É o recomendado.
= Sem stop + alavancagem alta = risco descontrolado.
? [tf] Stop deve ser movido para mais longe quando o preço se aproxima dele.
- ( ) Verdadeiro :: Isso aumenta o prejuízo planejado.
- (x) Falso :: Stop só se move a favor da operação.
= Afastar o stop é quebrar o plano.

@@exam
? Qual a diferença essencial entre Spot e Futures?
- (x) No Spot você possui o ativo; em Futures você negocia um contrato sobre o preço :: Por isso Futures permite SHORT e alavancagem.
- ( ) Spot só funciona em dias úteis :: Cripto funciona 24/7 nos dois.
- ( ) Não há diferença de risco :: Futures tem liquidação.
= Contrato x ativo é a diferença de base.
? [calc] Nocional de 10.000 USDT com alavancagem 20×. Qual a margem inicial?
- ( ) 200 USDT :: Isso seria 50×.
- (x) 500 USDT :: 10.000 ÷ 20.
- ( ) 2.000 USDT :: Isso seria 5×.
= Margem inicial = nocional ÷ alavancagem.
? Com funding negativo, quem paga quem?
- ( ) LONG paga SHORT :: Isso é com funding positivo.
- (x) SHORT paga LONG :: Funding negativo.
- ( ) A corretora paga os dois :: Funding é entre traders.
= Sinal da funding define quem paga.
? [calc] LONG de 0,2 BTC a 50.000, fechado a 48.500. PnL bruto:
- (x) −300 USDT :: (48.500 − 50.000) × 0,2.
- ( ) +300 USDT :: O preço caiu num LONG.
- ( ) −1.500 USDT :: Esqueceu de multiplicar pela quantidade.
= LONG perde quando o preço cai.
? Qual modo de margem limita a perda à margem de cada posição?
- (x) Isolada :: Cada posição tem garantia própria.
- ( ) Cruzada :: Usa o saldo inteiro.
- ( ) Nenhum :: A isolada faz exatamente isso.
= Isolada é o padrão recomendado para iniciantes.
? Uma posição tem liquidação estimada em 95 e stop em 93 (LONG, entrada 100). O que isso indica?
- (x) Alavancagem alta demais: a liquidação viria antes do stop :: Reduza alavancagem ou posição.
- ( ) Tudo correto :: O stop precisa vir antes da liquidação.
- ( ) Stop curto demais :: O problema é a liquidação próxima.
= Stop sempre antes da liquidação.
? Qual ordem é mais indicada para um stop loss?
- (x) Stop Market com Reduce Only :: Execução quase garantida e sem inverter a posição.
- ( ) Stop Limit sem Reduce Only :: Pode não executar e pode inverter a posição.
- ( ) Ordem limitada comum acima do preço :: Não é proteção.
= Para proteção, execução e Reduce Only.
? [tf] Com a mesma quantidade e o mesmo stop, aumentar a alavancagem aumenta o prejuízo em dinheiro no stop.
- ( ) Verdadeiro :: O prejuízo depende de quantidade × distância do stop.
- (x) Falso :: Muda a margem presa e a distância da liquidação, não o prejuízo no stop.
= Risco = quantidade × distância.
? Para que serve a opção Post Only?
- (x) Garantir que a ordem limitada entre como maker :: Se executaria na hora, é cancelada.
- ( ) Garantir que a ordem só reduza a posição :: Isso é Reduce Only.
- ( ) Disparar a ordem num gatilho :: Isso é ordem condicional.
= Post Only = taxa de maker.
? [calc] Compra 3 unidades a 20 e 1 unidade a 16. Preço médio:
- ( ) 18 :: Média simples, sem ponderar.
- (x) 19 :: (3×20 + 1×16) ÷ 4 = 76 ÷ 4.
- ( ) 16 :: É só o último preço.
= Preço médio é ponderado pela quantidade.
? Qual preço normalmente dispara a liquidação em perpétuos?
- (x) Preço de marcação :: Reduz o efeito de pavios isolados.
- ( ) Último preço :: É usado na execução.
- ( ) Preço de abertura :: Não tem relação.
= Mark price = PnL não realizado e liquidação.
? Você fechou um LONG clicando em "Vender" com o dobro da quantidade. O que aconteceu?
- (x) Fechou o LONG e abriu um SHORT do mesmo tamanho :: Erro clássico.
- ( ) Fechou o LONG duas vezes :: Não existe fechar duas vezes.
- ( ) Nada :: A ordem foi executada.
= Use o botão Fechar ou Reduce Only.
? Qual é a forma correta de definir o stop?
- (x) No nível em que a ideia do trade deixa de ser válida :: Stop técnico.
- ( ) No valor que você aceita perder, sem olhar o gráfico :: O risco em dinheiro ajusta a quantidade, não o lugar do stop.
- ( ) Bem perto, para perder pouco :: Stop curto demais é atingido pelo ruído.
= O gráfico define o stop; o risco define a quantidade.
? [tf] ROI de +80% em uma operação significa que o capital total cresceu 80%.
- ( ) Verdadeiro :: O ROI é sobre a margem, que pode ser pequena com alavancagem alta.
- (x) Falso :: Meça o resultado em dinheiro e sobre o capital total.
= ROI sobre margem engana quando a alavancagem é alta.
