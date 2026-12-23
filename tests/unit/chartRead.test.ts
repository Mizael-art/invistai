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
  it("em 400 mercados: ideia sempre coerente, no tick, e todo desenho existe nas velas", () => {
    const by: Record<string, number> = {}; let confirmed = 0, ideas = 0, waits = 0, shorts = 0;
    for (let s = 1; s <= 400; s++) {
      const c = walk(s), r = readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: c, htf: walk(s + 1000) })!; const hs = new Set(c.slice(0, -1).flatMap((x) => [x.h, x.l])), ts = new Set(c.map((x) => x.t));
      for (const b of r.breaks) { expect(hs.has(b.price)).toBe(true); expect(ts.has(b.t0) && ts.has(b.t1) && b.t1 > b.t0).toBe(true); }
      for (const l of r.liquidity) { if (l.side === "buy" ? l.price <= r.range.high : l.price >= r.range.low) expect(hs.has(l.price)).toBe(true); if (!l.sweptAt) expect(l.side === "buy" ? l.price > r.price : l.price < r.price).toBe(true); }
      for (const f of r.fvgs) { expect(hs.has(f.top) && hs.has(f.bottom) && f.top > f.bottom).toBe(true); }
      const i = r.idea, lb = r.breaks.at(-1); if (!i) { waits++; expect(r.wait).toBeTruthy(); continue; } ideas++; const d = i.side === "long" ? 1 : -1; if (d < 0) shorts++;
      expect(d * (i.target - i.entry)).toBeGreaterThan(0); expect(d * (i.entry - i.stop)).toBeGreaterThan(0); expect(i.rr).toBeGreaterThanOrEqual(i.confirmed ? 1.45 : 1.95); expect(i.type).toBe(i.confirmed ? "market" : "limit"); by[i.setup] = (by[i.setup] ?? 0) + 1;
      // Método TRADEON: continuação só com BOS e tempo maior a favor; CHOCH isolado não vira trade; direção é a da estrutura
      expect(lb!.dir).toBe(d > 0 ? "bull" : "bear"); if (i.setup === "continuacao") { expect(lb!.kind).toBe("BOS"); expect(r.htfTrend).toBe(d > 0 ? "up" : "down"); expect(i.counter).toBe(false); } if (lb!.kind === "CHOCH" && i.setup !== "lateral") expect(r.liquidity.some((l) => l.sweptAt) && i.setup === "reversao").toBe(true); if (i.counter) expect(r.confidence).toBe("baixa");
      expect(i.targetPct).toBeGreaterThan(0); expect(i.stopPct).toBeLessThan(0);
      expect(d * (r.price - i.stop)).toBeGreaterThan(0); expect(i.leverage).toBeGreaterThanOrEqual(1); expect(i.leverage).toBeLessThanOrEqual(10); expect(i.entry >= i.zone.bottom || d < 0 || i.confirmed).toBe(true); if (i.confirmed) confirmed++;
      expect(Math.abs(i.entry * 100 - Math.round(i.entry * 100))).toBeLessThan(1e-6); expect(r.sections.map((x) => x.text).join(" ")).not.toMatch(/NaN|undefined|null/);
    }
    expect(ideas).toBeGreaterThan(20); expect(waits).toBeGreaterThan(20); expect(confirmed).toBeGreaterThan(3); expect(shorts).toBeGreaterThan(5); console.log(JSON.stringify({ ideas, waits, shorts, by }));
  });
  it("a vela em formação não cria estrutura, só o preço", () => { const c = walk(3), a = readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: c })!, m = c.map((x) => ({ ...x })); m[300].h *= 1.2; const b = readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: m })!; expect(b.breaks).toEqual(a.breaks); expect(b.fvgs).toEqual(a.fvgs); });
  it("poucas velas → sem leitura; preço muito pequeno funciona", () => { expect(readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: walk(1, 40) })).toBeNull(); expect(readChart({ symbol: "PEPEUSDT", interval: "15", tick: 1e-7, candles: walk(5, 301, 1.23e-2) })!.price).toBeGreaterThan(0); });
  it("ideia vencida quando o preço passa do stop ou do alvo", () => { const i = { side: "short", stop: 110, target: 90 } as never; expect(ideaState(i, 100)).toBe("ok"); expect(ideaState(i, 111)).toBe("stopped"); expect(ideaState(i, 89)).toBe("target"); });
  it("passos em ordem", () => { const p = phases(readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: walk(2) })!); expect(p.map((x) => x.at)).toEqual([...p.map((x) => x.at)].sort((a, b) => a - b)); });
  it("resposta livre: frase com preço inventado sai, preço da leitura fica", () => {
    const r = readChart({ symbol: "XUSDT", interval: "15", tick: 0.1, candles: walk(2, 301, 64000) })!, p = r.liquidity[0].price.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const o = keepKnownNumbers(`A liquidez está em ${p}. O próximo alvo é 71.234,5. Espere o fechamento de 15m.`, r); expect(o).toContain(p); expect(o).not.toContain("71.234"); expect(o).toContain("15m");
  });
  it("resposta sem IA externa cobre as perguntas comuns, com e sem ideia", () => { for (const seed of [1, 2, 3, 4, 5, 6]) { const r = readChart({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: walk(seed) })!; for (const q of ["Por que esse stop?", "Onde está a liquidez?", "Tem FVG aberto?", "É hora de esperar?", "O que cancela a ideia?", "qual o alvo", "oi"]) { const a = answerLocal(q, r); expect(a.length).toBeGreaterThan(30); expect(a).not.toMatch(/undefined|NaN|null/); expect(keepKnownNumbers(a, r).length).toBeGreaterThan(20); } } });
});
