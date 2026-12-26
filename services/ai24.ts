import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { instruments, PUBLIC_BASE } from "@/lib/futures/server";
import { fetchKlines, fetchTickers, type Candle, type IntervalKey, type Ticker } from "@/lib/futures/market";
import { ACCOUNT, confirmedEntry, entryStop, extCheck, EXT_BARS, FRESH_MS, MAX_BARS, monthStop, movingStop, netR, overview, parseSignals, pastTest, planFor, riskCheck, sizeFor, simulate, TF_MS, TFS, track, universe, type OpenLite, type Overview, type Plan, type Tf } from "@/lib/ai24/engine";
import { contextOf, ctxBlock, CTX_TEXT, type Ctx } from "@/lib/ai24/context";
import { HTF, keepKnownNumbers, TF_LABEL, trendOf, type ChartRead, type Setup, type Side } from "@/lib/trading/chartRead";
import { AI24_SETUP, type Ai24Setup } from "@/lib/ai24/labels";
import { historyText } from "@/lib/trading/chartHistory";
import { loadTraining, readersFirst } from "@/lib/ai/knowledge";
import { trainingFor } from "@/lib/ai/prompt";
import { llmChain, modelLabel, runText, withChain } from "@/lib/ai/llm";
import { sendPush, vapidEnv } from "@/lib/push/send";

/** IA 24h — um ciclo (chamado pelo agendador do banco a cada 5 min, sem ninguém com o app aberto):
 *  1) acompanha as operações abertas; 2) retrata o mercado; 3) relê cada moeda quando uma vela de 1h/4h fecha; 4) registra as entradas confirmadas;
 *  5) uma IA escreve o parecer de cada registro e o resumo do mercado. Nada é enviado a corretora. */
export interface Watch { symbol: string; tf: Tf; side: Side; setup: Setup; low: number; high: number; stop: number; target: number; rr: number; confidence: string; counter: boolean; at: number }
export interface Coin { symbol: string; tf: Tf; trend: string; regime: string; why: string; at: number }
interface Row { id: string; symbol: string; tf: Tf; side: Side; setup: Ai24Setup; entry: string; stop: string; target: string; approved: boolean; opened_at: string; max_until: string; last_check: string; analysis: Record<string, unknown>; confidence: string; blocks: string[]; rr: string; risk_usd: string; bar_t: string; trail: string | null }
interface Loaded { open: Row[]; uncommented: Row[]; today_r: number; pnl: number; pnl_month: number; state: { eval?: Record<string, number>; watch?: Record<string, Watch>; coins?: Record<string, Coin>; monthStop?: string; market?: { summary?: { text: string; by: string; at: number } } } }
export interface Ai24Report { ok: boolean; scanned: number; read: number; failed: number; waiting: number; opened: number; closed: number; comments: number; ms: number; error?: string }
const NC = { cache: "no-store" } as const;
const retry = async <T>(f: () => Promise<T>, n = 3): Promise<T> => { let e: unknown; for (let i = 0; i < n; i++) { try { return await f(); } catch (x) { e = x; await new Promise((r) => setTimeout(r, 500 * (i + 1))); } } throw e; };
async function pool<T>(xs: T[], n: number, stop: () => boolean, f: (x: T) => Promise<void>) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length && !stop()) await f(xs[i++]); })); }
const kl = (s: string, i: string, limit: number, end?: number) => retry(() => fetchKlines(PUBLIC_BASE(), "linear", s, i as IntervalKey, limit, end, NC));

