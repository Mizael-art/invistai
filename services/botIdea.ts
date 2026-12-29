import { instruments, klines, tickers } from "@/lib/futures/server";
import { NON_CRYPTO, STABLE } from "@/lib/engine/providers";
import { isMeme } from "@/lib/memecoins";
import { memeSymbols } from "@/services/market/coingecko";
import { can, COST, type Credits, type PlanId } from "@/lib/plans";
import { comboOf, decide, drift, methods, METHOD_NAME, MIN_BARS, reach, trend, type Bar, type BotIdea, type Found, type IdeaResult, type Method } from "@/lib/tradebots/idea";
import type { ComboParams } from "@/lib/tradebots/engine";
import { gridPrices, lossAtStop, minCapital } from "@/lib/tradebots/sizing";
import { activeAccount, creds, EX_NAME, listConnections, loadSnapshot } from "@/services/broker";
import { aiCredits, spendCredits } from "@/services/subscription";
import { botEx } from "@/services/tradebots";

/** IA que monta robôs (Pro e Max): varre os contratos mais negociados, escolhe moeda, lado, método, configuração e alavancagem nas velas antigas, confere nas novas e calcula o capital mínimo. Não cria nada. */
export interface IdeaIn { connection_id?: string; method?: Method | null; symbol?: string | null; side?: "long" | "short" | null }
type Out = { ok: true; data: IdeaResult; credits: Credits | null } | { ok: false; code: string; message: string; credits?: Credits | null };
const H = 3600e3, UNIVERSE = 24, MIN_TURNOVER = 2e7;
/** Limites da escolha automática: moedas agitadas demais ficam fora, como no teste, que só usou moedas estabelecidas. */
const MAX_ATR = 4, MAX_STOP = 25;
const n1 = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const calma = (f: Found) => f.atr <= MAX_ATR && (f.dca?.cfg.slPct ?? f.grid?.sl ?? 0) <= MAX_STOP;
const bad = (code: string, message: string, credits?: Credits | null): Out => ({ ok: false, code, message, credits });
async function bars(s: string, now: number): Promise<Bar[]> {
  const a = await klines("linear", s, "60", 1000); if (a.length < 900) return []; const b = await klines("linear", s, "60", 1000, a[0].t - 1), m = new Map<number, Bar>(); for (const x of [...b, ...a]) if (x.t + H <= now) m.set(x.t, x); return [...m.values()].sort((x, y) => x.t - y.t);
}
export async function botIdea(user: { id: string; plan: PlanId; admin: boolean }, i: IdeaIn, now = Date.now()): Promise<Out> {
  if (!can(user.plan, "bots") && !user.admin) return bad("plan_required", "A IA que monta robôs é dos planos Pro e Max.");
  const c0 = user.admin ? null : await aiCredits(); if (!user.admin && (!c0 || c0.left < COST.bot)) return bad(c0 ? "analysis_quota" : "unavailable", c0 ? `Montar um robô custa ${COST.bot} créditos e você tem ${c0.left}.` : "Créditos indisponíveis agora.", c0);
  const conns = i.connection_id ? (await listConnections()) ?? [] : (await activeAccount(user.plan, user.admin)).conns, conn = i.connection_id ? conns.find((c) => c.id === i.connection_id) : conns.find((c) => c.status === "active" && c.trading_enabled) ?? conns[0];
  if (!conn) return bad("no_connection", "Crie a conta demo ou conecte sua corretora em Ativos para montar um robô."); if (conn.status !== "active") return bad("invalid_key", "A conexão está inválida. Reconecte a chave em Ativos.");
  const cr = await creds(user.id, conn.id); if (!cr.ok) return bad(cr.code, "Não foi possível abrir a conta agora."); const ex = botEx(cr.data.row.exchange, cr.data.c);
  const [snap, ins, tk, mine, memes] = await Promise.all([loadSnapshot(user.id, conn.id), instruments("linear").catch(() => null), tickers("linear").catch(() => null), cr.data.sb.rpc("tb_mine"), memeSymbols()]);
  if (!snap.ok || snap.data.availableUsd === null) return bad("unavailable", "A corretora não informou o saldo livre agora. Tente de novo em um minuto ou use a conta demo."); if (!ins || !tk) return bad("unavailable", "Os dados do mercado não responderam agora. Tente de novo em um minuto.");
  const free = snap.data.availableUsd, busy = new Set([...snap.data.positions.map((p) => p.symbol), ...((mine.data ?? []) as { bot: { symbols?: string[]; symbol: string; status: string } }[]).filter((m) => m.bot.status !== "stopped").flatMap((m) => m.bot.symbols ?? [m.bot.symbol])]), T = new Map(tk.map((t) => [t.symbol, t]));
  if (i.symbol && isMeme(i.symbol, memes)) return bad("meme", `A IA não monta robô em memecoin, porque ela pode despencar em minutos. Se quiser mesmo assim, crie um robô de ${i.symbol.replace("USDT", "")} na criação manual.`);
  if (i.symbol && busy.has(i.symbol)) return bad("symbol_busy", `Você já tem robô ou posição em ${i.symbol.replace("USDT", "")}. Escolha outra moeda.`);
  const uni = ins.filter((x) => { const t = T.get(x.symbol), b = x.base.replace(/^1000+/, ""); if (x.quote !== "USDT" || x.contractType !== "LinearPerpetual" || x.status !== "Trading" || !t?.mark) return false; if (i.symbol) return x.symbol === i.symbol;
    return !x.tradfi && !STABLE.has(b) && !NON_CRYPTO.has(b) && !isMeme(x.symbol, memes) && !busy.has(x.symbol) && (t.turnover24h ?? 0) >= MIN_TURNOVER && Math.abs(t.fundingRate ?? 0) <= 0.0005 && (x.launchTime ?? 0) <= now - 90 * 24 * H; }).sort((a, b) => (T.get(b.symbol)!.turnover24h ?? 0) - (T.get(a.symbol)!.turnover24h ?? 0)).slice(0, UNIVERSE);
  if (!uni.length) return i.symbol ? bad("no_symbol", "Este contrato não está disponível agora.") : bad("none", busy.size ? "Você já tem robô ou posição nas moedas que passaram no filtro. Pare um deles ou tente mais tarde." : "Nenhuma moeda tem volume suficiente agora. Tente mais tarde.");
  const B = new Map<string, Bar[]>(), F: { s: string[]; f: Found }[] = [], fixo = !!i.symbol;
  for (let k = 0; k < uni.length; k += 8) await Promise.all(uni.slice(k, k + 8).map(async (x) => { const c = await bars(x.symbol, now).catch(() => [] as Bar[]); if (c.length >= MIN_BARS) B.set(x.symbol, c); }));
  if (!B.size) return bad(fixo ? "no_history" : "unavailable", fixo ? "Esta moeda tem pouco histórico para montar um robô com segurança." : "Os dados do mercado não responderam agora. Tente de novo em um minuto.");
  const lado = i.side ?? undefined; if (i.method !== "combo") for (const [s, c] of B) { const L = methods(c, i.method, lado), f = decide(fixo ? L : L.filter(calma)) ?? (fixo ? L.sort((a, b) => b.low - a.low)[0] : null); if (f && (fixo || calma(f))) F.push({ s: [s], f }); }
  if (!fixo && (!i.method || i.method === "combo")) { const a = B.get("BTCUSDT"), b = B.get("ETHUSDT"), f = a && b ? comboOf(a, b, lado) : null; if (f?.passed) F.push({ s: ["BTCUSDT", "ETHUSDT"], f }); }
  if (!F.length) return bad("none", fixo ? "Nenhuma configuração fechou ciclos suficientes nesta moeda. Tente outra." : `Nenhum robô${i.method ? ` ${METHOD_NAME[i.method]}` : ""} passou no teste agora. Esperar também é uma escolha. Nenhum crédito foi usado.`);
  // Vai e vem primeiro: moeda que oscila sem sair do lugar é onde estes robôs fecham mais ciclos (pesquisa de 27/12/2026).
  const anda = new Map([...B].map(([s, c]) => [s, drift(c)])), D = (x: { s: string[] }) => Math.max(...x.s.map((k) => anda.get(k) ?? 1)); F.sort((a, b) => D(a) - D(b)); const ideas: BotIdea[] = []; let need = Infinity, cara = "";
  for (const { s, f } of F) { if (ideas.length >= 3) break;
    try {
      const R = await Promise.all(s.map(async (x) => ({ r: await ex.rules(x), mark: await ex.mark(x) }))); if (R.some((x) => !x.r || !x.mark)) continue; const lots = R.map((x) => ({ mark: x.mark!, qtyStep: x.r!.qtyStep, minQty: x.r!.minQty, minNotional: x.r!.minNotional })), mark = lots[0].mark, teto = Math.max(1, Math.min(5, conn.max_leverage, ...R.map((x) => x.r!.maxLeverage)));
      // Alavancagem: a perda no stop fica em até 30% do capital e o stop vem bem antes da liquidação.
      const lev = (perda: number, dist: number) => Math.max(1, Math.min(teto, Math.floor(Math.min(0.3 / perda, 50 / dist)))); const legs = s.map((symbol) => ({ symbol, side: f.combo?.side ?? ("long" as const), weight: 50 })), T0 = trend(B.get(s[0])!).side, nome = s[0].replace("USDT", ""), up = f.side === "long";
      const bot = f.dca ? { type: "dca" as const, p: f.dca.cfg } : f.grid ? { type: "grid" as const, p: gridPrices(f.grid, mark) } : null, per = bot ? lossAtStop(bot, mark, 1) : f.combo!.sl / 100; if (!per) continue;
      const L = lev(per, f.dca?.cfg.slPct ?? f.grid?.sl ?? f.combo!.sl), combo = f.combo ? { legs, slPct: f.combo.sl * L, tpPct: f.combo.tp * L, rebalancePct: 10 } : undefined, min = minCapital(bot ?? { type: "combo", p: combo as ComboParams }, L, lots); if (!min) continue; if (min > free) { if (min < need) { need = min; cara = nome; } continue; }
      const tend = T0 ? `${nome} está em tendência de ${T0 === "long" ? "alta" : "baixa"} no gráfico de 4 horas` : `${nome} está sem tendência clara no gráfico de 4 horas`, contra = T0 && f.side !== "neutral" && f.side !== T0 ? " Atenção: este robô vai contra ela." : "";
      const volta = D({ s }) < 0.3 ? " Nas últimas 2 semanas ela subiu e desceu bastante sem sair muito do lugar, que é quando este tipo de robô fecha mais ciclos." : "", bravo = calma(f) ? "" : ` ${nome} oscila muito: o stop precisa ficar longe e a perda pode ser rápida.`;
      const why = f.dca ? `${tend}, mas costuma ${up ? "recuar" : "repicar"} ${n1(f.dca.dip.typical)}% no caminho, e às vezes ${n1(f.dca.dip.big)}%. Os reforços entram nessas correções, até ${n1(reach(f.dca.cfg))}%.${contra}${volta}${bravo}` : f.grid ? `${tend}. O Grid ${f.side === "neutral" ? "ganha com o vai e vem" : "aproveita o vai e vem a favor desse lado"}, em uma faixa de ${n1(f.grid.half)}% para cada lado.${contra}${volta}${bravo}` : `Bitcoin e Ethereum estão os dois em tendência de ${up ? "alta" : "baixa"} no gráfico de 4 horas. O Combo entra nos dois, metade em cada.`;
      ideas.push({ symbol: s[0], symbols: s, method: f.method, side: f.side, leverage: L, dca: f.dca?.cfg, grid: f.grid, combo, min, lossPct: per * L * 100, why, passed: f.passed, test: { days: Math.round(f.test.days), cycles: f.test.cycles, stops: f.test.stops, pct: f.test.net * L * 100 } });
    } catch { /* contrato sem resposta: tenta o próximo */ } }
  if (!ideas.length) return Number.isFinite(need) ? bad("small", `O robô mais barato agora é de ${cara} e precisa de US$ ${need}. Sua conta tem US$ ${free.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} livres.`) : bad("none", "Nenhum robô coube nas regras da corretora agora. Tente mais tarde.");
  const paid = await spendCredits("bot"); if (!paid.ok && !user.admin) return bad("analysis_quota", "Seus créditos acabaram.", paid.credits);
  return { ok: true, credits: paid?.credits ?? null, data: { ideas, conn: { id: conn.id, demo: conn.exchange === "demo", label: conn.exchange === "demo" ? "Conta demo" : `${EX_NAME[conn.exchange]}${conn.label ? ` · ${conn.label}` : ""}` }, scanned: B.size, asOf: new Date(now).toISOString() } };
}
