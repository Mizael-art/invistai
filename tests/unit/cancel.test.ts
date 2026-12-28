import { beforeEach, describe, expect, it, vi } from "vitest";
const S = vi.hoisted(() => ({ ent: null as unknown, id: "sub_1" as string | null, rpc: vi.fn(), stripe: vi.fn() }));
vi.mock("@/lib/originCheck", () => ({ sameOrigin: (r: Request) => r.headers.get("x-ok") === "1" }));
vi.mock("@/services/subscription", () => ({ getEntitlements: async () => S.ent }));
vi.mock("@/lib/supabase/server", () => ({ getSupabase: async () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { provider_subscription_id: S.id } }) }) }) }), rpc: S.rpc }) }));
vi.mock("@/lib/billing/stripe", async (o) => ({ ...(await o<object>()), stripeEnv: () => ({ prices: { pro: "p" }, pricesYear: {} }), stripe: S.stripe }));
import { POST } from "@/app/api/billing/cancel/route";
import { inRefund } from "@/lib/cancel";
let n = 0; const go = async (b: object, ok = "1") => { const r = await POST(new Request("https://x/api", { method: "POST", headers: { "x-ok": ok }, body: JSON.stringify(b) })); return [r.status, await r.json()] as [number, Record<string, unknown>]; };
const vazio = { do: "cancel", reason: null, score: null, detail: "", message: "" };
beforeEach(() => { S.id = "sub_1"; S.ent = { user: { id: `u${++n}` }, sub: { status: "active" } }; S.rpc.mockReset().mockResolvedValue({ error: null }); S.stripe.mockReset().mockResolvedValue({ id: "sub_1", customer: "c", status: "active", items: { data: [{ price: { id: "p" }, current_period_end: 1800000000 }] } }); });
describe("cancelar assinatura", () => {
  it("pular tudo cancela no fim do período e não grava resposta", async () => {
    expect(await go(vazio)).toEqual([200, { ok: true, until: new Date(18e11).toISOString() }]); expect(S.stripe.mock.calls[0].slice(1)).toEqual(["POST", "/v1/subscriptions/sub_1", { cancel_at_period_end: true }]); expect(S.rpc).not.toHaveBeenCalled();
  });
  it("com resposta grava; falha ao gravar não desfaz o cancelamento", async () => {
    S.rpc.mockResolvedValue({ error: { code: "x" } }); expect((await go({ ...vazio, reason: "preco", score: 0 }))[0]).toBe(200); expect(S.rpc).toHaveBeenCalledWith("cancel_feedback_send", { p_reason: "preco", p_score: 0, p_detail: "", p_message: "" });
  });
  it("mudar de ideia desfaz", async () => { expect((await go({ do: "resume" }))[0]).toBe(200); expect(S.stripe.mock.calls[0][3]).toEqual({ cancel_at_period_end: false }); expect(S.rpc).not.toHaveBeenCalled(); });
  it("recusa outra origem, sem login, sem assinatura e assinatura escolhida pelo navegador", async () => {
    expect((await go(vazio, "0"))[0]).toBe(403); expect((await go({ ...vazio, id: "sub_alheia" }))[0]).toBe(400); S.id = null; expect((await go(vazio))[0]).toBe(409); S.ent = null; expect((await go(vazio))[0]).toBe(401); expect(S.stripe).not.toHaveBeenCalled();
  });
  it("Stripe fora: avisa e não grava", async () => { S.stripe.mockRejectedValue(new Error("rede")); expect((await go({ ...vazio, score: 3 }))[0]).toBe(502); expect(S.rpc).not.toHaveBeenCalled(); });
  it("7 dias para o dinheiro de volta", () => { const t = Date.parse("2026-12-27T12:00:00Z"); expect(inRefund("2026-12-21T12:00:00Z", t)).toBe(true); expect(inRefund("2026-12-20T11:00:00Z", t)).toBe(false); expect(inRefund(null, t)).toBe(false); });
});
