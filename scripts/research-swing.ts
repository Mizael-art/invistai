/* Pesquisa SWING ampliada (dez/2026): 30 criptos em 4h/1D.
   1) Universo novo: as 2 estratégias já aprovadas, com os parâmetros JÁ fixados, em 18 moedas que elas nunca viram (teste fora da amostra "puro").
   2) Walk-forward com corte de data comum (60/40) nas 30 moedas para todas as estratégias swing (parâmetros escolhidos só no IS).
   Uso: npx tsx scripts/research-swing.ts <pasta 1h> <pasta 4h> <saida.json> */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resample, type C } from "../lib/bot/ind";
import { STRATEGIES } from "../lib/bot/strategies";
import { simulate, stats, type Trade } from "../lib/bot/backtest";
const [d1, d4, outFile] = process.argv.slice(2);
const rows = (f: string) => (JSON.parse(readFileSync(f, "utf8")) as number[][]).map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }));
const c4: Record<string, C[]> = {}; const ORIG: string[] = [], NEW: string[] = [];
for (const f of readdirSync(d1).filter((x) => x.endsWith("_60.json"))) { const s = f.split("_")[0]; c4[s] = resample(rows(`${d1}/${f}`), 3600e3, 14400e3); ORIG.push(s); }
for (const f of readdirSync(d4).filter((x) => x.endsWith("_240.json"))) { const s = f.split("_")[0]; if (c4[s]) continue; c4[s] = rows(`${d4}/${f}`).sort((a, b) => a.t - b.t); NEW.push(s); }
const ALL = [...ORIG, ...NEW].sort(); ORIG.sort(); NEW.sort();
const ser = (s: string, tf: string) => (tf === "240" ? c4[s] : resample(c4[s], 14400e3, 864e5));
const idxAt = (c: C[], t: number) => { const i = c.findIndex((x) => x.t >= t); return i < 0 ? c.length : i; };
const allT = ALL.flatMap((s) => [c4[s][0].t, c4[s].at(-1)!.t]); const t0 = Math.max(...ALL.map((s) => c4[s][0].t)), t1 = Math.min(...ALL.map((s) => c4[s].at(-1)!.t)); void allT;
const CUT = t0 + (t1 - t0) * 0.6;
function agg(tr: Trade[]) { const gw = tr.filter((t) => t.pnl > 0).reduce((s, t) => s + t.r, 0), gl = -tr.filter((t) => t.pnl <= 0).reduce((s, t) => s + t.r, 0); const n = tr.length; const m = n ? tr.reduce((s, t) => s + t.r, 0) / n : 0;
  const sd = n > 1 ? Math.sqrt(tr.reduce((s, t) => s + (t.r - m) ** 2, 0) / (n - 1)) : 0; return { trades: n, pfR: gl > 0 ? +(gw / gl).toFixed(3) : 0, expR: +m.toFixed(4), lo90: +(m - 1.645 * sd / Math.sqrt(Math.max(1, n))).toFixed(4), winRate: n ? +(tr.filter((t) => t.pnl > 0).length / n).toFixed(3) : 0 }; }
const run = (syms: string[], st: (typeof STRATEGIES)[number], p: Record<string, number>, o: (c: C[]) => { start?: number; end?: number }) => syms.map((s) => { const c = ser(s, st.tf); const r = simulate(c, st, p, o(c)); return { s, r, st: stats(r.trades, r.equity) }; });
const swing = STRATEGIES.filter((s) => s.style === "swing");
const report: Record<string, unknown>[] = []; const fresh: Record<string, unknown>[] = [];
const FIX: Record<string, Record<string, number>> = { swing_donchian_4h: { n: 30, k: 3, f: 200 }, swing_turtle_1d: { n: 55, m: 20 } };
for (const [id, p] of Object.entries(FIX)) { const st = swing.find((x) => x.id === id)!; const rs = run(NEW, st, p, () => ({}));
  const a = agg(rs.flatMap((x) => x.r.trades)); const pos = rs.filter((x) => x.st.trades && x.st.retPct > 0).length;
  fresh.push({ id, params: p, ...a, assetsPositive: `${pos}/${rs.filter((x) => x.st.trades).length}` }); console.log("NOVAS", id, JSON.stringify(a), pos); }
for (const st of swing) {
  let best: { p: Record<string, number>; a: ReturnType<typeof agg> } | null = null;
  for (const p of st.grid) { const a = agg(run(ALL, st, p, (c) => ({ end: idxAt(c, CUT) })).flatMap((x) => x.r.trades)); if (a.trades < 30) continue; if (!best || a.expR * Math.sqrt(a.trades) > best.a.expR * Math.sqrt(best.a.trades)) best = { p, a }; }
  if (!best) continue;
  const rs = run(ALL, st, best.p, (c) => ({ start: idxAt(c, CUT) })); const a = agg(rs.flatMap((x) => x.r.trades));
  const withTr = rs.filter((x) => x.st.trades > 0); const pos = withTr.filter((x) => x.st.retPct > 0).length; const dds = rs.map((x) => x.st.maxDD).sort((x, y) => x - y); const medDD = dds[Math.floor(dds.length / 2)];
  const valid = best.a.pfR >= 1.1 && a.pfR >= 1.2 && a.expR >= 0.08 && a.trades >= 40 && pos >= Math.ceil(withTr.length * 0.58) && medDD < 20 && a.lo90 > 0;
  report.push({ id: st.id, tf: st.tf, params: best.p, is: best.a, oos: a, assetsPositive: `${pos}/${withTr.length}`, medianDD: +medDD.toFixed(2), valid });
  console.log(`${valid ? "VALIDA " : "reprov."} ${st.id.padEnd(22)} ${JSON.stringify(best.p).padEnd(22)} IS pf ${best.a.pfR} exp ${best.a.expR} n${best.a.trades} | OOS pf ${a.pfR} exp ${a.expR} lo90 ${a.lo90} n${a.trades} +${pos}/${withTr.length} dd ${medDD.toFixed(1)}`);
}
writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), from: new Date(t0).toISOString(), to: new Date(t1).toISOString(), cut: new Date(CUT).toISOString(), orig: ORIG, added: NEW, freshUniverse: fresh, report }, null, 1));
