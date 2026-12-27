import { describe, expect, it } from "vitest";
import { greet, miniCandles, positionLine } from "@/lib/home/day";
import { hourNow, sameDay } from "@/lib/format";
import { lookOf, parseThemePref, resolveLook, THEME_SCRIPT } from "@/lib/theme";

const look = (c: Record<string, string>) => resolveLook((k) => c[k]);
describe("Início do visual Dia", () => {
  it("quem nunca escolheu entra no Dia verde; quem escolheu outro continua nele", () => {
    expect(look({})).toEqual({ ui: "dia", accent: "neon" });
    expect(look({ iv_ui: "neon" })).toEqual({ ui: "neon", accent: "neon" });
    expect(look({ iv_ui: "classic" })).toEqual({ ui: undefined, accent: undefined });
    expect(look({ iv_ui: "dia", iv_tint: "mono" })).toEqual({ ui: "dia", accent: "mono" });
    expect(look({ iv_ui: "x\"><", iv_tint: "nada" })).toEqual({ ui: "dia", accent: "neon" });
    expect([lookOf("dia", "mono"), lookOf("dia", "neon"), lookOf("neon", "mono")]).toEqual(["diapb", "dia", "neon"]);
  });
  it("sem escolha, a cor segue o aparelho; claro ou escuro escolhido continua", () => {
    expect([undefined, "x", "system", "light", "dark"].map(parseThemePref)).toEqual(["system", "system", "system", "light", "dark"]);
    const roda = (cookie: string, claro: boolean) => { const d = { dataset: {} as Record<string, string> }; new Function("document", "matchMedia", "window", THEME_SCRIPT)({ documentElement: d, cookie }, () => ({ matches: claro, addEventListener: () => {} }), {}); return d.dataset; };
    expect(roda("", true)).toMatchObject({ theme: "light", themePref: "system", ui: "dia", accent: "neon" }); expect(roda("", false).theme).toBe("dark");
    expect(roda("iv_theme=dark", true).theme).toBe("dark"); expect(roda("iv_theme=light; iv_ui=neon", false)).toMatchObject({ theme: "light", ui: "neon" });
  });
  it("conta a posição sem esconder perda nem falta de stop", () => {
    const p = { symbol: "TAOUSDT", side: "long" as const, entry: 185.8, pnl: 6.531, sl: 174.65 };
    expect(positionLine(p)).toEqual({ title: "Seu TAO Long está ganhando", text: "Entrou a 185,8 e agora ganha US$ 6,53. O stop está em 174,65." });
    expect(positionLine({ ...p, side: "short", pnl: -2, sl: null })).toEqual({ title: "Seu TAO Short está perdendo", text: "Entrou a 185,8 e agora perde US$ 2,00. Está sem stop." });
    expect(positionLine({ ...p, pnl: 0.001 }).title).toContain("no zero a zero");
    expect(positionLine({ ...p, pnl: null }).title).toContain("está aberto");
  });
  it("saudação e dia usam a hora de Brasília", () => {
    expect([greet(5), greet(12), greet(18), greet(2)]).toEqual(["Bom dia", "Boa tarde", "Boa noite", "Boa noite"]);
    expect(hourNow(new Date("2026-12-27T02:30:00Z"))).toBe(23);
    expect(sameDay("2026-12-27T02:30:00Z", new Date("2026-12-26T15:00:00Z"))).toBe(true);
    expect(sameDay("2026-12-27T03:30:00Z", new Date("2026-12-26T15:00:00Z"))).toBe(false);
  });
  it("velas pequenas ficam dentro da caixa", () => {
    const v = miniCandles([{ o: 1, h: 3, l: 0, c: 2 }, { o: 2, h: 2, l: 2, c: 2 }], 100, 50);
    expect(v).toHaveLength(2); expect(v.every((k) => k.t >= 0 && k.b <= 50 && k.h >= 1.5)).toBe(true); expect(miniCandles([], 100, 50)).toEqual([]);
  });
});
