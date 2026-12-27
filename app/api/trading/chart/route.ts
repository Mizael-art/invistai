import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { trainingFor } from "@/lib/ai/prompt";
import { kbSearch, loadTraining, readersFirst } from "@/lib/ai/knowledge";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { analysisQuota, getEntitlements, takeAnalysis } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { instruments, klines } from "@/lib/futures/server";
import { isInterval, type Candle, type IntervalKey } from "@/lib/futures/market";
import { answerLocal, HTF, keepKnownNumbers, readChart, TF_LABEL, type ChartRead } from "@/lib/trading/chartRead";
import { history, historyText, replay, type History } from "@/lib/trading/chartHistory";
import { CLAUDE_ID, claudeLabel, claudeReady, runClaude } from "@/lib/ai/claude";
import { claudeClaim, claudeDone, claudeRefund, claudeSpend, type Credits } from "@/services/claude";
import { llmChain, modelId, modelLabel, runText, withChain, type LlmEnv } from "@/lib/ai/llm";

export const runtime = "nodejs";
export const maxDuration = 60;
const Body = z.object({
  symbol: z.string().regex(/^[A-Z0-9]{2,20}USDT$/), interval: z.string().refine(isInterval),
  comment: z.boolean().optional(), ticket: z.string().max(64).optional(), spend: z.string().uuid().optional(), question: z.string().trim().min(1).max(500).optional(), model: z.string().max(120).optional(), asOf: z.number().int().positive().optional(),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(3000) })).max(8).optional(),
}).strict();
const LIMIT = 600;

