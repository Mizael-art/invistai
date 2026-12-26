/** Desafios do TRADEON TRADING LAB. Tudo é demonstrativo: candles gerados (marcados como "simulado").
 *  A parte pública (candles visíveis + tarefas sem gabarito) vai para academy_lab_challenges.data;
 *  o gabarito e a continuação do gráfico vão para academy_lab_keys (sem acesso do cliente) — ver scripts/academy/build-seed.ts. */
import { generate, type Candle, type GenSpec } from "./gen.ts";
import { PRESETS } from "./charts.ts";

export type TaskType = "choice" | "multi" | "zone" | "level" | "candle" | "trade" | "range" | "text";
export interface PublicTask { id: string; type: TaskType; prompt: string; options?: { id: string; text: string }[]; unit?: string; help?: string; min?: number; max?: number }
export interface KeyTask { id: string; type: TaskType; points: number; explain: string; [k: string]: unknown }
export interface Challenge {
  id: string; category: string; difficulty: "iniciante" | "intermediario" | "avancado"; kind: string; title: string; prompt: string; lesson_tags: string[];
  symbol: string; tf: string; spec?: GenSpec; candles?: Candle[]; visible?: number; ema?: number[]; pane?: "volume" | "rsi" | "macd"; context?: string;
  tasks: (c: Candle[], P: (pct: number) => number) => { pub: PublicTask; key: KeyTask }[]; debrief: string;
}

const opt = (...t: string[]) => t.map((text, i) => ({ id: String.fromCharCode(97 + i), text }));
const ch = (id: string, prompt: string, options: string[], correct: string, points: number, explain: string) => ({ pub: { id, type: "choice" as const, prompt, options: opt(...options) }, key: { id, type: "choice" as const, correct, points, explain } });
const mul = (id: string, prompt: string, options: string[], correct: string[], points: number, explain: string) => ({ pub: { id, type: "multi" as const, prompt, options: opt(...options), help: "Marque todas as corretas." }, key: { id, type: "multi" as const, correct, points, explain } });
const zone = (id: string, prompt: string, lo: number, hi: number, points: number, explain: string) => ({ pub: { id, type: "zone" as const, prompt, help: "Clique duas vezes no gráfico (topo e base da zona) ou digite os preços." }, key: { id, type: "zone" as const, lo: r2(lo), hi: r2(hi), points, explain } });
const level = (id: string, prompt: string, price: number, tol: number, points: number, explain: string, unit?: string) => ({ pub: { id, type: "level" as const, prompt, unit, help: unit ? undefined : "Clique no gráfico ou digite o preço." }, key: { id, type: "level" as const, price: r2(price), tol, points, explain } });
const r2 = (v: number) => Math.round(v * 100) / 100;
const minLow = (c: Candle[], a: number, b: number) => Math.min(...c.slice(a, b + 1).map((k) => k.l));
const maxHigh = (c: Candle[], a: number, b: number) => Math.max(...c.slice(a, b + 1).map((k) => k.h));
function findFvgUp(c: Candle[], a: number, b: number): [number, number] { for (let k = a; k + 2 <= b; k++) if (c[k + 2].l > c[k].h) return [c[k].h, c[k + 2].l]; return [c[a].h, c[a].h]; }

