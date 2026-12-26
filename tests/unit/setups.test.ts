import { describe, expect, it } from "vitest";
import { detectSetup, explainSetup, trackSignal, MIN_RR } from "@/lib/engine/setups";
import { longScenario, mirror, sweepScenario, rangeScenario } from "../fixtures/setups.mjs";

describe("achador de calls — detecção de setup confirmado", () => {
  it("compra: 4h em alta + BOS no 1h + pullback até o FVG da perna + rompimento no 15m = sinal com stop estrutural e R:R ≥ 2", () => {
    const s = detectSetup(longScenario());
    expect(s).not.toBeNull(); if (!s) return;
    expect(s.side).toBe("long"); expect(s.setup).toBe("fvg_retest"); expect(s.counterTrend).toBe(false);
    expect(s.evidence.join(" ")).toMatch(/pullback até o FVG/); expect(s.evidence.join(" ")).toMatch(/HH.*HL/);
    expect(s.stop).toBeLessThan(s.entry); expect(s.targets[0]).toBeGreaterThan(s.entry);
    expect([...s.targets].sort((a, b) => a - b)).toEqual(s.targets);
    expect(s.rr).toBeGreaterThanOrEqual(MIN_RR); expect(s.quality).toBeGreaterThanOrEqual(55);
    expect(s.evidence.join(" ")).toMatch(/BOS de alta/); expect(s.evidence.join(" ")).toMatch(/15m: (BOS|CHOCH) de alta confirmado/);
    expect(s.confirmAt).toBe("2026-11-20T11:47:00.000Z");
  });
  it("sem gatilho no 15m não há sinal (setup ainda não confirmado) e o diagnóstico diz o que falta", () => {
    const r = explainSetup(longScenario({ trigger: false })); expect(r.signal).toBeNull();
    expect(r.long.join(" ")).toMatch(/aguardando BOS\/CHOCH no 15m/);
  });
  it("order block: pullback que volta até a última vela de baixa antes do impulso e segura = entrada no OB, stop abaixo do OB", () => {
    const s = detectSetup(longScenario({ ob: true }));
    expect(s).toMatchObject({ side: "long", setup: "ob_retest" }); if (!s) return;
    const m = s.evidence.join(" ").match(/order block ([\d.]+)–([\d.]+)/); expect(m).not.toBeNull();
    expect(s.stop).toBeLessThan(Number(m![1])); expect(s.rr).toBeGreaterThanOrEqual(MIN_RR);
  });
  it("lateralização: rompimento com fechamento fora + reteste aceito + 15m = rompimento de lateral; se voltar para dentro, nada", () => {
    const sc = rangeScenario(); const s = detectSetup(sc);
    expect(s).toMatchObject({ side: "long", setup: "range_retest" }); if (!s) return;
    expect(s.evidence.join(" ")).toMatch(/lateralização .* rompida/); expect(s.stop).toBeLessThan(sc.top);
    const f = explainSetup(rangeScenario({ fail: true })); expect(f.signal).toBeNull(); expect(f.long.join(" ")).toMatch(/rompimento falhou/);
  });
  it("pullback que perde o fundo de origem invalida a continuação", () => {
    const s = detectSetup(longScenario({ deep: true })); expect(s?.setup === "bos_pullback" || s?.setup === "range_retest").toBe(false);
  });
  it("gatilho velho (mais de 25 min) não gera sinal", () => {
    const sc = longScenario(); expect(detectSetup({ ...sc, now: sc.now + 15 * 60_000 })).toBeNull();
  });
  it("venda: o mesmo cenário espelhado vira sinal de venda com stop acima e alvos abaixo", () => {
    const sc = longScenario(); const s = detectSetup({ c4: mirror(sc.c4), c1: mirror(sc.c1), c15: mirror(sc.c15), now: sc.now });
    expect(s).not.toBeNull(); if (!s) return;
    expect(s.side).toBe("short"); expect(s.stop).toBeGreaterThan(s.entry); expect(s.targets.every((t) => t < s.entry)).toBe(true);
    expect([...s.targets].sort((a, b) => b - a)).toEqual(s.targets); expect(s.rr).toBeGreaterThanOrEqual(MIN_RR);
    expect(s.evidence.join(" ")).toMatch(/de baixa/);
  });
  it("varrida abaixo do fundo + CHOCH no 15m = sinal de reversão com stop abaixo do pavio", () => {
    const sc = sweepScenario(); const s = detectSetup(sc);
    expect(s).toMatchObject({ side: "long", setup: "sweep_choch" }); if (!s) return;
    expect(s.stop).toBeLessThan(sc.c1[sc.c1.length - 1].l); expect(s.rr).toBeGreaterThanOrEqual(MIN_RR);
    expect(s.targets[s.targets.length - 1]).toBeGreaterThanOrEqual(s.entry + MIN_RR * (s.entry - s.stop) - 1e-6);
    expect(s.evidence[0]).toMatch(/varrida abaixo do fundo/);
  });
  it("varrida sem CHOCH no 15m ainda não é entrada", () => {
    expect(detectSetup(sweepScenario({ choch: false }))).toBeNull();
  });
  it("dados insuficientes não quebram (retorna null)", () => {
    const sc = longScenario(); expect(detectSetup({ ...sc, c1: sc.c1.slice(-50) })).toBeNull();
  });
});

describe("achador de calls — acompanhamento do resultado", () => {
  const base = { side: "long" as const, stop: 95, targets: [105, 110], targetsHit: 0, startAt: "2026-11-20T00:00:00Z", expiresAt: "2026-11-23T00:00:00Z" };
  const k = (min: number, h: number, l: number, c: number) => ({ t: Date.parse("2026-11-20T00:00:00Z") + min * 60_000, o: c, h, l, c, v: 1 });
  it("stop antes de qualquer alvo = stopped", () => {
    expect(trackSignal(base, [k(15, 101, 99, 100), k(30, 100, 94, 96)], Date.parse("2026-11-20T01:00:00Z"))).toMatchObject({ status: "stopped", targetsHit: 0, exitPrice: 95 });
  });
  it("alvos em sequência = target", () => {
    expect(trackSignal(base, [k(15, 106, 100, 105), k(30, 111, 104, 110)])).toMatchObject({ status: "target", targetsHit: 2, exitPrice: 110 });
  });
  it("vela que toca stop e alvo conta o stop (conservador)", () => {
    expect(trackSignal(base, [k(15, 106, 94, 100)])).toMatchObject({ status: "stopped" });
  });
  it("alvo 1 e depois stop = partial; vencimento sem nada = expired", () => {
    expect(trackSignal(base, [k(15, 106, 100, 105), k(30, 104, 94, 95)])).toMatchObject({ status: "partial", targetsHit: 1 });
    expect(trackSignal(base, [k(15, 101, 99, 100)], Date.parse("2026-11-24T00:00:00Z"))).toMatchObject({ status: "expired", targetsHit: 0 });
    expect(trackSignal(base, [k(15, 101, 99, 100)], Date.parse("2026-11-20T02:00:00Z"))).toMatchObject({ status: "active", lastPrice: 100 });
  });
  it("venda espelha a lógica", () => {
    expect(trackSignal({ ...base, side: "short", stop: 105, targets: [95, 90] }, [k(15, 100, 94, 95), k(30, 96, 89, 90)])).toMatchObject({ status: "target", targetsHit: 2 });
  });
});