export async function runAi24(now = Date.now()): Promise<Ai24Report> {
  const t0 = Date.now(), env = getSupabaseEnv(), secret = process.env.BILLING_DB_SECRET; const rep: Ai24Report = { ok: false, scanned: 0, read: 0, failed: 0, waiting: 0, opened: 0, closed: 0, comments: 0, ms: 0 };
  if (!env || !secret) return { ...rep, error: "not_configured" };
  const sb = createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } }); const l = await sb.rpc("ai24_load", { secret }); if (l.error || !l.data) return { ...rep, error: "db_load" };
  const db = l.data as Loaded, late = (ms: number) => Date.now() - t0 > ms;
  const update: Record<string, unknown>[] = [], open: Record<string, unknown>[] = [], evald = { ...(db.state.eval ?? {}) }, watch = { ...(db.state.watch ?? {}) }, coins = { ...(db.state.coins ?? {}) };
  try {
    const [tk, ins] = await Promise.all([retry(() => fetchTickers(PUBLIC_BASE(), "linear", NC)), instruments("linear")]); const px = new Map(tk.map((t) => [t.symbol, t.last]));
    // 1) operações abertas, vela de 5m por vela de 5m
    const still: OpenLite[] = []; const busy = new Set<string>(); let todayR = Number(db.today_r) || 0, pnl = Number(db.pnl) || 0, month = Number(db.pnl_month) || 0;
    await pool(db.open, 5, () => late(20_000), async (p) => {
      busy.add(`${p.symbol}:${p.tf}`);
      try {
        const be = p.analysis.exit === "entry", mv = be || p.analysis.exit === "trail", since = Date.parse(p.last_check), need = Math.min(1000, Math.ceil((now - since) / 300e3) + 3), risk = Math.abs(+p.entry - +p.stop); const [m5, own] = await Promise.all([kl(p.symbol, "5", need), mv ? kl(p.symbol, p.tf, MAX_BARS + 40).catch(() => []) : Promise.resolve([])]);
        // o stop que valia nas velas ainda não conferidas é o do último ciclo; o novo passa a valer a partir de agora
        const stop = mv && p.trail ? +p.trail : +p.stop, next = be && own.length ? entryStop({ side: p.side, entry: +p.entry, stop: +p.stop, barT: Date.parse(p.bar_t), c: own }) : mv && own.length ? movingStop({ side: p.side, stop: +p.stop, barT: Date.parse(p.bar_t), c: own }) : stop, trail = p.side === "long" ? Math.max(stop, next) : Math.min(stop, next);
        const r = track({ side: p.side, entry: +p.entry, stop, risk, target: mv ? null : +p.target, openedAt: Date.parse(p.opened_at), lastCheck: since, maxUntil: Date.parse(p.max_until) }, m5, now);
        update.push({ id: p.id, last_check: new Date(now).toISOString(), last_price: px.get(p.symbol) ?? m5.at(-1)?.c, best_r: r.best, worst_r: r.worst, ...(mv ? { trail } : {}), ...(r.status === "open" ? {} : { status: r.status, exit: r.exit, r: r.r, closed_at: new Date(r.at!).toISOString() }) });
        if (r.status === "open") still.push({ symbol: p.symbol, side: p.side, approved: p.approved }); else { rep.closed++; if (p.approved) { todayR += r.r!; pnl += r.r! * +p.risk_usd; month += r.r! * +p.risk_usd; } }
      } catch { rep.failed++; still.push({ symbol: p.symbol, side: p.side, approved: p.approved }); }
    });
    for (const p of db.open) if (!busy.has(`${p.symbol}:${p.tf}`)) { busy.add(`${p.symbol}:${p.tf}`); still.push({ symbol: p.symbol, side: p.side, approved: p.approved }); }
    // 1b) stop de perda do mês: fecha as operações da conta no preço do momento e só volta no mês que vem. Sem preço de uma moeda, tenta de novo no próximo ciclo
    const mine = db.open.filter((p) => p.approved && !update.some((u) => u.id === p.id && u.status)), stop = monthStop({ equity: ACCOUNT.start + pnl, month, open: mine.map((p) => ({ side: p.side, entry: +p.entry, stop: +p.stop, riskUsd: +p.risk_usd, price: px.get(p.symbol) ?? null })), saved: db.state.monthStop, now });
    if (stop.stopped) for (const p of mine) { const price = px.get(p.symbol); if (!price) continue; const r = netR({ side: p.side, entry: +p.entry, stop: +p.stop }, price), end = { status: "stop", exit: price, r, closed_at: new Date(now).toISOString() }, u = update.find((x) => x.id === p.id); if (u) Object.assign(u, end); else update.push({ id: p.id, last_check: new Date(now).toISOString(), last_price: price, ...end });
      const k = still.findIndex((x) => x.symbol === p.symbol && x.approved); if (k >= 0) still.splice(k, 1); rep.closed++; todayR += r; pnl += r * +p.risk_usd; month += r * +p.risk_usd; }
    const plan = planFor(ACCOUNT.start + pnl, month, stop.stopped);
    // 2) mercado em geral, só cripto: ações, índices, metais e energia ficam fora
    const other = new Set(ins.filter((i) => i.tradfi).map((i) => i.symbol)), uni = universe(tk.filter((t) => !other.has(t.symbol))); rep.scanned = uni.length; const inU = new Set(uni.map((u) => u.symbol)); for (const m of [watch, coins]) for (const k of Object.keys(m)) if (!inU.has(k.split(":")[0])) delete (m as Record<string, unknown>)[k];
    const btc: Partial<Record<Tf, Candle[]>> = {}; const tick = new Map(ins.map((i) => [i.symbol, i.tickSize]));
    // 3) moeda por moeda: só relê quando uma vela nova fechou (a leitura usa velas fechadas; entre um fechamento e outro ela não muda)
    const barOf = (tf: Tf) => Math.floor(now / TF_MS[tf]) * TF_MS[tf] - TF_MS[tf]; const jobs = TFS.flatMap((tf) => uni.filter((u) => (evald[`${u.symbol}:${tf}`] ?? 0) < barOf(tf)).map((u) => ({ u, tf }))).sort((a, b) => Number(b.tf) - Number(a.tf));
    for (const tf of TFS) if (jobs.some((j) => j.tf === tf)) btc[tf] = await kl("BTCUSDT", tf, 600).catch(() => undefined);
    const four = new Map<string, Promise<Candle[]>>(), get4 = (s: string) => { let p = four.get(s); if (!p) { p = kl(s, "240", 600); four.set(s, p); } return p; }; const found: { u: Ticker; tf: Tf; read: ChartRead; entry: number; barT: number }[] = [];
    await pool(jobs, 5, () => late(32_000), async ({ u, tf }) => {
      const k = `${u.symbol}:${tf}`;
      try {
        const [c, h] = await Promise.all([tf === "240" ? get4(u.symbol) : kl(u.symbol, tf, 600), tf === "240" ? kl(u.symbol, "D", 600) : get4(u.symbol)]);
        // a corretora pode demorar a abrir a vela nova: sem ela, tenta no próximo ciclo
        if (!c.length || c[c.length - 1].t <= barOf(tf)) return; const e = confirmedEntry({ symbol: u.symbol, tf, tick: tick.get(u.symbol) ?? 0.0001, c, htf: h, btc: u.symbol === "BTCUSDT" ? undefined : btc[tf], now });
        rep.read++; evald[k] = barOf(tf); delete watch[k]; if (!e.read) { coins[k] = { symbol: u.symbol, tf, trend: "—", regime: "—", why: "Velas insuficientes.", at: now }; return; }
        const r = e.read, i = r.idea; coins[k] = { symbol: u.symbol, tf, trend: r.trend, regime: r.regime, why: i ? ("why" in e && e.why === "preço fugiu" ? "Confirmou, mas o preço já andou demais." : AI24_SETUP[i.setup]) : r.wait ?? "", at: now };
        if ("entry" in e) found.push({ u, tf, read: r, entry: e.entry, barT: e.barT });
        else if (i && !i.confirmed) watch[k] = { symbol: u.symbol, tf, side: i.side, setup: i.setup, low: i.entry, high: i.entry, stop: i.stop, target: i.target, rr: i.rr, confidence: r.confidence, counter: i.counter, at: now };
      } catch { rep.failed++; }
    });
    // 4) confirmadas: simula, testa no histórico, passa pelo risco e registra. Maior tempo gráfico primeiro; uma operação por moeda e tempo: a observação de 1h não segura a vaga do 4h.
    for (const f of found.sort((a, b) => Number(b.tf) - Number(a.tf) || b.read.idea!.rr - a.read.idea!.rr)) {
      const bk = `${f.u.symbol}:${f.tf}`; if (busy.has(bk) || late(44_000)) continue; busy.add(bk); const i = f.read.idea!;
      try {
        const a = await kl(f.u.symbol, f.tf, 1000), [b, h] = await Promise.all([a.length >= 1000 ? kl(f.u.symbol, f.tf, 1000, a[0].t - 1).catch(() => []) : Promise.resolve([]), kl(f.u.symbol, HTF[f.tf], 1000)]);
        const c = [...b.filter((x) => x.t < a[0].t), ...a].filter((x) => x.t <= f.barT); const odds = simulate(c.slice(-1000), { side: i.side, entry: f.entry, stop: i.stop, target: i.target });
        const hist = c.length >= 400 ? pastTest({ symbol: f.u.symbol, tf: f.tf, tick: f.read.tick, c, htf: h, setup: i.setup, side: i.side }) : null; const ctx = f.tf === "240" ? contextOf({ symbol: f.u.symbol, side: i.side, entry: f.entry, barT: f.barT, c, btc: btc["240"] }) : null, weak = ctxBlock(ctx), blocks = [...riskCheck(f.read, { open: still, todayR, plan }), ...(weak ? [weak] : []), ...(f.tf === "240" && i.setup === "recuo" ? ["recuo simples ficou só em observação: no teste, foi a entrada mais fraca"] : [])], approved = !blocks.length, sz = approved ? sizeFor(plan, f.entry, i.stop) : { qty: 0, risk: 0, margin: 0 };
        const rr = Math.round((Math.abs(i.target - f.entry) / Math.abs(f.entry - i.stop)) * 100) / 100; still.push({ symbol: f.u.symbol, side: i.side, approved });
        open.push({ symbol: f.u.symbol, tf: f.tf, side: i.side, setup: i.setup, entry: f.entry, stop: i.stop, target: i.target, rr, approved, blocks, qty: sz.qty, risk_usd: sz.risk, margin_usd: sz.margin, confidence: f.read.confidence, bar_t: new Date(f.barT).toISOString(), opened_at: new Date(now).toISOString(), max_until: new Date(now + MAX_BARS * TF_MS[f.tf]).toISOString(),
          analysis: { exit: "trail", goal: i.goal, ctx, tfs: f.read.tfs, favor: f.read.favor, against: f.read.against, regime: f.read.regime, trend: f.read.trend, htf: f.read.htf, htfTrend: f.read.htfTrend, odds, hist: hist ? historyText(hist, TF_LABEL[f.tf]) : null, sections: f.read.sections, leverage: ACCOUNT.leverage, plan: { mode: plan.mode, riskPct: plan.riskPct, monthPct: Math.round(plan.monthPct * 100) / 100 } } });
      } catch { rep.failed++; delete evald[`${f.u.symbol}:${f.tf}`]; }
    }
    // 4b) sinais prontos do motor do dono (moeda, lado, stop e nota). Sem eles, o ciclo segue normal
    if (!late(44_000)) { const ex = await sb.rpc("ai24_signals", { secret }); for (const s of parseSignals(ex.error ? [] : ex.data, now)) { const entry = px.get(s.symbol) ?? null, d = s.side === "long" ? 1 : -1, id = `${s.symbol}:forte`; if (!inU.has(s.symbol) || !entry || busy.has(id) || db.open.some((p) => p.symbol === s.symbol && p.setup === "forte") || d * (entry - s.stop) <= 0) continue; busy.add(id); const blocks = extCheck(s, { open: still, todayR, plan }), approved = !blocks.length, sz = approved ? sizeFor(plan, entry, s.stop) : { qty: 0, risk: 0, margin: 0 }, goal = entry + 3 * (entry - s.stop); if (!(goal > 0)) continue; still.push({ symbol: s.symbol, side: s.side, approved });
      open.push({ symbol: s.symbol, tf: "240", side: s.side, setup: "forte", entry, stop: s.stop, target: goal, rr: 3, approved, blocks, qty: sz.qty, risk_usd: sz.risk, margin_usd: sz.margin, confidence: "alta", bar_t: new Date(s.barT).toISOString(), opened_at: new Date(now).toISOString(), max_until: new Date(s.barT + (EXT_BARS + 1) * TF_MS["240"]).toISOString(), analysis: { exit: "entry", goal, ctxScore: s.score, leverage: ACCOUNT.leverage, favor: [`Movimento forte no 4h, com ${s.score} de 5 condições de contexto a favor.`], against: [], plan: { mode: plan.mode, riskPct: plan.riskPct, monthPct: Math.round(plan.monthPct * 100) / 100 } } }); } }
    rep.waiting = Object.keys(watch).length; const ov = overview(uni, btc["240"] ? trendOf(btc["240"].slice(0, -1)) : null), prev = (db.state.market ?? {}) as { ov?: Overview; summary?: { text: string; by: string; at: number } }; if (!ov.btc) ov.btc = prev.ov?.btc ?? null;
    const market = { ov, plan, at: now, summary: prev.summary ?? null }; const ap = await sb.rpc("ai24_apply", { secret, ops: { update, open, state: [{ key: "eval", value: evald }, { key: "watch", value: watch }, { key: "coins", value: coins }, { key: "market", value: market }, ...(stop.stopped ? [{ key: "monthStop", value: stop.id }] : [])], run: { scanned: rep.scanned, read: rep.read, failed: rep.failed, waiting: rep.waiting, closed: rep.closed, ms: Date.now() - t0 } } });
    if (ap.error) throw new Error("db_apply"); const added = (ap.data ?? []) as Row[]; rep.opened = added.length;
    // 5) aviso no celular das aprovadas e textos da IA (se faltar tempo, o próximo ciclo escreve)
    const vapid = vapidEnv(), good = added.filter((x) => x.approved);
    if (vapid && good.length) { const tg = await sb.rpc("finder_push_targets", { secret, p_quality: 100 }); const subs = (tg.data ?? []) as { endpoint: string; p256dh: string; auth: string }[];
      for (const x of good) await Promise.all(subs.map(async (s) => { const o = await sendPush(s, { title: `IA 24h: ${x.side === "long" ? "LONG" : "SHORT"} em ${x.symbol}`, body: `Entrada ${+x.entry} · Stop ${+x.stop} · stop móvel (conta demo da IA)`, url: `/ia-24h?s=${x.id}`, tag: `ai24-${x.id}` }, vapid); if (o === "gone") await sb.rpc("finder_push_gone", { secret, p_endpoint: s.endpoint }); })); }
    const training = await loadTraining(sb, secret).catch(() => null), chain = readersFirst(llmChain(), training);
    if (chain.length) {
      const ask = async (sys: string, q: string) => { const { value, env: e } = await withChain({ chain, deadline: Math.min(Date.now() + 14_000, t0 + 56_000), perModelMs: 9_000, run: (m, ms) => runText(m, `${sys}${trainingFor(m, training, [])}\n\nTarefa de agora: siga exatamente o formato e o tamanho pedidos no começo.`, [{ role: "user", content: q }], ms) }); return { text: value.text, by: modelLabel(e.model) }; };
      for (const x of [...added, ...db.uncommented.filter((u) => !added.some((a) => a.id === u.id))].slice(0, 4)) { if (late(46_000)) break; try { const a = await ask(TRADE_SYS, tradeFacts(x)); const clean = keepPrices(a.text, x); if (clean) { await sb.rpc("ai24_comment", { secret, p_id: x.id, p_text: clean, p_by: a.by }); rep.comments++; } } catch { break; } }
      if (!late(44_000) && (!prev.summary || now - prev.summary.at > 3600e3 - 120e3)) { try { const a = await ask(MARKET_SYS, marketFacts(ov, Object.values(watch), still, plan)); await sb.rpc("ai24_apply", { secret, ops: { state: [{ key: "market", value: { ...market, summary: { ...a, at: now } } }] } }); } catch { /* fica o resumo anterior, com o horário dele */ } }
    }
    rep.ok = true;
  } catch (e) { rep.error = e instanceof Error ? e.message.slice(0, 120) : "unexpected"; await sb.rpc("ai24_apply", { secret, ops: { run: { scanned: rep.scanned, read: rep.read, failed: rep.failed, waiting: rep.waiting, closed: 0, ms: Date.now() - t0, error: rep.error } } }).then(() => {}, () => {}); }
  rep.ms = Date.now() - t0; return rep;
}

