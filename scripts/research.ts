/* Pesquisa de estratégias: walk-forward simples com corte de data comum.
   IS (dentro da amostra) escolhe os parâmetros pelo resultado AGREGADO de todos os ativos; OOS (fora da amostra) valida.
   Uso: npx tsx scripts/research.ts <pasta com SYMBOL_60.json> <saida.json> */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resample, type C } from "../lib/bot/ind";
import { STRATEGIES } from "../lib/bot/strategies";
import { simulate, stats, type Trade } from "../lib/bot/backtest";

const dir = process.argv[2], outFile = process.argv[3];
const data: Record<string, C[]> = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith("_60.json"))) data[f.split("_")[0]] = (JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as number[][]).map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }));
const syms = Object.keys(data).sort();
const allT = syms.flatMap((s) => [data[s][0].t, data[s].at(-1)!.t]); const t0 = Math.min(...allT), t1 = Math.max(...allT);
const CUT = t0 + (t1 - t0) * 0.6;   // 60% dentro da amostra, 40% fora
const TF: Record<string, number> = { "60": 3600e3, "240": 14400e3, D: 864e5 };
const series = (s: string, tf: string) => (tf === "60" ? data[s] : resample(data[s], 3600e3, TF[tf]));
const idxAt = (c: C[], t: number) => { let i = c.findIndex((x) => x.t >= t); return i < 0 ? c.length : i; };
const agg = (rs: { trades: Trade[] }[]) => { const tr = rs.flatMap((r) => r.trades); const gw = tr.filter((t) => t.pnl > 0).reduce((s, t) => s + t.r, 0), gl = -tr.filter((t) => t.pnl <= 0).reduce((s, t) => s + t.r, 0);
  return { trades: tr.length, pfR: gl > 0 ? gw / gl : 0, expR: tr.length ? tr.reduce((s, t) => s + t.r, 0) / tr.length : 0, sumR: tr.reduce((s, t) => s + t.r, 0), winRate: tr.length ? tr.filter((t) => t.pnl > 0).length / tr.length : 0 }; };
const report: unknown[] = [];
for (const st of STRATEGIES) {
  const per: Record<string, C[]> = Object.fromEntries(syms.map((s) => [s, series(s, st.tf)]));
  // 1) escolhe parâmetros no IS (agregado)
  let best: { p: Record<string, number>; a: ReturnType<typeof agg> } | null = null;
  for (const p of st.grid) {
    const rs = syms.map((s) => simulate(per[s], st, p, { end: idxAt(per[s], CUT) }));
    const a = agg(rs); if (a.trades < 20) continue;
    if (!best || a.expR * Math.sqrt(a.trades) > best.a.expR * Math.sqrt(best.a.trades)) best = { p, a };
  }
  if (!best) { report.push({ id: st.id, name: st.name, style: st.style, tf: st.tf, error: "poucos trades no IS" }); continue; }
  // 2) valida no OOS com os parâmetros escolhidos (warmup usa dados anteriores ao corte, sem trades)
  const oos = syms.map((s) => { const c = per[s]; const r = simulate(c, st, best!.p, { start: idxAt(c, CUT) }); const eqStart = 1000; return { s, ...r, st: stats(r.trades, r.equity, eqStart) }; });
  const a = agg(oos); const pos = oos.filter((r) => r.st.trades > 0 && r.st.retPct > 0).length, withTr = oos.filter((r) => r.st.trades > 0).length;
  const dds = oos.map((r) => r.st.maxDD).sort((x, y) => x - y); const medDD = dds[Math.floor(dds.length / 2)];
  const valid = best.a.pfR >= 1.1 && a.pfR >= 1.2 && a.expR >= 0.08 && a.trades >= 40 && pos >= Math.ceil(withTr * 0.58) && medDD < 20;
  report.push({ id: st.id, name: st.name, style: st.style, tf: st.tf, params: best.p, is: best.a, oos: a, assetsPositive: `${pos}/${withTr}`, medianDD: medDD, valid,
    perAsset: oos.map((r) => ({ s: r.s, trades: r.st.trades, winRate: +(r.st.winRate * 100).toFixed(1), pf: +r.st.pf.toFixed(2), retPct: +r.st.retPct.toFixed(1), maxDD: +r.st.maxDD.toFixed(1) })) });
  console.log(`${valid ? "VALIDA " : "reprov."} ${st.id.padEnd(22)} ${JSON.stringify(best.p).padEnd(22)} IS pf ${best.a.pfR.toFixed(2)} exp ${best.a.expR.toFixed(3)} n${best.a.trades} | OOS pf ${a.pfR.toFixed(2)} exp ${a.expR.toFixed(3)} n${a.trades} win ${(a.winRate * 100).toFixed(0)}% +ativos ${pos}/${withTr} ddMed ${medDD.toFixed(1)}%`);
}
writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), cut: new Date(CUT).toISOString(), from: new Date(t0).toISOString(), to: new Date(t1).toISOString(), symbols: syms, costs: "taxa 0,055%/lado + slippage 0,03% + funding 0,01%/8h contra", risk: "1% do capital por trade, alavancagem máx. 5x", report }, null, 1));
