import { describe, expect, it } from "vitest";
import { swingWalk } from "@/lib/trading/swing";
import { group, WEEK_MS } from "@/lib/trading/rule";
import type { Candle } from "@/lib/futures/market";
/** Liga pontos (preços) com velas de 1 em 1. */
const path = (...p: number[]): Candle[] => { const o: Candle[] = []; let x = p[0]; for (const q of p.slice(1)) while (x !== q) { const n = x + Math.sign(q - x); o.push({ t: o.length * 900e3, o: x, h: Math.max(x, n) + 0.2, l: Math.min(x, n) - 0.2, c: n, v: 1 }); x = n; } return o; };
describe("estrutura principal e interna", () => {
  it("alta com recuo: o CHOCH interno não muda a direção principal; o fim do recuo volta a favor", () => {
    const c = path(100, 110, 105, 120, 114, 118, 111, 116, 113, 119), { states, events } = swingWalk(c), s = states.at(-1)!; expect(s.dir).toBe("up");
    expect(events.some((e) => e.level === "inner" && e.kind === "CHOCH" && e.dir === "down")).toBe(true); expect(states.some((x) => x.pull && x.inner === "down" && x.dir === "up")).toBe(true); expect(s.inner).toBe("up"); expect(events.some((e) => e.level === "main" && e.kind === "CHOCH")).toBe(false);
  });
  it("fechar além do ponto protegido vira a tendência principal; só o pavio não", () => {
    const c = path(100, 110, 105, 120, 114, 118, 111, 125, 120), lv = swingWalk(c).states.at(-1)!.strong!.price, w = [...c, { ...c.at(-1)!, t: c.length * 900e3, o: 120, h: 120, l: lv - 1, c: lv + 2 }]; expect(swingWalk(w).states.at(-1)!.dir).toBe("up"); const d = [...c, { ...c.at(-1)!, t: c.length * 900e3, o: 120, h: 120, l: lv - 1, c: lv - 0.5 }], z = swingWalk(d); expect(z.states.at(-1)!.dir).toBe("down"); expect(z.events.at(-1)).toMatchObject({ level: "main", kind: "CHOCH", dir: "down", price: lv });
  });
  it("não olha o futuro: o estado em cada vela é igual com ou sem as velas seguintes", () => { const c = path(100, 112, 104, 118, 109, 116, 101, 107, 95, 103, 90, 99), a = swingWalk(c).states; for (let n = 10; n < c.length; n += 7) expect(swingWalk(c.slice(0, n)).states).toEqual(a.slice(0, n)); });
  it("junta velas em semanas e descarta as incompletas", () => { const D = 864e5, c = Array.from({ length: 30 }, (_, i) => ({ t: i * D, o: i, h: i + 1, l: i - 1, c: i + 0.5, v: 1 })), g = group(c, WEEK_MS, 30 * D); expect(g.every((x) => new Date(x.t).getUTCDay() === 1)).toBe(true); expect(g).toHaveLength(3); expect(g[0]).toMatchObject({ o: 4, c: 10.5, h: 11, l: 3, v: 7 }); });
});