const RULES = "Português do Brasil, frases curtas, sem título e sem saudação. Use só os números que estão nos dados; não invente preço, notícia nem motivo. Não prometa ganho e não mande ninguém operar: isto é uma simulação que está sendo medida.";
const DUTY = "Você cuida de uma conta demo de 1.000 USDT como se fosse dinheiro de verdade. A meta é de 3% a 5% ao mês. Entre sem medo quando o setup é aprovado, mas nunca aumente o risco para correr atrás da meta: ficar de fora de um trade ruim também é trabalhar pela meta.";
const TRADE_SYS = `Você é a IA 24h do TRADEON. Uma entrada foi confirmada e registrada em simulação. Explique para um iniciante em exatamente 3 frases curtas: 1) o que o tempo maior mostra e por que a entrada apareceu agora; 2) o principal ponto fraco, tirado de "contra" (se estiver vazio, diga que o método erra mais do que acerta e por isso existe o stop); 3) em que preço ela sai se der errado e que, se andar a favor, o stop acompanha o preço. Não fale de bloqueio, de conta nem de confiança. Não use as palavras edge, R, odds, probabilidade, fraqueza, viés. ${RULES}`;
const MARKET_SYS = `Você é a IA 24h do TRADEON. Escreva de 3 a 5 frases com o retrato do mercado cripto agora: o clima geral, o que BTC e ETH mostram, onde há mais força e fraqueza e se a hora pede paciência. Feche com uma frase sobre a conta e a meta do mês. ${DUTY} ${RULES}`;
const tradeFacts = (x: Row) => { const a = x.analysis as { ctx?: Ctx | null; favor?: string[]; against?: string[]; tfs?: { tf: IntervalKey; dir: string | null; phase: string }[] }; return JSON.stringify({ moeda: x.symbol.replace("USDT", ""), operacao: x.side === "long" ? "compra (ganha se subir)" : "venda (ganha se cair)", tempo_da_entrada: TF_LABEL[x.tf], motivo: x.setup === "recuo" ? `o recuo do tempo maior terminou e o ${TF_LABEL[x.tf]} voltou a favor` : x.setup === "forte" ? "saiu uma vela de 4h bem maior que o normal, a favor da tendência e com o contexto ajudando" : "o preço venceu o último extremo a favor da tendência", tempos: (a.tfs ?? []).map((t) => `${TF_LABEL[t.tf]}: ${t.dir === "up" ? "alta" : "baixa"}${t.phase === "recuo" ? ", em recuo" : ""}`), entrada: +x.entry, stop: +x.stop, a_favor: [...(a.favor ?? []), ...(a.ctx?.ok ?? []).map((k) => CTX_TEXT[k][0])], contra: [...(a.against ?? []), ...(a.ctx?.no ?? []).map((k) => CTX_TEXT[k][1])] }); };
const marketFacts = (o: Overview, w: Watch[], open: OpenLite[], p: Plan) => JSON.stringify({ moedas_em_alta_24h: o.up, moedas_em_queda_24h: o.down, total: o.total, tendencia_btc_4h: o.btc, btc_24h_pct: o.btc24, eth_24h_pct: o.eth24, funding_medio_pct: o.funding === null ? null : +(o.funding * 100).toFixed(4), mais_fortes: o.hot, mais_fracas: o.cold, setups_esperando_confirmacao: w.length, sendo_long: w.filter((x) => x.side === "long").length, operacoes_abertas: open.length, conta_demo_usdt: +p.equity.toFixed(2), resultado_do_mes_pct: +p.monthPct.toFixed(2), meta_do_mes_pct: "3 a 5", situacao: p.mode, risco_por_trade_pct: p.riskPct });
/** Mesmo filtro da IA do gráfico: frase com preço que não está no registro sai. */
const keepPrices = (t: string, x: Row) => keepKnownNumbers(t, { price: +x.entry, atr: 0, tick: +x.entry * 1e-6, range: { high: +x.target, low: +x.stop }, breaks: [], liquidity: priceList(x), fvgs: [], idea: null } as unknown as ChartRead);
const priceList = (x: Row) => { const s = JSON.stringify(x.analysis), e = +x.entry; return [...s.matchAll(/\d[\d.]*(?:,\d+)?/g)].map((m) => ({ price: /,/.test(m[0]) || /^\d{1,3}(\.\d{3})+$/.test(m[0]) ? Number(m[0].replace(/\./g, "").replace(",", ".")) : Number(m[0]) })).filter((p) => p.price > e / 2 && p.price < e * 2); };
export const FRESH = FRESH_MS;
