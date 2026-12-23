import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { trainingBlock } from "@/lib/ai/prompt";
import { kbSearch, loadTraining } from "@/lib/ai/knowledge";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";
import { instruments, klines } from "@/lib/futures/server";
import { isInterval, type IntervalKey } from "@/lib/futures/market";
import { answerLocal, HTF, keepKnownNumbers, readChart, TF_LABEL, type ChartRead } from "@/lib/trading/chartRead";
import { llmChain, modelId, modelLabel, runText, withChain, type LlmEnv } from "@/lib/ai/llm";

export const runtime = "nodejs";
export const maxDuration = 60;
const Body = z.object({
  symbol: z.string().regex(/^[A-Z0-9]{2,20}USDT$/), interval: z.string().refine(isInterval),
  question: z.string().trim().min(1).max(500).optional(), model: z.string().max(120).optional(), asOf: z.number().int().positive().optional(),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(3000) })).max(8).optional(),
}).strict();
const LIMIT = 300;

async function read(symbol: string, interval: IntervalKey, asOf?: number): Promise<ChartRead | null> {
  const htf = HTF[interval];
  const [c, h, ins, btc] = await Promise.all([klines("linear", symbol, interval, LIMIT), htf === interval ? Promise.resolve([]) : klines("linear", symbol, htf, LIMIT).catch(() => []), instruments("linear").catch(() => []), symbol === "BTCUSDT" ? Promise.resolve(undefined) : klines("linear", "BTCUSDT", interval, LIMIT).catch(() => undefined)]);
  // numa pergunta, a leitura é a mesma que está desenhada: velas posteriores à análise não entram
  return readChart({ symbol, interval, tick: ins.find((i) => i.symbol === symbol)?.tickSize ?? 0.01, candles: asOf ? c.filter((x) => x.t <= asOf) : c, htf: h, btc });
}
const system = (r: ChartRead) => `Você é a IA TRADEON e está respondendo sobre um gráfico que o usuário tem aberto: ${r.symbol}, tempo ${TF_LABEL[r.interval]}.
A leitura abaixo foi calculada com velas reais e já está desenhada na tela dele. Ela é a ÚNICA fonte de números:
${JSON.stringify({ preco: r.price, tendencia: r.trend, tempo_maior: { tf: TF_LABEL[r.htf], tendencia: r.htfTrend }, regime: r.regime, confianca: r.confidence, faixa: r.range, rompimentos: r.breaks.map(({ kind, dir, price }) => ({ kind, dir, price })), liquidez: r.liquidity.map((l) => ({ lado: l.side === "buy" ? "compra (acima)" : "venda (abaixo)", preco: l.price, toques: l.touches, varrida: !!l.sweptAt })), fvg: r.fvgs.map(({ dir, top, bottom, filledPct }) => ({ dir, top, bottom, filledPct })), ideia: r.idea, aguardar: r.wait, a_favor: r.favor, contra: r.against, rsi: r.rsi, volume_relativo: r.volRatio })}
REGRAS
- Português do Brasil, direto, no máximo 6 frases curtas ou uma lista curta. Explique termos (BOS, CHOCH, FVG, liquidez) quando ajudarem.
- Nunca escreva preço, nível ou percentual que não esteja na leitura. Se perguntarem algo que ela não traz, diga que a leitura não mostra isso.
- Diga também o que pode dar errado. Nunca prometa ganho, nunca incentive aumentar a mão ou a alavancagem. "Aguardar" é resposta válida.
- Você não envia ordens. A decisão é do usuário. Só trate deste gráfico e de trading; recuse outros assuntos com uma frase.`;

/** IA do gráfico: sem pergunta, devolve a leitura para desenhar; com pergunta, responde sobre essa mesma leitura. Não envia ordens. PRO/MAX. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!can(ent.plan, "calls") && !(await isAdmin())) return NextResponse.json({ error: "plan_required" }, { status: 403 });
  const p = Body.safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { symbol, question, history = [], asOf } = p.data, interval = p.data.interval as IntervalKey;
  if (!rateLimit(`chart:${ent.user.id}`, Number(process.env.OPP_RATE_PER_MIN) || 12, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  let r: ChartRead | null;
  try { r = await read(symbol, interval, question ? asOf : undefined); } catch { return NextResponse.json({ error: "unavailable" }, { status: 503 }); }
  if (!r) return NextResponse.json({ error: "insufficient_data" }, { status: 422 });
  if (!question) return NextResponse.json({ read: r }, { headers: { "cache-control": "no-store" } });

  // Sem nenhuma IA disponível (ou a pedido), a resposta sai da própria leitura: não gasta token e nunca acaba.
  const local = (switched: boolean) => NextResponse.json({ answer: answerLocal(question, r), by: "TRADEON", switched }, { headers: { "cache-control": "no-store" } });
  const chain = llmChain(), pick = p.data.model; if (pick === "local" || !chain.length) return local(false);
  // mesmo uso justo do chat da IA
  if (!rateLimit(`ai:min:${ent.user.id}`, 8, 60_000) || !rateLimit(`ai:day:${ent.user.id}`, 300, 86_400_000)) return local(true);
  const sb = await getSupabase(), secret = process.env.BILLING_DB_SECRET, t0 = Date.now();
  const log = async (e: LlmEnv, status: "ok" | "error", x: { in?: number; out?: number; err?: string }) => { if (sb && secret) await sb.rpc("ai_log_request", { secret, p_provider: e.baseUrl.includes("googleapis") ? "gemini" : e.baseUrl.includes("groq") ? "groq" : e.provider, p_model: e.model, p_in: x.in ?? null, p_out: x.out ?? null, p_tools: ["chart_read"], p_status: status, p_error: x.err ?? null, p_latency: Date.now() - t0 }).then(() => {}, () => {}); };
  // o Método TRADEON (Admin → Treinar IA) e a base de conhecimento valem aqui como no chat
  const [training, hits] = sb ? await Promise.all([loadTraining(sb, secret).catch(() => null), kbSearch(sb, secret, question, 3).catch(() => [])]) : [null, []]; const sys = `${system(r)}${trainingBlock(training, hits)}\n\nEsta é uma pergunta rápida sobre o gráfico: siga o método, mas não use o formato longo de análise completa.`;
  try {
    const { value: a, env: used } = await withChain({ chain, pick, deadline: t0 + 45_000, perModelMs: 14_000, run: (e, ms) => runText(e, sys, [...history, { role: "user" as const, content: question }], ms), onFail: (e, code) => log(e, "error", { err: `chart_${code}` }) });
    await log(used, "ok", { in: a.inputTokens, out: a.outputTokens }); const text = keepKnownNumbers(a.text, r); if (!text) return local(true);
    return NextResponse.json({ answer: text, by: modelLabel(used.model), switched: !!pick && modelId(used) !== pick }, { headers: { "cache-control": "no-store" } });
  } catch { return local(true); }
}
