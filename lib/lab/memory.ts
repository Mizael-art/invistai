/** Memória do mercado: o que aconteceu nas velas seguintes sempre que uma configuração apareceu, comparado com uma vela qualquer do mesmo período. */
import type { Candle } from "@/lib/futures/market";
import type { Signal } from "@/lib/chart/strategy";
export interface Mem { n: number; h: number[]; rows: { h: number; n: number; avg: number; med: number; up: number; base: number; baseUp: number; best: number; worst: number }[]; cases: { t: number; dir: "long" | "short"; e: number; after: (number | null)[] }[] }
const H = [1, 5, 10, 20, 50];
export function memory(d: Candle[], sg: Signal[]): Mem {
  const rows = H.map((h) => { const r = sg.flatMap((s) => (d[s.i + h] ? [(d[s.i + h].c / d[s.i].c - 1) * 100 * (s.dir === "long" ? 1 : -1)] : [])).sort((a, b) => a - b), L = sg.filter((s) => s.dir === "long").length, all: number[] = []; for (let i = 0; i + h < d.length; i++) all.push((d[i + h].c / d[i].c - 1) * 100); const m = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), w = sg.length ? L / sg.length : 1, up = all.filter((x) => x > 0).length / Math.max(1, all.length); return { h, n: r.length, avg: m(r), med: r[Math.floor(r.length / 2)] ?? 0, up: r.length ? (100 * r.filter((x) => x > 0).length) / r.length : 0, base: m(all) * (2 * w - 1), baseUp: 100 * (w * up + (1 - w) * (1 - up)), best: r.at(-1) ?? 0, worst: r[0] ?? 0 }; });
  return { n: sg.length, h: H, rows, cases: sg.slice(-60).reverse().map((s) => ({ t: d[s.i].t, dir: s.dir, e: d[s.i].c, after: H.map((h) => (d[s.i + h] ? (d[s.i + h].c / d[s.i].c - 1) * 100 * (s.dir === "long" ? 1 : -1) : null)) })) };
}
