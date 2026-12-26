import { describe, expect, it } from "vitest";
import { callsToday, equity, health, openPnl, scalpStats, stats, whenText, type Desk, type Pos, type Watch } from "@/features/claude/desk";
const p: Pos = { moeda: "BTCUSDT", lado: -1, entrada: 100, agora: 90, stop: 105, stop0: 105, alvo: null, qtd: 2, risco: 10, setup: "x", em: 0 }, now = Date.UTC(2026, 11, 26, 15);
const desk = (x: Partial<Desk> = {}): Desk => ({ atualizado: new Date(now - 6e4).toISOString(), parada: null, ligada: true, saude: null, contas: {}, claude: { vigias: [], chamadas: [] }, sessoes: {}, curva: [], ...x });
describe("aba Claude", () => {
  it("resultado aberto desconta taxas e respeita a venda", () => { expect(openPnl(p)).toBeCloseTo(20 - 0.00055 * 2 * 190, 8); expect(openPnl({ ...p, lado: 1 })).toBeLessThan(-20); });
  it("saldo e acerto; sem histórico não inventa porcentagem", () => { const a = { caixa: 510, abertas: [], fechadas: [{ ...p, pnl: 12, r: 1, saida: 1, saiuEm: 1, motivo: "alvo" }, { ...p, pnl: -2, r: -1, saida: 1, saiuEm: 2, motivo: "stop" }] }; expect(equity(a)).toBe(510); expect(stats(a)).toMatchObject({ start: 500, n: 2, w: 1, rate: 50 }); expect(stats({ caixa: 500, abertas: [], fechadas: [] }).rate).toBeNull(); });
  it("problemas aparecem: parado, desligada e chamada que falhou", () => {
    expect(health(desk(), now).ok).toBe(true); expect(health(desk({ atualizado: new Date(now - 20 * 6e4).toISOString() }), now).text).toMatch(/20 min/); expect(health(desk({ ligada: false }), now).text).toMatch(/não foi ligada/);
    expect(health(desk({ claude: { vigias: [], chamadas: [{ id: "c", em: now, tipo: "fixa", situacao: "falhou", erro: "429" }] } }), now)).toMatchObject({ ok: false }); });
  it("chamadas de hoje seguem o dia da Bahia", () => { const c = (em: number) => ({ id: "c", em, tipo: "fixa", situacao: "respondida" }); expect(callsToday(desk({ claude: { vigias: [], chamadas: [c(Date.UTC(2026, 11, 26, 2)), c(Date.UTC(2026, 11, 26, 4))] } }), now)).toBe(1); });
  it("vigia em texto simples", () => { const w = { quando: { tipo: "fecha_abaixo", valor: 5, tf: 240 } } as Watch; expect(whenText(w, String)).toBe("vela de 4h fechar abaixo de 5"); });
  it("robô de scalp: cada custo tem sua conta", () => { const a = { inicio: 100, caixa: 101, topo: 101, parado: false }, s = { desde: 0, contas: { cfd: a, bybit: { ...a, caixa: 98 } }, aberta: null, fechadas: [{ lado: 1 as const, entrada: 1, saida: 1, em: 1, saiuEm: 2, motivo: "tempo", bruto: 0, pnl: { cfd: 1, bybit: -2 } }] }; expect(scalpStats(s, "cfd")).toMatchObject({ pct: expect.closeTo(1, 8), n: 1, w: 1 }); expect(scalpStats(s, "bybit")).toMatchObject({ pct: expect.closeTo(-2, 8), w: 0 }); });
});
