import { describe, expect, it } from "vitest";
import { answerLocal, findBreaks, findFvgs, findLiquidity, ideaState, keepKnownNumbers, phases, readChart } from "@/lib/trading/chartRead";
import { swings } from "@/lib/engine/structure";
import type { Candle } from "@/lib/futures/market";

const M = 900e3, T = 1_700_000_100_000 - (1_700_000_100_000 % M);
const mk = (v: [number, number, number, number][]): Candle[] => v.map(([o, h, l, c], i) => ({ t: T + i * M, o, h, l, c, v: 100 }));
function walk(seed: number, n = 301, base = 100): Candle[] { let x = seed * 7919; const r = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32), g = () => (r() + r() + r() - 1.5) * 1.2; let p = base, d = 0; const out: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) { if (i % 24 === 0) d = g() * .35; const o = p, c = o * (1 + (g() + d) * .0022 * (r() < .07 ? 2.6 : 1)); out.push([o, Math.max(o, c) * (1 + r() * .0012), Math.min(o, c) * (1 - r() * .0012), c]); p = c; } return mk(out); }

describe("leitura do gráfico", () => {
  it("FVG de alta: marca a faixa entre a 1ª e a 3ª vela e mede o preenchimento", () => {
    const c = mk([[10, 11, 9, 10], [10, 15, 10, 15], [15, 17, 13, 16], [16, 17, 12, 16]]); expect(findFvgs(c, 0.1)).toEqual([{ dir: "bull", top: 13, bottom: 11, t0: c[1].t, filledPct: 50 }]);
  });
  it("FVG totalmente preenchido some", () => expect(findFvgs(mk([[10, 11, 9, 10], [10, 15, 10, 15], [15, 17, 13, 16], [16, 17, 10, 16]]), 0.1)).toEqual([]));
  it("FVG de baixa", () => expect(findFvgs(mk([[20, 21, 18, 19], [19, 19, 14, 14], [14, 16, 13, 14]]), 0.1)[0]).toMatchObject({ dir: "bear", top: 18, bottom: 16 }));
  it("pavio além do topo com fechamento de volta é varrida; fechamento além é rompimento", () => {
    const base: [number, number, number, number][] = [[1, 2, 1, 2], [2, 3, 2, 3], [3, 4, 3, 4], [4, 10, 4, 5], [5, 6, 4, 5], [5, 6, 4, 5], [5, 6, 4, 5]];
    const a = mk([...base, [5, 11, 5, 6]]), sa = swings(a as never, 3, 3); expect(findLiquidity(a, sa, 0.01)).toMatchObject([{ side: "buy", price: 10, sweptAt: a[7].t }]); expect(findBreaks(a, sa).breaks).toEqual([]);
    const b = mk([...base, [5, 12, 5, 11]]), sb = swings(b as never, 3, 3); expect(findLiquidity(b, sb, 0.01)).toEqual([]); expect(findBreaks(b, sb).breaks).toMatchObject([{ kind: "BOS", dir: "bull", price: 10, t0: b[3].t, t1: b[7].t }]);
  });
  it("em 400 mercados: ideia sempre coerente, a favor do tempo maior e das médias, e todo desenho existe nas velas", () => {
    let confirmed = 0, ideas = 0, waits = 0, shorts = 0; const by: Record<string, number> = {};
    for (let s = 1; s <= 400; s++) {
      const c = walk(s, 601), r = readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: c, htf: walk(s + 1000, 601) })!; const hs = new Set(c.slice(0, -1).flatMap((x) => [x.h, x.l])), ts = new Set(c.map((x) => x.t));
      for (const b of r.breaks) { expect(hs.has(b.price)).toBe(true); expect(ts.has(b.t0) && ts.has(b.t1) && b.t1 > b.t0).toBe(true); }
      for (const l of r.liquidity) if (!l.sweptAt) expect(l.side === "buy" ? l.price > r.price : l.price < r.price).toBe(true);
      expect(r.sections.map((x) => x.text).join(" ")).not.toMatch(/NaN|undefined|null|Infinity/); expect(r.tfs.map((t) => t.tf)).toEqual(["240", "15"]); expect(r.sections.find((x) => x.title === "Macro e micro")!.text).toContain("macro");
      const i = r.idea; if (!i) { waits++; expect(r.wait).toBeTruthy(); continue; } ideas++; const d = i.side === "long" ? 1 : -1; if (d < 0) shorts++; if (i.confirmed) confirmed++; by[i.setup] = (by[i.setup] ?? 0) + 1;
      expect(r.htfTrend).toBe(d > 0 ? "up" : "down"); expect(d * (r.price - r.ema.e200!)).toBeGreaterThan(0); expect(d * (r.ema.e50! - r.ema.e200!)).toBeGreaterThan(0); expect(i.counter).toBe(false);
      expect(d * (i.target - i.entry)).toBeGreaterThan(0); expect(d * (i.entry - i.stop)).toBeGreaterThan(0); expect(i.rr).toBeGreaterThanOrEqual(1.95); expect(d * (r.price - i.stop)).toBeGreaterThan(0); expect(i.type).toBe(i.confirmed ? "market" : "trigger"); expect(["recuo", "continuacao"]).toContain(i.setup);
      expect(i.leverage).toBeGreaterThanOrEqual(1); expect(i.leverage).toBeLessThanOrEqual(10); expect(Math.abs(i.entry * 100 - Math.round(i.entry * 100))).toBeLessThan(1e-6); expect(r.confidence).toBe("baixa");
    }
    expect(ideas).toBeGreaterThan(20); expect(waits).toBeGreaterThan(20); expect(confirmed).toBeGreaterThan(0); expect(shorts).toBeGreaterThan(5); console.log(JSON.stringify({ ideas, waits, shorts, confirmed, by }));
  });
  it("CHOCH no tempo menor contra o maior é micro: a direção não vira e não há ideia contra o maior", () => { let seen = 0; for (let s = 1; s <= 200; s++) { const r = readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: walk(s, 601), htf: walk(s + 1000, 601) })!; const [M, m] = r.tfs; if (M.dir && m.dir && M.dir !== m.dir) { seen++; expect(r.sections.find((x) => x.title === "Macro e micro")!.text).toContain("**micro**"); if (r.idea) expect(r.idea.side).toBe(M.dir === "up" ? "long" : "short"); } } expect(seen).toBeGreaterThan(20); });
  it("mesmo mapa macro/micro em qualquer gráfico aberto", () => { const L = { D: walk(11, 601), "240": walk(12, 601), "60": walk(13, 601), "15": walk(14, 601) }; const f = (i: "15" | "60" | "240", h: Candle[]) => readChart({ symbol: "XUSDT", interval: i, tick: 0.01, candles: L[i], htf: h, ladder: L })!.tfs; expect(f("15", L["240"])).toEqual(f("240", L.D)); expect(f("60", L["240"])).toEqual(f("240", L.D)); });
  it("diário contra o 4h: no 15m a leitura é aguardar", () => { let n = 0; for (let s = 1; s < 120; s++) { const r = readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: walk(s, 601), htf: walk(s + 1000, 601), ladder: { D: walk(s + 2000, 601) } })!; const d = r.tfs[0].dir, h = r.htfTrend; if (d && h !== "range" && d !== h) { n++; expect(r.idea).toBeNull(); expect(r.wait).toContain("diário"); } } expect(n).toBeGreaterThan(20); });
  it("a vela em formação não cria estrutura, só o preço", () => { const c = walk(3), a = readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: c })!, m = c.map((x) => ({ ...x })); m[300].h *= 1.2; const b = readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: m })!; expect(b.breaks).toEqual(a.breaks); expect(b.fvgs).toEqual(a.fvgs); });
  it("poucas velas → sem leitura; preço muito pequeno funciona", () => { expect(readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: walk(1, 40) })).toBeNull(); expect(readChart({ symbol: "PEPEUSDT", interval: "15", tick: 1e-7, candles: walk(5, 301, 1.23e-2) })!.price).toBeGreaterThan(0); });
  it("ideia vencida quando o preço passa do stop ou do alvo", () => { const i = { side: "short", stop: 110, target: 90 } as never; expect(ideaState(i, 100)).toBe("ok"); expect(ideaState(i, 111)).toBe("stopped"); expect(ideaState(i, 89)).toBe("target"); });
  it("passos em ordem", () => { const p = phases(readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: walk(2) })!); expect(p.map((x) => x.at)).toEqual([...p.map((x) => x.at)].sort((a, b) => a - b)); });
  it("resposta livre: frase com preço inventado sai, preço da leitura fica", () => {
    const r = readChart({ symbol: "XUSDT", interval: "15", tick: 0.1, candles: walk(2, 601, 64000) })!, p = r.liquidity[0].price.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const o = keepKnownNumbers(`A liquidez está em ${p}. O próximo alvo é 71.234,5. Espere o fechamento de 15m.`, r); expect(o).toContain(p); expect(o).not.toContain("71.234"); expect(o).toContain("15m");
  });
  it("resposta sem IA externa cobre as perguntas comuns, com e sem ideia", () => { for (const seed of [1, 2, 3, 4, 5, 6]) { const r = readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: walk(seed) })!; for (const q of ["Por que esse stop?", "Onde está a liquidez?", "Tem FVG aberto?", "É hora de esperar?", "O que cancela a ideia?", "qual o alvo", "oi"]) { const a = answerLocal(q, r); expect(a.length).toBeGreaterThan(30); expect(a).not.toMatch(/undefined|NaN|null/); expect(keepKnownNumbers(a, r).length).toBeGreaterThan(20); } } });
});
