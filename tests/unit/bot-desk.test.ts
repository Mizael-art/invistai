import { beforeEach, describe, expect, it, vi } from "vitest";
import { botHealth, monthPct, type BotAcc } from "@/features/bot/botView";
import type { Desk } from "@/features/claude/desk";
const rpc = vi.fn(), note = vi.fn(async () => undefined);
vi.mock("@/lib/supabase/server", () => ({ getSupabase: async () => ({ rpc }) })); vi.mock("@/services/notify", () => ({ safeNotify: note }));
const now = Date.UTC(2026, 11, 28), desk = (x: Partial<Desk> = {}): Desk => ({ atualizado: new Date(now - 6e4).toISOString(), parada: null, ligada: false, saude: { ok: true, falhas: [] }, contas: {}, claude: null, sessoes: {}, curva: [], ...x });
describe("bot único", () => {
  beforeEach(() => { rpc.mockReset(); note.mockClear(); process.env.BILLING_DB_SECRET = "x".repeat(40); });
  it("situação não depende da Claude; problema do bot aparece", () => { expect(botHealth(desk(), now).ok).toBe(true); expect(botHealth(desk({ saude: { ok: false, falhas: ["bot: 9 de 100 moedas sem dados"] } }), now).ok).toBe(false); expect(botHealth(desk({ atualizado: new Date(now - 30 * 6e4).toISOString() }), now).text).toMatch(/30 min/); });
  it("mês compara com o começo do mês", () => { expect(monthPct({ caixa: 1000, abertas: [], fechadas: [], mes: { id: "2026-12", inicio: 1000, parado: false } } as BotAcc, 1020)).toBeCloseTo(2, 8); expect(monthPct({ caixa: 1000, abertas: [], fechadas: [] }, 1020)).toBe(0); });
  it("aviso vai só para quem o banco disser, e falha do banco não vira aviso", async () => { const { runOwnerAlerts } = await import("@/services/ownerAlerts"); rpc.mockResolvedValueOnce({ data: [{ user_id: "u1", title: "Bot abriu compra em SOL", message: "Simulado." }], error: null }); expect(await runOwnerAlerts()).toBe(1); expect(note).toHaveBeenCalledTimes(1); expect(note).toHaveBeenCalledWith("u1", expect.objectContaining({ target: "/bot", title: "Bot abriu compra em SOL" })); rpc.mockResolvedValueOnce({ data: null, error: { message: "x" } }); expect(await runOwnerAlerts()).toBe(-1); rpc.mockResolvedValueOnce({ data: [], error: null }); expect(await runOwnerAlerts()).toBe(0); expect(note).toHaveBeenCalledTimes(1); });
});
