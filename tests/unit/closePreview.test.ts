import { describe, expect, it } from "vitest";
import { closePreview } from "@/lib/calls";
const c = { direction: "long" as const, entry: 100, stop: 95, leverage: 5, targets_hit: 0, tp1: 120, tp2: null, tp3: null, tp4: null };
describe("prévia do encerramento da call", () => {
  it("manual usa o preço informado; sem preço não encerra", () => { expect(closePreview(c, "manual", 104, 104)).toMatchObject({ exit: 104, pct: 20, far: false }); expect(closePreview(c, "manual", undefined, 104)).toBeNull(); });
  it("stop com o preço longe do stop avisa", () => { expect(closePreview(c, "stop", undefined, 104)).toMatchObject({ exit: 95, pct: -25, far: true }); expect(closePreview(c, "stop", undefined, 94.9)?.far).toBe(false); expect(closePreview({ ...c, direction: "short", stop: 105 }, "stop", undefined, 100)?.far).toBe(true); });
  it("alvo usa o último alvo atingido", () => { expect(closePreview({ ...c, targets_hit: 1 }, "targets", undefined, 121)).toMatchObject({ exit: 120, pct: 100 }); });
});
