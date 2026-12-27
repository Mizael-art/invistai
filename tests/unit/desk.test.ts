import { describe, it, expect, vi, beforeEach } from "vitest";

/** API de leitura do TRADEON Radar (/api/desk/*): mesma sessão e mesmas regras de plano do site. */
const ent = { current: null as null | { user: { id: string; email: string; name: string | null }; plan: string } };
vi.mock("@/services/subscription", () => ({ getEntitlements: async () => ent.current, aiCredits: async () => ({ plan: "max", dayUsed: 5, dayMax: 500, dayLeft: 495, weekUsed: 5, weekMax: 2500, weekLeft: 2495, left: 495 }) }));
vi.mock("@/services/calls", () => ({ isAdmin: async () => false, listCalls: async () => [{ id: "c1" }], getCall: async () => null }));
vi.mock("@/services/notifications", () => ({ listNotifications: async () => ({ ok: true, rows: [], total: 0 }), unreadCount: async () => 3 }));
vi.mock("@/services/favorites", () => ({ listFavorites: async () => ({ ok: true, rows: [] }) }));
vi.mock("@/services/ai", () => ({ listConversations: async () => [] }));
vi.mock("@/services/news/feed", () => ({ getFeed: async () => ({ ok: true, data: { items: [], hasNext: false, failed: [] } }), ALL_CATEGORIES: ["crypto"] }));
vi.mock("@/lib/supabase/server", () => ({ getSupabase: async () => null }));

const { GET } = await import("@/app/api/desk/[...path]/route");
const call = (path: string[], qs = "") => GET(new Request("http://x/api/desk/" + path.join("/") + qs), { params: Promise.resolve({ path }) });
let n = 0;
const user = (plan: string) => { ent.current = { user: { id: `u${++n}`, email: "a@b.com", name: null }, plan }; };

describe("desk API", () => {
  beforeEach(() => { ent.current = null; });
  it("exige sessão", async () => { expect((await call(["me"])).status).toBe(401); });
  it("me devolve plano, não lidas e recursos", async () => {
    user("max"); const r = await call(["me"]); const j = await r.json();
    expect(r.status).toBe(200); expect(j.unread).toBe(3); expect(j.features).toMatchObject({ calls: true, radar: true });
  });
  it.each(["free", "pro"])("%s não usa o app do PC (403 plan_required)", async (plan) => {
    user(plan);
    for (const p of [["calls"], ["finder"]]) { const r = await call(p); expect(r.status).toBe(403); expect((await r.json()).error).toBe("plan_required"); }
  });
  it("MAX lista calls; call inexistente → 404", async () => {
    user("max"); expect((await (await call(["calls"])).json()).calls).toHaveLength(1);
    expect((await call(["calls", "00000000-0000-0000-0000-000000000000"])).status).toBe(404);
  });
  it("notícias, favoritos e conversas para qualquer plano; rota desconhecida → 404", async () => {
    user("free");
    expect((await call(["news"], "?cat=all&lang=en")).status).toBe(200);
    expect((await call(["favorites"])).status).toBe(200);
    expect((await call(["conversations"])).status).toBe(200);
    expect((await call(["nada"])).status).toBe(404);
  });
  it("finder sem banco → 503", async () => { user("max"); expect((await call(["finder"])).status).toBe(503); });
});
