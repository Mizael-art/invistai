import { describe, expect, it } from "vitest";
import { pace, partial } from "@/features/chart/pen";
const A = { timestamp: 1000, value: 10 }, B = { timestamp: 2000, value: 20 }, C = { timestamp: 3000, value: 0 };
describe("mouse da IA", () => {
  it("vai do primeiro ao último ponto e termina exatamente no desenho pedido", () => {
    expect(partial("segment", [A, B], 0).at).toEqual(A); expect(partial("segment", [A, B], 0.5).at).toEqual({ timestamp: 1500, value: 15 });
    expect(partial("segment", [A, B], 1).pts).toEqual([A, B]); expect(partial("horizontalStraightLine", [{ value: 5 }], 0.3).pts).toEqual([{ value: 5 }]);
  });
  it("segue ponto a ponto nos desenhos longos e guarda os já marcados", () => { const r = partial("xabcd", [A, B, C], 0.75); expect(r.pts[0]).toEqual(A); expect(r.pts[1]).toEqual(B); expect(r.at).toEqual({ timestamp: 2500, value: 10 }); });
  it("começa na borda visível quando a marca nasce fora da tela", () => { expect(partial("rectangle", [A, B], 0, 1600).at.timestamp).toBe(1600); expect(partial("rectangle", [A, B], 1, 1600).pts).toEqual([A, B]); });
  it("abre alvo e stop juntos na caixa de operação", () => { const r = partial("longPos", [A, { timestamp: 2000, value: 30 }, { timestamp: 2000, value: 0 }], 0.5).pts; expect(r[1].value).toBe(20); expect(r[2].value).toBe(5); });
  it("muitas marcas não passam de uns 15 segundos", () => { for (const n of [1, 5, 14, 40]) expect(pace(n) * n).toBeLessThan(15_000); });
});
describe("moeda no pedido", () => {
  it("não confunde palavra comum com nome de moeda", async () => {
    const { localChart } = await import("@/lib/lab/command"), known = (s: string) => ["BTCUSDT", "ETHUSDT", "UMAUSDT", "SOLUSDT", "MEUSDT"].includes(s), sym = (q: string) => localChart(q, known)?.find((x) => x.a === "symbol");
    for (const q of ["Analise meu gráfico e desenhe uma ideia de trade", "mostre uma linha de tendência", "me mostre os FVGs", "Analise este gráfico"]) expect(sym(q), q).toBeUndefined();
    for (const [q, v] of [["abra o btc", "BTCUSDT"], ["troca pra eth", "ETHUSDT"], ["Analise SOL no 4h", "SOLUSDT"], ["abre UMA", "UMAUSDT"], ["abra uma", "UMAUSDT"], ["vai para ETHUSDT", "ETHUSDT"], ["muda para o grafico do sol", "SOLUSDT"]] as const) expect(sym(q), q).toEqual({ a: "symbol", v });
  });
});
describe("identificação do programa de PC", () => {
  it("reconhece também a identificação de fábrica das versões já instaladas", async () => {
    const { inPcApp, pcVersion } = await import("@/lib/desktop"), w = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)", f = `${w} TRADEON/1.1.0 Chrome/156.0.8078.159 Electron/45.8.2 Safari/537.36`;
    expect(inPcApp(f)).toBe(true); expect(pcVersion(f)).toBe("1.1.0"); expect(pcVersion(`${w} Chrome/156 Safari/537.36 TradeonPC/1.1.1`)).toBe("1.1.1"); expect(inPcApp(`${w} Chrome/156.0.0.0 Safari/537.36`)).toBe(false); expect(inPcApp(`${w} Outro/1.0.0 Chrome/156 Electron/45.8.2`)).toBe(false);
  });
});
