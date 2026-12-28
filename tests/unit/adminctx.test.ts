import { describe, expect, it, vi } from "vitest";
const S = vi.hoisted(() => ({ user: null as unknown, rpc: vi.fn() }));
vi.mock("@/lib/originCheck", () => ({ sameOrigin: (r: Request) => r.headers.get("x-ok") === "1" }));
vi.mock("@/services/session", () => ({ getSessionUser: async () => S.user }));
vi.mock("@/lib/supabase/server", () => ({ getSupabase: async () => ({ rpc: S.rpc }) }));
import { POST } from "@/app/api/admin/aviso/route";
const go = async (ok = "1") => (await POST(new Request("https://x/api", { method: "POST", headers: { "x-ok": ok }, body: JSON.stringify({ to: "all", title: "Olá", message: "Texto" }) })))!.status;
describe("painel do administrador, sem código por aparelho (decisão do dono, 27/12/2026)", () => {
  it("continua exigindo mesma origem, login e que o banco confirme o administrador", async () => {
    expect(await go("0")).toBe(403); expect(await go()).toBe(401); expect(S.rpc).not.toHaveBeenCalled();
    S.user = { id: "u" }; S.rpc.mockResolvedValue({ data: null, error: { message: "admin_required", code: "42501" } }); expect(await go()).toBe(403); S.rpc.mockResolvedValue({ data: 3, error: null }); expect(await go()).toBe(200);
  });
});
