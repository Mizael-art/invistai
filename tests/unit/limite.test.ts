/** Limite de tentativas no banco (vale entre servidores) e lista de conteúdo permitido no navegador. */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
const rpc = vi.fn(); vi.mock("@/lib/supabase/server", () => ({ getSupabase: async () => ({ rpc }) }));
import { allow } from "@/lib/rateLimitShared";
const S = "s".repeat(40), K = "a".repeat(64); let db: PGlite;
const anon = async (sql: string, p: unknown[] = []) => { await db.exec("set role anon"); try { return (await db.query<{ r: boolean }>(sql, p)).rows[0]?.r; } finally { await db.exec("reset role"); } };
const hit = (k = K, max = 3, secs = 60, s = S) => anon("select public.rate_hit($1,$2,$3,$4) r", [s, k, max, secs]);
beforeAll(async () => {
  db = new PGlite(); await db.exec(readFileSync("tests/db/supabase-shim.sql", "utf8")); const M = "supabase/migrations"; for (const f of readdirSync(M).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(path.join(M, f), "utf8"));
  await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
}, 90_000);
describe("no banco", () => {
  it("barra depois do máximo, separa as chaves e volta quando a janela acaba", async () => {
    expect([await hit(), await hit(), await hit(), await hit()]).toEqual([true, true, true, false]); expect(await hit("b".repeat(64))).toBe(true);
    await db.exec("update public.rate_hits set reset_at = now() - interval '1 second'"); expect(await hit()).toBe(true);
  });
  it("sem o segredo não conta, ninguém lê a tabela e só aceita chave embaralhada", async () => {
    await expect(hit(K, 3, 60, "x".repeat(40))).rejects.toThrow(/billing_forbidden/); await expect(anon("select true r from public.rate_hits")).rejects.toThrow(/permission denied/); await expect(hit("cliente@teste.com")).rejects.toThrow(/check/);
  });
});
describe("no servidor", () => {
  beforeEach(() => { rpc.mockReset(); process.env.BILLING_DB_SECRET = S; });
  it("respeita o banco, não manda e-mail nem IP e não derruba o login se o banco falhar", async () => {
    rpc.mockResolvedValueOnce({ data: false, error: null }); expect(await allow(["t1:1.2.3.4:cliente@teste.com", 5, 60_000])).toBe(false);
    const a = rpc.mock.calls[0][1]; expect(a.p_key).toMatch(/^[0-9a-f]{64}$/); expect(JSON.stringify(a)).not.toMatch(/cliente|1\.2\.3\.4/); expect(a).toMatchObject({ p_max: 5, p_secs: 60 });
    rpc.mockResolvedValueOnce({ data: null, error: { message: "fora do ar" } }); expect(await allow(["t2", 5, 60_000])).toBe(true); rpc.mockRejectedValueOnce(new Error("rede")); expect(await allow(["t3", 5, 60_000])).toBe(true);
    rpc.mockReturnValueOnce(new Promise(() => {})); expect(await allow(["t4", 5, 60_000]), "banco lento").toBe(true);
  });
  it("a memória barra antes de ir ao banco", async () => { rpc.mockResolvedValue({ data: true, error: null }); expect(await allow(["t5", 1, 60_000])).toBe(true); expect(await allow(["t5", 1, 60_000])).toBe(false); expect(rpc).toHaveBeenCalledTimes(1); });
});
it("a página só conversa com endereços conhecidos", async () => {
  // @ts-expect-error arquivo de configuração sem tipos
  const c = (await import("../../next.config.mjs")).default as unknown as { headers: () => Promise<{ headers: { key: string; value: string }[] }[]> }; const v = (await c.headers())[0].headers.find((h) => h.key === "Content-Security-Policy")!.value;
  expect(v).toContain("connect-src 'self' wss://stream.bybit.com;"); expect(v).toContain("frame-ancestors 'none'"); expect(v).not.toContain("unsafe-eval"); expect(v).not.toMatch(/(script|connect|default|frame)-src[^;]* (https:|\*)( |;)/);
});
