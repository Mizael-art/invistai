import { describe, it, expect } from "vitest";
import { can, minPlanFor } from "@/lib/plans";
import { licensePayload, fileName, CHECK_EVERY_S, OFFLINE_GRACE_S } from "@/services/tradehunter";

/** Cliente falso: só o que licensePayload usa (rpc my_plan + consulta da última versão). */
function fakeSb(plan: unknown, release: unknown = null) {
  const q = { select: () => q, eq: () => q, order: () => q, limit: () => q, maybeSingle: async () => ({ data: release }) };
  return { rpc: async () => ({ data: plan }), from: () => q } as never;
}
const session = { access_token: "a".repeat(20), refresh_token: "r".repeat(20), expires_at: 123, user: { email: "x@t.com", user_metadata: { name: "Ana" } } } as never;

describe("TradeHunter — liberação por plano", () => {
  it("só PRO e MAX liberam; o mínimo exigido é PRO", () => {
    expect([can("free", "tradehunter"), can("pro", "tradehunter"), can("max", "tradehunter")]).toEqual([false, true, true]);
    expect(minPlanFor("tradehunter")).toBe("pro");
  });
  it("payload do app de desktop: plano do banco decide, tokens e links corretos", async () => {
    const vip = await licensePayload(fakeSb("max", { version: "1.2.0", notes: "x", size_bytes: 9, sha256: null }), session, "https://site");
    expect(vip).toMatchObject({ ok: true, plan: "max", allowed: true, required: "pro", email: "x@t.com", name: "Ana", refresh_token: "r".repeat(20),
      check_every_s: CHECK_EVERY_S, offline_grace_s: OFFLINE_GRACE_S, latest: { version: "1.2.0" }, links: { plans: "https://site/assinatura" } });
    const free = await licensePayload(fakeSb("free"), session, "https://site");
    expect(free.allowed).toBe(false); expect(free.latest).toBeNull();
    const weird = await licensePayload(fakeSb("hacker"), session, "https://site");    // valor inesperado do banco → FREE
    expect(weird).toMatchObject({ plan: "free", allowed: false });
  });
  it("nome do arquivo baixado", () => { expect(fileName({ version: "1.0.0" })).toBe("TradeHunter-1.0.0-windows.zip"); });
});