/** Os quatro tempos do mapa macro/micro: são sempre os mesmos, seja qual for o gráfico aberto, para a direção não mudar de tela para tela. */
const LADDER: IntervalKey[] = ["D", "240", "60", "15"];
async function read(symbol: string, interval: IntervalKey, asOf?: number): Promise<ChartRead | null> {
  const need = [...new Set<IntervalKey>([interval, HTF[interval], ...LADDER])], cut = (c: Candle[]) => (asOf ? c.filter((x) => x.t <= asOf) : c);
  const [got, ins, btc] = await Promise.all([Promise.all(need.map((i) => (i === interval ? klines("linear", symbol, i, LIMIT) : klines("linear", symbol, i, LIMIT).catch(() => [] as Candle[])))), instruments("linear").catch(() => []), symbol === "BTCUSDT" ? Promise.resolve(undefined) : klines("linear", "BTCUSDT", interval, LIMIT).catch(() => undefined)]);
  // numa pergunta, a leitura é a mesma que está desenhada: velas posteriores à análise não entram
  const by = Object.fromEntries(need.map((k, i) => [k, cut(got[i])])) as Partial<Record<IntervalKey, Candle[]>>;
  return readChart({ symbol, interval, tick: ins.find((i) => i.symbol === symbol)?.tickSize ?? 0.01, candles: by[interval]!, htf: interval === "D" ? undefined : by[HTF[interval]], btc: btc && cut(btc), ladder: Object.fromEntries(LADDER.filter((k) => by[k]?.length).map((k) => [k, by[k]])) });
}
/** Teste da regra nas ~2.000 velas anteriores deste contrato e tempo. Guardado por vela: só recalcula quando uma nova fecha. */
const past = new Map<string, { t: number; v: ReturnType<typeof replay> }>();
async function test(r: ChartRead): Promise<History | null> {
  try {
    const k = `${r.symbol}:${r.interval}`, htf = HTF[r.interval], hit = past.get(k); if (hit && hit.t === r.asOf) return history(hit.v, r.idea?.setup ?? null, r.idea?.side ?? null);
    const a = await klines("linear", r.symbol, r.interval, 1000), [b, h] = await Promise.all([a.length ? klines("linear", r.symbol, r.interval, 1000, a[0].t - 1).catch(() => []) : Promise.resolve([]), htf === r.interval ? Promise.resolve([]) : klines("linear", r.symbol, htf, 1000)]);
    const c = [...b.filter((x) => x.t < a[0].t), ...a].filter((x) => x.t < r.asOf); if (c.length < 400) return null;
    const v = replay({ symbol: r.symbol, interval: r.interval, tick: r.tick, candles: c, htf: h }); if (past.size > 300) past.clear(); past.set(k, { t: r.asOf, v }); return history(v, r.idea?.setup ?? null, r.idea?.side ?? null);
  } catch { return null; }
}
const COMMENT = "Dê o seu parecer sobre este gráfico agora, como um trader experiente falando com o dono da conta: o que mais chama atenção, se vale operar ou esperar, e o que você vigiaria nas próximas velas. Não repita a lista de níveis.";
const system = (r: ChartRead, h: History | null) => `Você é a IA TRADEON e está respondendo sobre um gráfico que o usuário tem aberto: ${r.symbol}, tempo ${TF_LABEL[r.interval]}.
A leitura abaixo foi calculada com velas reais e já está desenhada na tela dele. Ela é a ÚNICA fonte de números:
${JSON.stringify({ preco: r.price, tendencia: r.trend, macro_micro: r.tfs.map((t) => ({ tempo: TF_LABEL[t.tf], direcao: t.dir === "up" ? "alta" : t.dir === "down" ? "baixa" : "indefinida", fase: t.phase, ponto_protegido: t.strong, extremo: t.weak, medias_50_200: t.ema })), ponto_protegido: r.strong, extremo: r.weak, medias: r.ema, regime: r.regime, confianca: r.confidence, faixa: r.range, rompimentos: r.breaks.map(({ kind, dir, price, inner }) => ({ kind, dir, price, nivel: inner ? "micro (interno)" : "principal" })), liquidez: r.liquidity.map((l) => ({ lado: l.side === "buy" ? "compra (acima)" : "venda (abaixo)", preco: l.price, toques: l.touches, varrida: !!l.sweptAt })), fvg: r.fvgs.map(({ dir, top, bottom, filledPct }) => ({ dir, top, bottom, filledPct })), ideia: r.idea, aguardar: r.wait, a_favor: r.favor, contra: r.against, teste_no_historico: h ? historyText(h, TF_LABEL[r.interval]).text : "indisponível", rsi: r.rsi, volume_relativo: r.volRatio, wyckoff: r.sections.find((x) => x.title === "Volume e Wyckoff")?.text })}
REGRAS
- Português do Brasil, direto, no máximo 6 frases curtas ou uma lista curta. Explique termos (BOS, CHOCH, FVG, liquidez) quando ajudarem.
- Nunca escreva preço, nível ou percentual que não esteja na leitura. Se perguntarem algo que ela não traz, diga que a leitura não mostra isso.
- O tempo maior manda: a direção macro vem do primeiro item de macro_micro. CHOCH ou BOS "micro" contra ela é recuo, nunca virada de tendência; diga isso quando aparecer. A tendência macro só muda com fechamento além do ponto_protegido do tempo maior.
- A saída do método é o stop móvel; o alvo é referência.
- Diga também o que pode dar errado. Nunca prometa ganho, nunca incentive aumentar a mão ou a alavancagem. "Aguardar" é resposta válida.
- Você não envia ordens. A decisão é do usuário. Só trate deste gráfico e de trading; recuse outros assuntos com uma frase.`;