export const CHALLENGES: Challenge[] = [
  { id: "candles-martelo", category: "candles", difficulty: "iniciante", kind: "identify", title: "Encontre o martelo", lesson_tags: ["candles"], symbol: "DEMO/USDT", tf: "1h",
    prompt: "Observe a sequência de candles demonstrativos. Identifique os padrões e o que cada um sugere — lembrando que contexto importa.",
    candles: PRESETS["candle-patterns"].candles,
    tasks: () => [
      { pub: { id: "t1", type: "candle", prompt: "Clique no candle que é um MARTELO.", help: "Clique sobre o candle no gráfico." }, key: { id: "t1", type: "candle", idx: [2], tol: 0, points: 2, explain: "O 3º candle tem corpo pequeno no alto e pavio inferior longo (mais de 2× o corpo): é o martelo, rejeição da queda." } },
      ch("t2", "O 5º candle (pavio superior longo, corpo pequeno embaixo) sugere:", ["Rejeição da alta (estrela cadente)", "Compradores dominaram até o fim", "Indecisão total, sem pavios"], "a", 2, "Pavio superior longo com fechamento perto da abertura mostra que a alta foi recusada."),
      ch("t3", "Qual é a forma correta de usar esses padrões?", ["Entrar sempre que aparecerem", "Como confluência, no lugar certo e após o fechamento", "Antes do candle fechar, para entrar mais cedo"], "b", 1, "Padrão isolado tem baixa confiabilidade; contexto e fechamento são obrigatórios."),
    ], debrief: "Padrões de candle descrevem a briga dentro do período. Eles ganham valor em suportes, resistências e a favor do contexto." },
  { id: "tendencia-leitura", category: "tendencia", difficulty: "iniciante", kind: "analysis", title: "Qual é a tendência?", lesson_tags: ["tendencia", "estrutura"], symbol: "DEMO/USDT", tf: "4h",
    prompt: "Analise a estrutura de topos e fundos do gráfico demonstrativo.", spec: PRESETS["trend-up"].spec,
    tasks: () => [
      ch("t1", "O mercado está em:", ["Tendência de alta", "Tendência de baixa", "Lateralização"], "a", 1, "Topos e fundos ascendentes (HH e HL)."),
      mul("t2", "Quais evidências sustentam a sua resposta?", ["Topos cada vez mais altos (HH)", "Fundos cada vez mais altos (HL)", "O último candle é verde", "O preço 'já subiu demais'"], ["a", "b"], 3, "A tendência é definida pela sequência de topos e fundos; a cor de um candle ou a opinião de 'caro' não definem tendência."),
      ch("t3", "Onde uma compra tende a ter o menor risco nessa estrutura?", ["No rompimento do topo, longe do último HL", "Em um pullback perto do último HL, com stop abaixo dele", "Em qualquer lugar, a tendência é de alta"], "b", 2, "Perto do HL o stop fica curto e lógico; no topo, o stop fica distante."),
    ], debrief: "Tendência = estrutura. O ponto de invalidação da alta é o último HL." },
  { id: "sr-suporte", category: "sr", difficulty: "iniciante", kind: "analysis", title: "Marque o suporte e planeje a compra", lesson_tags: ["sr"], symbol: "DEMO/USDT", tf: "1h",
    prompt: "O preço testou a mesma região três vezes. Marque a zona de suporte, posicione o stop e escolha o alvo. Depois, o gráfico revela a continuação.",
    spec: PRESETS["sr-zones"].spec, visible: 46,
    tasks: (c, P) => [
      zone("t1", "Marque a ZONA de suporte (topo e base).", P(-0.6), P(1.0), 3, "A zona vai das mínimas (pavios) aos fechamentos dos três toques."),
      level("t2", "Onde ficaria o stop de uma compra nesse suporte?", minLow(c, 0, 45) - 0.6, 0.9, 2, "Abaixo da zona, com uma folga para o ruído (ex.: 0,5 ATR)."),
      ch("t3", "Qual é o alvo mais coerente?", ["A próxima resistência, acima do range", "O próprio suporte", "Sem alvo, deixar correr sem stop"], "a", 1, "O alvo natural de uma compra no suporte é a próxima zona de oferta."),
    ], debrief: "Suporte se marca como zona. Stop abaixo da zona com folga; alvo na próxima resistência; se o R:R não chegar a 2, não há trade." },
  { id: "sr-range", category: "sr", difficulty: "intermediario", kind: "analysis", title: "Opere o range", lesson_tags: ["sr"], symbol: "DEMO/USDT", tf: "15m",
    prompt: "O preço está lateral. Identifique o teto e as melhores regiões de operação.", spec: PRESETS.range.spec,
    tasks: (_c, P) => [
      zone("t1", "Marque a zona de RESISTÊNCIA (teto do range).", P(4.2), P(5.6), 3, "Os topos se concentram entre ~104,2 e ~105,6."),
      ch("t2", "Onde uma compra tem a melhor relação risco/retorno?", ["Perto do suporte, com stop abaixo do range", "No meio do range", "Perto da resistência"], "a", 2, "No suporte o stop fica curto e o alvo (resistência) longe."),
      ch("t3", "Por que evitar o meio do range?", ["Porque o stop fica longe e o alvo perto", "Porque é proibido", "Porque sempre há falso rompimento"], "a", 1, "Longe dos níveis, a relação risco/retorno é a pior possível."),
    ], debrief: "Em lateralização: opere os extremos ou o rompimento confirmado. O meio é a zona de pior relação risco/retorno." },
  { id: "rompimento-previsao", category: "estrategia", difficulty: "intermediario", kind: "prediction", title: "Rompimento: e agora?", lesson_tags: ["sr", "estrategia", "indicadores"], symbol: "DEMO/USDT", tf: "1h",
    prompt: "O gráfico está parcialmente revelado. Avalie o rompimento, escolha um cenário e justifique. A previsão vale pouco: a lógica e o risco valem mais.",
    spec: PRESETS["volume-breakout"].spec, visible: 36, pane: "volume",
    tasks: (c) => [
      ch("t1", "Cenário mais provável a partir daqui:", ["Possível alta", "Possível baixa", "Consolidação"], "a", 1, "Fechamento acima da resistência, com volume alto e compressão antes, favorece continuação — sem garantia."),
      mul("t2", "Quais elementos justificam a sua leitura?", ["Fechamento acima da resistência", "Volume bem acima da média no rompimento", "Fundos subindo sob a resistência (compressão)", "O RSI está acima de 70", "O candle é verde, então vai subir"], ["a", "b", "c"], 3, "Fechamento, volume e compressão são confirmações. Não há RSI no gráfico, e cor de candle não é justificativa."),
      level("t3", "Onde ficaria o stop de uma compra nesse rompimento?", minLow(c, 33, 35) - 0.3, 1.2, 2, "Abaixo da zona rompida (ou da mínima do candle de rompimento): se voltar para dentro, o rompimento falhou."),
    ], debrief: "Rompimentos com fechamento, volume e compressão costumam ser mais confiáveis. Mesmo assim, alguns falham: por isso o stop do outro lado da zona." },
  { id: "falso-rompimento", category: "sr", difficulty: "intermediario", kind: "identify", title: "Rompimento ou armadilha?", lesson_tags: ["sr", "smc"], symbol: "DEMO/USDT", tf: "15m",
    prompt: "Observe o último candle na resistência.", spec: PRESETS["false-breakout"].spec, visible: 35,
    tasks: () => [
      ch("t1", "O que o candle com pavio acima da resistência mostra?", ["Rompimento confirmado", "Possível falso rompimento: passou e fechou de volta abaixo", "Continuação garantida"], "b", 2, "Sem fechamento acima, o rompimento não se confirmou; o pavio mostra recusa."),
      ch("t2", "Qual atitude é coerente com um plano?", ["Comprar porque 'rompeu'", "Não comprar; quem opera vendas pode considerar SHORT com stop acima do pavio", "Comprar sem stop"], "b", 2, "Fechamento de volta para dentro invalida a compra no rompimento; a venda só com stop acima do pavio."),
    ], debrief: "Espere o fechamento. Pavios além do nível com fechamento de volta são o retrato do falso rompimento — e da captura de liquidez." },
  { id: "estrutura-choch", category: "estrutura", difficulty: "intermediario", kind: "identify", title: "BOS ou CHoCH?", lesson_tags: ["estrutura", "smc"], symbol: "DEMO/USDT", tf: "1h",
    prompt: "A tendência era de alta. Algo mudou?", spec: PRESETS["structure-choch"].spec, visible: 50,
    tasks: (c) => {
      const hl = minLow(c, 27, 33); let idx = 44; for (let i = 34; i < 50; i++) if (c[i].c < hl) { idx = i; break; }
      return [
        ch("t1", "Qual evento estrutural aconteceu?", ["BOS de alta", "CHoCH: fechamento abaixo do último HL", "Nenhum"], "b", 2, "O preço fechou abaixo do fundo mais alto que originou o último topo."),
        { pub: { id: "t2", type: "candle", prompt: "Clique no candle que CONFIRMOU a quebra (primeiro fechamento abaixo do HL).", help: "Clique sobre o candle." }, key: { id: "t2", type: "candle", idx: [idx], tol: 1, points: 2, explain: "A confirmação é o primeiro FECHAMENTO abaixo do HL, não o primeiro pavio." } },
        ch("t3", "Para quem estava comprado, o que o CHoCH sugere?", ["Proteger ou encerrar conforme o plano", "Aumentar a posição", "Afastar o stop"], "a", 1, "CHoCH é perda de controle da tendência anterior."),
      ];
    }, debrief: "BOS confirma continuação; CHoCH é o primeiro sinal de quebra. Sempre por fechamento." },
  { id: "rsi-divergencia", category: "indicadores", difficulty: "intermediario", kind: "identify", title: "O que o RSI está dizendo?", lesson_tags: ["indicadores"], symbol: "DEMO/USDT", tf: "4h",
    prompt: "Compare os dois topos do preço com o RSI.", spec: PRESETS["rsi-divergence"].spec, visible: 40, pane: "rsi",
    tasks: () => [
      ch("t1", "O preço fez topo mais alto e o RSI fez topo mais baixo. Isso é:", ["Divergência de baixa", "Divergência de alta", "Confirmação da alta"], "a", 2, "Perda de força compradora."),
      ch("t2", "Qual a atitude mais coerente?", ["Vender imediatamente, divergência é sinal certo", "Tratar como alerta: proteger lucro ou esperar quebra de estrutura", "Ignorar"], "b", 2, "Divergências podem se repetir antes de qualquer reversão; confirme com estrutura."),
    ], debrief: "Divergência é alerta de perda de força, não gatilho isolado." },
  { id: "smc-fvg", category: "smc", difficulty: "avancado", kind: "identify", title: "Encontre o FVG", lesson_tags: ["smc"], symbol: "DEMO/USDT", tf: "15m",
    prompt: "Houve um deslocamento forte. Marque o Fair Value Gap.", spec: PRESETS.fvg.spec, visible: 27,
    tasks: (c) => { const [g0, g1] = findFvgUp(c, 17, 24); return [
      zone("t1", "Marque o FVG de alta (entre a máxima do candle 1 e a mínima do candle 3).", g0, g1, 3, `O FVG fica entre ${g0.toFixed(2)} e ${g1.toFixed(2)}.`),
      ch("t2", "Como esse FVG pode ser usado?", ["Zona de compra no retorno, com stop abaixo dele ou da origem do movimento", "Zona de venda obrigatória", "Não serve para nada"], "a", 2, "FVG de alta deixado por deslocamento costuma ser zona de interesse comprador."),
    ]; }, debrief: "Regra dos três candles: mínima do 3 acima da máxima do 1. O valor da zona depende da estrutura e de estar em discount." },
  { id: "smc-ob-trade", category: "smc", difficulty: "avancado", kind: "trade", title: "Order Block: monte a operação", lesson_tags: ["smc", "risco"], symbol: "DEMO/USDT", tf: "1h",
    prompt: "Um impulso rompeu a estrutura e o preço está voltando. Marque o Order Block e monte uma operação simulada com capital fictício. O resultado hipotético aparece depois.",
    spec: PRESETS["order-block"].spec, visible: 29,
    tasks: (c) => { const ob = c[15]; return [
      zone("t1", "Marque o Bullish Order Block (último candle de baixa antes do impulso).", ob.l, ob.h, 3, "O último candle vermelho antes do impulso que fez BOS."),
      { pub: { id: "t2", type: "trade", prompt: "Monte a operação: lado, entrada, stop, alvo, risco % e alavancagem (capital fictício).", help: "A avaliação considera direção coerente, stop além da invalidação, R:R ≥ 2, risco ≤ 2% e entrada na zona." },
        key: { id: "t2", type: "trade", sides: ["long"], invalidation: r2(ob.l), min_rr: 2, max_risk: 2, entry_lo: r2(ob.l), entry_hi: r2(ob.h + 0.3), points: 8, explain: "Compra no retorno ao OB, stop abaixo da mínima do OB, alvo na liquidez acima (topo do impulso ou além)." } },
    ]; }, debrief: "O primeiro retorno ao OB válido costuma reagir. O stop abaixo do OB define o risco; o alvo na liquidez define o retorno." },
  { id: "smc-sweep-trade", category: "smc", difficulty: "avancado", kind: "trade", title: "Varredura de liquidez", lesson_tags: ["smc", "risco"], symbol: "DEMO/USDT", tf: "15m",
    prompt: "O preço passou abaixo dos fundos iguais e voltou. Interprete e, se fizer sentido, monte uma operação simulada.",
    spec: PRESETS["liquidity-sweep"].spec, visible: 35,
    tasks: (c) => { const w = minLow(c, 30, 34); return [
      ch("t1", "O que aconteceu?", ["Rompimento de baixa confirmado", "Varredura do sell side liquidity com fechamento de volta", "BOS de alta"], "b", 2, "Pavio abaixo dos fundos iguais e fechamento de volta acima."),
      { pub: { id: "t2", type: "trade", prompt: "Monte a operação simulada.", help: "Stop além do pavio da varredura; alvo na liquidez do outro lado." },
        key: { id: "t2", type: "trade", sides: ["long"], invalidation: r2(w), min_rr: 2, max_risk: 2, points: 8, explain: "Compra após o sweep, stop abaixo do pavio, alvo nos topos acima." } },
    ]; }, debrief: "Sem fechamento de volta, não é varredura. Com ele, o pavio vira a invalidação natural." },
  { id: "risco-tamanho", category: "risco", difficulty: "iniciante", kind: "scenario", title: "Calcule o tamanho da posição", lesson_tags: ["risco"], symbol: "DEMO/USDT", tf: "—",
    prompt: "Capital fictício de 2.000 USDT. Risco de 1% por operação. LONG com entrada 50 e stop 48. Alavancagem 5×.",
    context: "Use a calculadora de risco se quiser. Responda com números.",
    tasks: () => [
      level("t1", "Quanto você perde (em USDT) se o stop for atingido, antes das taxas?", 20, 0.5, 2, "1% de 2.000 = 20 USDT.", "USDT"),
      level("t2", "Qual é a quantidade?", 10, 0.2, 3, "20 ÷ (50 − 48) = 10 unidades.", "unidades"),
      level("t3", "Qual é a margem com 5×?", 100, 2, 2, "Nocional 10 × 50 = 500; margem = 500 ÷ 5 = 100 USDT.", "USDT"),
      ch("t4", "Se você usasse 50× com a mesma quantidade, o prejuízo no stop seria:", ["O mesmo (20 USDT), mas a liquidação ficaria perto demais", "10 vezes maior", "Zero"], "a", 2, "O prejuízo depende de quantidade × distância do stop; a alavancagem muda margem e liquidação."),
    ], debrief: "Risco $ = capital × %; quantidade = risco ÷ distância do stop; margem = nocional ÷ alavancagem." },
  { id: "gestao-andamento", category: "gestao", difficulty: "intermediario", kind: "manage", title: "Operação em andamento", lesson_tags: ["gestao", "estrutura"], symbol: "DEMO/USDT", tf: "1h",
    prompt: "Você está comprado desde o pullback no HL (candle ~31), com stop abaixo do HL. Avalie a situação atual. Nenhuma decisão é garantida: o exercício avalia o raciocínio.",
    spec: PRESETS["structure-choch"].spec, visible: 47,
    tasks: () => [
      ch("t1", "A estrutura de alta continua válida?", ["Sim, nada mudou", "Não: houve fechamento abaixo do último HL (CHoCH)", "Não dá para saber nada"], "b", 2, "O fechamento abaixo do HL quebra a estrutura que justificava a compra."),
      ch("t2", "O stop continua adequado ao plano?", ["Sim; se não foi atingido ainda, ele deve ser respeitado e não afastado", "Afastar o stop para dar espaço", "Remover o stop"], "a", 2, "Stop só se move a favor."),
      ch("t3", "Conforme as regras apresentadas, o mais coerente é:", ["Encerrar ou reduzir, porque a premissa da operação deixou de valer", "Comprar mais para melhorar o preço médio", "Esperar 'voltar' sem plano"], "a", 2, "Quando a ideia é invalidada, a gestão manda proteger o capital."),
    ], debrief: "Operação aberta se avalia pela premissa: se a estrutura que a justificava quebrou, o plano manda proteger o capital." },
  { id: "mtf-conflito", category: "estrategia", difficulty: "avancado", kind: "scenario", title: "Timeframes em conflito", lesson_tags: ["estrategia"], symbol: "DEMO/USDT", tf: "4h · 1h · 15m",
    prompt: "No 4h a estrutura é de baixa (LH/LL). No 1h o preço chegou em um suporte. No 15m apareceu um CHoCH de alta.",
    context: "Cenário descrito em texto (sem gráfico).",
    tasks: () => [
      ch("t1", "Pela estratégia multi-timeframe, o mais coerente é:", ["Comprar com tamanho normal", "Aguardar alinhamento, ou tratar como operação contra a tendência com risco reduzido e alvo curto, se o plano permitir", "Vender sem stop"], "b", 3, "Conflito entre timeframes reduz a probabilidade; o plano padrão é aguardar."),
      mul("t2", "O que mudaria a leitura a favor de compras?", ["CHoCH de alta no 4h", "BOS de alta no 1h acima do último LH", "Mais um candle verde no 15m"], ["a", "b"], 2, "Mudanças na estrutura dos timeframes maiores mudam o contexto; um candle no 15m não."),
    ], debrief: "Direção no maior, zona no médio, gatilho no menor. Conflito = aguardar." },
  { id: "final-plano", category: "mindset", difficulty: "avancado", kind: "scenario", title: "Desafio Final — Plano e limites", lesson_tags: ["mindset", "gestao", "risco"], symbol: "—", tf: "—",
    prompt: "Defina o seu plano com capital FICTÍCIO. Os números precisam ser coerentes com preservação de capital.",
    tasks: () => [
      { pub: { id: "t1", type: "range", prompt: "Capital fictício (USDT)", unit: "USDT", min: 100 }, key: { id: "t1", type: "range", min: 100, max: 100000000, points: 1, explain: "Qualquer capital fictício a partir de 100." } },
      { pub: { id: "t2", type: "range", prompt: "Risco por operação (% do capital)", unit: "%" }, key: { id: "t2", type: "range", min: 0.1, max: 2, points: 3, explain: "Entre 0,1% e 2% (iniciantes: 0,25–1%)." } },
      { pub: { id: "t3", type: "range", prompt: "Limite de perda diária (% do capital)", unit: "%" }, key: { id: "t3", type: "range", min: 0.3, max: 5, points: 2, explain: "Um limite diário entre ~2 e 3 operações perdidas costuma ser coerente." } },
      { pub: { id: "t4", type: "range", prompt: "Limite de perda semanal (% do capital)", unit: "%" }, key: { id: "t4", type: "range", min: 1, max: 10, points: 2, explain: "O semanal deve ser maior que o diário e ainda preservar o capital." } },
      { pub: { id: "t5", type: "range", prompt: "Drawdown máximo para parar e revisar (% do capital)", unit: "%" }, key: { id: "t5", type: "range", min: 3, max: 20, points: 2, explain: "Entre 3% e 20%: acima disso a recuperação fica muito difícil." } },
      { pub: { id: "t6", type: "text", prompt: "Escreva seu plano operacional resumido: estratégia, horários, quando NÃO operar e o que faz ao atingir um limite.", help: "Mínimo de 150 caracteres." }, key: { id: "t6", type: "text", min_chars: 150, points: 3, explain: "Um plano escrito com estratégia, horário, filtros e ação nos limites." } },
      ch("t7", "Você atingiu o limite diário às 10h. O que o plano manda?", ["Encerrar o dia", "Reduzir o tamanho e continuar", "Aumentar o tamanho para recuperar"], "a", 2, "Limite atingido = dia encerrado."),
    ], debrief: "Preservar capital começa nos números: risco pequeno, limites em camadas e um plano escrito." },
  { id: "final-perdas", category: "mindset", difficulty: "avancado", kind: "scenario", title: "Desafio Final — Sequência de perdas", lesson_tags: ["mindset"], symbol: "—", tf: "—",
    prompt: "Você seguiu o plano e tomou 5 stops seguidos esta semana (−5R). Seu limite semanal é −6R. Você está irritado e um setup aparece.",
    tasks: () => [
      ch("t1", "Qual a decisão mais coerente?", ["Operar o setup com o dobro do tamanho para recuperar", "Aplicar a regra de redução (ex.: metade do risco) ou pausar, e operar só se o setup cumprir o checklist", "Desligar o stop"], "b", 3, "Depois de sequência ruim e emoção forte: reduzir risco ou pausar; nunca aumentar."),
      mul("t2", "O que fazer na revisão do fim de semana?", ["Verificar se as perdas seguiram o plano (variância x execução)", "Mudar de estratégia imediatamente", "Registrar a emoção e o que a provocou", "Apagar as operações ruins do diário"], ["a", "c"], 3, "Separe variância de erro e registre o comportamento; não mude o método sem amostra nem apague dados."),
    ], debrief: "Sequências fazem parte. A resposta profissional é proteger o capital e analisar com dados." },
  { id: "final-fomo", category: "mindset", difficulty: "avancado", kind: "scenario", title: "Desafio Final — FOMO no rompimento", lesson_tags: ["mindset"], symbol: "DEMO/USDT", tf: "15m",
    prompt: "Um ativo que NÃO estava no seu plano subiu forte nos últimos candles e todos no grupo estão comprando.",
    spec: PRESETS["sr-flip"].spec, visible: 32,
    tasks: () => [
      ch("t1", "Qual é a atitude alinhada ao plano?", ["Comprar a mercado agora", "Não operar; se quiser, estudar o ativo e planejar uma entrada futura (ex.: reteste) com stop e alvo", "Vender a descoberto por impulso"], "b", 3, "Fora do plano, fora do mercado. Um reteste planejado é outra história."),
      ch("t2", "Por que entrar agora costuma ser ruim?", ["Stop distante e R:R ruim, perto de uma possível exaustão", "Porque o volume é proibido", "Porque o ativo nunca mais sobe"], "a", 2, "Entradas por FOMO acontecem longe da invalidação."),
    ], debrief: "Perder um movimento custa zero; entrar mal custa dinheiro." },
  { id: "final-operacao", category: "gestao", difficulty: "avancado", kind: "trade", title: "Desafio Final — Operação completa", lesson_tags: ["mindset", "risco", "estrategia"], symbol: "DEMO/USDT", tf: "1h",
    prompt: "A resistência foi rompida com volume e o preço voltou à zona. Monte a operação completa com capital fictício. Depois, o gráfico revela o que aconteceu.",
    spec: PRESETS["breakout-retest"].spec, visible: 37, pane: "volume",
    tasks: (_c, P) => [
      zone("t1", "Marque a zona rompida (agora suporte).", P(4.0), P(5.2), 2, "A antiga resistência entre ~104 e ~105,2."),
      { pub: { id: "t2", type: "trade", prompt: "Monte a operação: lado, entrada, stop, alvo, risco % e alavancagem.", help: "Stop abaixo da zona; R:R ≥ 2; risco ≤ 2%." },
        key: { id: "t2", type: "trade", sides: ["long"], invalidation: r2(P(4.0)), min_rr: 2, max_risk: 2, entry_lo: r2(P(4.0)), entry_hi: r2(P(6.2)), points: 8, explain: "Compra no reteste, stop abaixo da zona (com folga), alvo projetado acima." } },
    ], debrief: "Rompimento + reteste + stop do outro lado da zona + R:R mínimo + risco pequeno: a operação completa do plano." },
];

/** Monta a parte pública e o gabarito de um desafio. */
export function buildChallenge(ch: Challenge) {
  const all = ch.candles ?? (ch.spec ? generate(ch.spec) : []);
  const start = ch.spec?.start ?? 100; const P = (pct: number) => start * (1 + pct / 100);
  const vis = ch.visible ?? all.length; const visible = all.slice(0, vis); const reveal = all.slice(vis);
  const tasks = ch.tasks(all, P);
  return {
    data: { symbol: ch.symbol, tf: ch.tf, data_kind: "simulado", context: ch.context ?? null, candles: visible, ema: ch.ema ?? null, pane: ch.pane ?? null, tasks: tasks.map((t) => t.pub) },
    key: { tasks: tasks.map((t) => t.key), debrief: ch.debrief },
    reveal: { candles: reveal },
  };
}
