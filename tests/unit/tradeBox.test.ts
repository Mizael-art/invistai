import { describe, expect, it } from "vitest";
import { boxHref, boxIndex, boxInterval, boxParam, gain, isMethod, readBox } from "@/lib/tradeBox";
import { callBoxHref } from "@/lib/callView";
import { posHref } from "@/features/claude/desk";
const now = Date.parse("2026-12-28T22:00:00Z"), home = { side: "long" as const, entry: "0.008148", stop: "0.007157", target: "0.011122", openedAt: "2026-12-27T16:02:00.106Z", exit: "0.014132255418777962", closedAt: "2026-12-28T18:15:00Z", trail: "0.0141" };
const velas = Array.from({ length: 100 }, (_, i) => ({ t: 1e12 + i * 36e5, o: 1, h: 1, l: 1, c: 1, v: 1 }));
describe("caixa do trade", () => {
  it("vai e volta pelo endereço com preços e horários certos", () => {
    const b = readBox(boxParam(home), now)!; expect(b).toMatchObject({ side: "long", entry: 0.008148, stop: 0.007157, target: 0.011122, openedAt: Date.parse(home.openedAt), closedAt: Date.parse(home.closedAt), trail: null }); expect(gain(b, b.exit!)).toBeCloseTo(73.44, 1);
    const o = readBox(boxParam({ side: "short", entry: 0.1573, stop: 0.1715, target: 0.1148, openedAt: "2026-12-25T16:02:00Z", trail: 0.15543 }), now)!; expect(o).toMatchObject({ exit: null, closedAt: null, trail: 0.15543 }); expect(gain(o, 0.1468)).toBeCloseTo(6.675, 2);
  });
  it("recusa endereço mexido ou sem sentido", () => { for (const x of [null, "", "L~1", "X~1~0.9~2~1700000000000~-~-~-", "L~1~1.1~2~1700000000000~-~-~-", "L~1~0.9~0.8~1700000000000~-~-~-", "L~1~0.9~2~99999999999999~-~-~-", "L~1~0.9~2~1700000000000~1.5~-~-", "L~1~0.9~2~1700000000000~1.5~1600000000000~-", "L~<b>~0.9~2~1700000000000~-~-~-"]) expect(readBox(x, now), String(x)).toBeNull(); });
  it("acha a vela que contém o horário; antes do histórico fica negativo", () => { expect(boxIndex(velas, 1e12 + 5 * 36e5 + 1800e3, 36e5)).toBe(5); expect(boxIndex(velas, 1e12, 36e5)).toBe(0); expect(boxIndex(velas, 1e12 - 2 * 36e5, 36e5)).toBe(-2); expect(boxIndex(velas, 1e12 + 1e10, 36e5)).toBe(99); expect(boxIndex([], 5, 1)).toBe(0); });
  it("escolhe o tempo gráfico pela duração", () => { expect([2, 12, 48, 200, 2000].map((h) => boxInterval(now - h * 36e5, now))).toEqual(["5", "15", "60", "240", "D"]); });
  it("Claude, bot e calls abrem o gráfico com o trade", () => {
    const q = (h: string) => new URL(h, "http://x").searchParams, p = { moeda: "SOLUSDT", lado: -1 as const, entrada: 100, agora: 95, stop: 98, stop0: 104, alvo: null, qtd: 1, risco: 1, setup: "", em: now - 48 * 36e5 };
    expect(readBox(q(posHref(p)).get("tr"), now)).toMatchObject({ side: "short", stop: 104, target: null, trail: 98, exit: null }); expect(readBox(q(posHref({ ...p, saida: 98, saiuEm: now })).get("tr"), now)).toMatchObject({ exit: 98, closedAt: now, trail: null });
    const c = { symbol: "BERA/USDT", market: "crypto_futures" as const, direction: "long" as const, entry: 1, stop: 0.9, tp1: 1.1, tp2: 1.2, tp3: null, tp4: null, status: "active" as const, exit_price: null, published_at: "2026-12-27T00:00:00Z", created_at: "2026-12-26T00:00:00Z", closed_at: null }; expect(readBox(q(callBoxHref(c as never)!).get("tr"), now)).toMatchObject({ target: 1.2, openedAt: Date.parse(c.published_at) }); expect(callBoxHref({ ...c, status: "canceled" } as never)).toBeNull(); expect(callBoxHref({ ...c, market: "stocks" } as never)).toBeNull();
    expect([posHref(p, "claude"), callBoxHref(c as never)!].map((h) => q(h).get("m"))).toEqual(["claude", "vip"]); expect([isMethod("bot"), isMethod("toString"), isMethod(null)]).toEqual([true, false, false]);
    expect(boxHref("HOMEUSDT", home, "60")).toContain("s=HOMEUSDT&tf=60&v=chart&tr=L%7E");
  });
});