const COMMENT_CLAUDE = "Faça a análise completa deste gráfico para o dono da conta, em até 12 frases curtas, separadas em: **O que o gráfico mostra**, **O que eu faria** (operar ou esperar, com os níveis da leitura) e **O que pode dar errado**. Seja honesto quando não houver entrada boa.";
/** Bilhete da análise: o parecer escrito (comment) só sai para uma análise que já foi descontada da cota. */
const ticketOf = (user: string, symbol: string, interval: string, asOf: unknown) => { const k = process.env.BILLING_DB_SECRET; return k ? createHmac("sha256", k).update(`chart:${user}:${symbol}:${interval}:${asOf}`).digest("hex").slice(0, 40) : null; };
/** IA do gráfico (todos os planos, com cota por dia). Sem pergunta: devolve a leitura para desenhar e gasta 1 análise. Com pergunta: responde sobre essa leitura e gasta 1 mensagem. Não envia ordens. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const p = Body.safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { symbol, history: turns = [], asOf, comment } = p.data, question = comment ? (p.data.model === CLAUDE_ID ? COMMENT_CLAUDE : COMMENT) : p.data.question, interval = p.data.interval as IntervalKey, claude = p.data.model === CLAUDE_ID;
  if (claude && !claudeReady()) return NextResponse.json({ error: "claude_off" }, { status: 503 });
  if (!rateLimit(`chart:${ent.user.id}`, Number(process.env.OPP_RATE_PER_MIN) || 12, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const admin = await isAdmin();
  if (comment) { const t = ticketOf(ent.user.id, symbol, interval, claude ? `${asOf}:${p.data.spend}` : asOf); if (!t || p.data.ticket !== t) return NextResponse.json({ answer: null }); }
  if (!question && !admin && !claude) { const q = await analysisQuota(); if (!q) return NextResponse.json({ error: "unavailable" }, { status: 503 }); if (q.remaining === 0) return NextResponse.json({ error: "analysis_quota", quota: q }, { status: 402 }); }
  let r: ChartRead | null;
  try { r = await read(symbol, interval, question ? asOf : undefined); } catch { return NextResponse.json({ error: "unavailable" }, { status: 503 }); }
  if (!r) return NextResponse.json({ error: "insufficient_data" }, { status: 422 });
  const hist = await test(r);
  // Claude: a análise custa 15 créditos, reservados aqui e usados no parecer; não gasta a análise do dia
  if (!question && claude) { const s = await claudeSpend("analysis"); if (!s.ok) return NextResponse.json({ error: s.reason === "unavailable" ? "unavailable" : `claude_${s.reason}`, credits: s.credits }, { status: s.reason === "unavailable" ? 503 : 402 });
    return NextResponse.json({ read: r, history: hist, quota: null, spend: s.id, credits: s.credits, ticket: ticketOf(ent.user.id, symbol, interval, `${r.asOf}:${s.id}`) }, { headers: { "cache-control": "no-store" } }); }
  if (!question) { const t = admin ? null : await takeAnalysis(); if (t && !t.ok) return NextResponse.json({ error: t.quota ? "analysis_quota" : "unavailable", quota: t.quota }, { status: t.quota ? 402 : 503 });
    return NextResponse.json({ read: r, history: hist, quota: t?.quota ?? null, ticket: ticketOf(ent.user.id, symbol, interval, r.asOf) }, { headers: { "cache-control": "no-store" } }); }
  // cada pergunta vale 1 mensagem, na mesma conta do chat
  if (claude) {
    let id = p.data.spend ?? "", credits: Credits | null = null;
    if (comment) { if (!id || !(await claudeClaim(id))) return NextResponse.json({ answer: null }); } else { const s = await claudeSpend("chat"); if (!s.ok) return NextResponse.json({ error: s.reason === "unavailable" ? "unavailable" : `claude_${s.reason}`, credits: s.credits }, { status: s.reason === "unavailable" ? 503 : 402 }); id = s.id; }
    const s1 = await getSupabase(), key = process.env.BILLING_DB_SECRET, [training, hits] = s1 ? await Promise.all([loadTraining(s1, key).catch(() => null), kbSearch(s1, key, question, 3).catch(() => [])]) : [null, []];
    try {
      const a = await runClaude({ system: `${system(r, hist)}${trainingFor({ baseUrl: "", trechos: true }, training, hits)}${comment ? "\n\nEsta é uma análise completa: use até 12 frases curtas, mesmo que a regra acima peça menos." : "\n\nEsta é uma pergunta rápida sobre o gráfico: siga o método, mas não use o formato longo de análise completa."}`, turns: [...turns, { role: "user", content: question }], timeoutMs: 45_000 });
      const text = keepKnownNumbers(a.text, r); if (!text) { credits = await claudeRefund(id); return NextResponse.json(comment ? { answer: null, credits } : { error: "claude_failed", credits }, { status: comment ? 200 : 502 }); }
      credits = await claudeDone(id, a); return NextResponse.json({ answer: text, by: claudeLabel(), switched: false, credits }, { headers: { "cache-control": "no-store" } });
    } catch (e) { console.error("[claude] grafico", (e as Error).message); credits = await claudeRefund(id, e).catch(() => null); return comment ? NextResponse.json({ answer: null, failed: true, credits }) : NextResponse.json({ error: "claude_failed", credits }, { status: 502 }); }
  }
  if (!comment && !admin) { const s0 = await getSupabase(), { data, error } = s0 ? await s0.rpc("ai_try_consume") : { data: null, error: true }, q = (Array.isArray(data) ? data[0] : data) as { allowed: boolean } | null; if (error || !q) return NextResponse.json({ error: "unavailable" }, { status: 503 }); if (!q.allowed) return NextResponse.json({ error: "message_quota" }, { status: 402 }); }

  // Sem nenhuma IA disponível (ou a pedido), a resposta sai da própria leitura: não gasta token e nunca acaba.
  const local = (switched: boolean) => comment ? NextResponse.json({ answer: null }) : NextResponse.json({ answer: answerLocal(question, r), by: "TRADEON", switched }, { headers: { "cache-control": "no-store" } });
  const chain = llmChain(), pick = p.data.model; if (pick === "local" || !chain.length) return local(false);
  // mesmo uso justo do chat da IA
  if (!rateLimit(`ai:min:${ent.user.id}`, 8, 60_000) || !rateLimit(`ai:day:${ent.user.id}`, 300, 86_400_000)) return local(true);
  const sb = await getSupabase(), secret = process.env.BILLING_DB_SECRET, t0 = Date.now();
  const log = async (e: LlmEnv, status: "ok" | "error", x: { in?: number; out?: number; err?: string }) => { if (sb && secret) await sb.rpc("ai_log_request", { secret, p_provider: e.baseUrl.includes("googleapis") ? "gemini" : e.baseUrl.includes("groq") ? "groq" : e.provider, p_model: e.model, p_in: x.in ?? null, p_out: x.out ?? null, p_tools: ["chart_read"], p_status: status, p_error: x.err ?? null, p_latency: Date.now() - t0 }).then(() => {}, () => {}); };
  // o Método TRADEON (Admin → Treinar IA) e a base de conhecimento valem aqui como no chat
  const [training, hits] = sb ? await Promise.all([loadTraining(sb, secret).catch(() => null), kbSearch(sb, secret, question, 3).catch(() => [])]) : [null, []]; const base = system(r, hist), sys = (e: LlmEnv) => `${base}${trainingFor(e, training, hits)}\n\nEsta é uma pergunta rápida sobre o gráfico: siga o método, mas não use o formato longo de análise completa.`;
  try {
    const { value: a, env: used } = await withChain({ chain: readersFirst(chain, training), pick, deadline: t0 + 45_000, perModelMs: 14_000, run: (e, ms) => runText(e, sys(e), [...turns, { role: "user" as const, content: question }], ms), onFail: (e, code) => log(e, "error", { err: `chart_${code}` }) });
    await log(used, "ok", { in: a.inputTokens, out: a.outputTokens }); const text = keepKnownNumbers(a.text, r); if (!text) return local(true);
    return NextResponse.json({ answer: text, by: modelLabel(used.model), switched: !!pick && modelId(used) !== pick }, { headers: { "cache-control": "no-store" } });
  } catch { return local(true); }
}
