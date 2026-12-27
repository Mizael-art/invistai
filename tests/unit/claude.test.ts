/** Claude Credits (Postgres real) e a conversa com a API da Anthropic (servidor de teste em 127.0.0.1; nada sai para a internet). */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { claudeCap, claudeLabel, claudeModel, claudeReady, ClaudeError, claudeUsd, runClaude } from "@/lib/ai/claude";
import { ladder } from "@/lib/tradebots/ladder";
import { dcaPlan } from "@/lib/tradebots/engine";

let db: PGlite; const S = "segredo-de-teste-segredo-de-teste-1234", U = "00000000-0000-4000-8000-0000000000bb", V = "00000000-0000-4000-8000-0000000000cc", ADM = "00000000-0000-4000-8000-0000000000aa";
type Cr = { left: number; day_left: number; month_left: number; day_limit: number }; type Sp = { ok: boolean; reason?: string; id?: string; credits: Cr };
const como = async <T,>(u: string | null, sql: string, p: unknown[] = []) => { await db.exec(`set role ${u ? "authenticated" : "anon"}`); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [u ?? ""]); try { return (await db.query<{ r: T }>(sql, p)).rows[0]?.r; } finally { await db.exec("reset role"); } };
const gasta = (u: string, k = "chat", cap = 1000, s = S) => como<Sp>(u, "select public.claude_spend($1,$2,$3) as r", [s, k, cap]), saldo = (u: string) => como<Cr>(u, "select public.claude_credits() as r"), fecha = (u: string, id: string, ok: boolean, usd = 0.1) => como<Cr>(u, "select public.claude_settle($1,$2,$3,'claude-opus-5-6',10,10,$4) as r", [S, id, ok, usd]);
let srv: Server; const pedidos: { headers: Record<string, unknown>; body: Record<string, unknown> }[] = []; let fila: { status?: number; body: unknown }[] = [];
const resp = (content: unknown[], stop = "end_turn", x: object = {}) => ({ body: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", content, stop_reason: stop, stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 500 }, ...x } });
beforeAll(async () => {
  db = new PGlite(); await db.exec(readFileSync(path.join(process.cwd(), "tests/db/supabase-shim.sql"), "utf8")); const M = path.join(process.cwd(), "supabase/migrations"); for (const f of readdirSync(M).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(path.join(M, f), "utf8"));
  await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
  await db.query("insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values ($1,'a@t.com','h','{}'), ($2,'u@t.com','h','{}'), ($3,'v@t.com','h','{}')", [ADM, U, V]); await db.query("insert into public.app_admins (user_id) values ($1)", [ADM]);
  srv = createServer((q, r) => { let b = ""; q.on("data", (x) => (b += x)); q.on("end", () => { pedidos.push({ headers: q.headers, body: JSON.parse(b) }); const f: { status?: number; body: unknown } = fila.shift() ?? resp([{ type: "text", text: "fim" }]); r.writeHead(f.status ?? 200, { "content-type": "application/json" }); r.end(JSON.stringify(f.body)); }); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r)); process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`; process.env.ANTHROPIC_API_KEY = "chave-de-teste";
}, 90_000);
afterAll(() => { srv?.close(); });

describe("Claude Credits", () => {
  it("5 por mensagem e 15 por análise no mesmo saldo; 50 por dia; quem falha recebe de volta", async () => {
    expect(await saldo(U)).toMatchObject({ day_limit: 50, month_limit: 500, left: 50, chat: 5, analysis: 15 }); const a = await gasta(U, "analysis"); expect(a).toMatchObject({ ok: true, credits: { left: 35 } }); await fecha(U, a!.id!, true);
    const m = await gasta(U); expect(m!.credits.left).toBe(30); expect((await fecha(U, m!.id!, false))!.left).toBe(35); expect((await fecha(U, m!.id!, true))!.left, "devolvido não volta a ser cobrado").toBe(35);
    for (let i = 0; i < 7; i++) expect((await gasta(U))!.ok).toBe(true); expect(await gasta(U)).toMatchObject({ ok: false, reason: "day", credits: { left: 0 } }); expect((await saldo(V))!.left).toBe(50);
  });
  it("dois pedidos ao mesmo tempo não passam do saldo; o mês tem 500", async () => {
    await db.query("insert into public.claude_spends (user_id, kind, credits, day, status) select $1, 'chat', 490, date_trunc('month', public._br_today())::date, 'ok'", [V]); const hoje1 = (await db.query<{ x: boolean }>("select extract(day from public._br_today()) = 1 as x")).rows[0].x; if (hoje1) await db.query("delete from public.claude_spends where user_id = $1", [V]);
    if (!hoje1) { const r = await Promise.all([gasta(V), gasta(V), gasta(V)]); expect(r.filter((x) => x!.ok)).toHaveLength(2); expect(r.at(-1)).toMatchObject({ ok: false, reason: "month" }); }
  });
  it("administrador tem 100 mil; o teto em dólar vale para todos", async () => { expect((await saldo(ADM))!.left).toBe(100000); const g = await gasta(ADM); await fecha(ADM, g!.id!, true, 30); expect(await gasta(ADM, "chat", 20)).toMatchObject({ ok: false, reason: "cap" }); expect((await gasta(ADM, "chat", 1000))!.ok).toBe(true); });
  it("reserva vale uma chamada, só do dono; ninguém gasta sem o segredo nem lê a tabela", async () => {
    const g = await gasta(ADM); const c = (u: string) => como<boolean>(u, "select public.claude_claim($1,$2) as r", [S, g!.id]); expect(await c(U)).toBe(false); expect(await c(ADM)).toBe(true); expect(await c(ADM)).toBe(false);
    await expect(gasta(U, "chat", 1000, "errado")).rejects.toThrow(); await expect(como(null, "select public.claude_credits() as r")).rejects.toThrow(); await expect(como(U, "select id as r from public.claude_spends")).rejects.toThrow(); await expect(como(U, "select public.claude_month() as r")).rejects.toThrow(); await expect(como(U, "select public._claude_balance($1) as r", [ADM])).rejects.toThrow(); expect(await como<{ usd: number }>(ADM, "select public.claude_month() as r")).toMatchObject({ usuarios: 3 });
  });
});
describe("conversa com o Claude", () => {
  const o = { system: "sistema", turns: [{ role: "user" as const, content: "oi" }], timeoutMs: 20_000 };
  it("pedido no formato atual, texto e custo certos", async () => { pedidos.length = 0; fila = [resp([{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text: "Olá" }])]; const r = await runClaude(o); expect(r).toMatchObject({ text: "Olá", inputTokens: 1000, outputTokens: 500 }); expect(r.usd).toBeCloseTo(0.014, 6); const b = pedidos[0].body; expect(b).toMatchObject({ model: "claude-opus-5-6", output_config: { effort: "low" }, fallbacks: "default" }); for (const k of ["temperature", "top_p", "thinking", "tools"]) expect(b).not.toHaveProperty(k); expect(pedidos[0].headers.authorization).toBe("Bearer chave-de-teste"); expect(String(pedidos[0].headers["anthropic-beta"])).toContain("server-side-fallback"); });
  it("ferramenta: devolve o resultado, soma o custo das duas voltas e repassa o pensamento sem mudar", async () => { pedidos.length = 0; const pens = { type: "thinking", thinking: "", signature: "abc" }; fila = [resp([pens, { type: "tool_use", id: "t1", name: "ferramenta_que_nao_existe", input: {} }], "tool_use"), resp([{ type: "text", text: "Pronto" }])]; const r = await runClaude({ ...o, ctx: { userId: U, lang: "pt" } as never }); expect(r.text).toBe("Pronto"); expect(r.usd).toBeCloseTo(0.028, 6); const m = pedidos[1].body.messages as { role: string; content: { type: string; tool_use_id?: string }[] }[]; expect(m[1].content[0]).toEqual(pens); expect(m[2].content[0]).toMatchObject({ type: "tool_result", tool_use_id: "t1" }); });
  it("recusa, resposta vazia e chave errada viram erro com o custo que houve", async () => { fila = [resp([], "refusal")]; await expect(runClaude(o)).rejects.toMatchObject({ code: "refusal", usd: expect.closeTo(0.014, 6) }); fila = [resp([])]; await expect(runClaude(o)).rejects.toMatchObject({ code: "empty" }); fila = [{ status: 401, body: { type: "error", error: { type: "authentication_error", message: "x" } } }]; const e = await runClaude(o).catch((x) => x); expect(e).toBeInstanceOf(ClaudeError); expect(e).toMatchObject({ code: "auth", usd: 0 }); });
  it("modelo, teto e chave vêm da configuração, com padrão seguro", () => { const e = (x: object) => x as NodeJS.ProcessEnv; expect(claudeModel(e({}))).toBe("claude-opus-5-6"); expect(claudeModel(e({ CLAUDE_MODEL: "claude-sonnet-5-6" }))).toBe("claude-sonnet-5-6"); expect(claudeModel(e({ CLAUDE_MODEL: "qualquer" }))).toBe("claude-opus-5-6"); expect(claudeLabel(e({ CLAUDE_MODEL: "claude-haiku-5-5" }))).toBe("Claude Haiku 5.5"); expect(claudeCap(e({}))).toBe(20); expect(claudeCap(e({ CLAUDE_MONTHLY_USD: "0" }))).toBe(0); expect(claudeCap(e({ CLAUDE_MONTHLY_USD: "abc" }))).toBe(20); expect(claudeReady(e({}))).toBe(false); expect(claudeUsd("modelo-novo", { input_tokens: 1e6, output_tokens: 0 })).toBe(5); });
});
describe("escada do robô de preço médio", () => {
  const p = { side: "long" as const, baseUsd: 100, safetyCount: 4, stepPct: 1.5, stepScale: 1.15, volScale: 1.5, tpPct: 1, slPct: 12 };
  it("bate com o plano do motor e o alvo sai do preço médio", () => { const l = ladder(p, 50000, 5)!, m = dcaPlan({ ...p, cycles: 0 }, 50000); expect(l.steps).toHaveLength(5); m.so.forEach((s, i) => { expect(l.steps[i + 1].price).toBeCloseTo(s.price, 6); expect(l.steps[i + 1].usd).toBeCloseTo(s.usd, 6); }); expect(l.stop).toBeCloseTo(m.stop, 6); expect(l.totalUsd).toBeCloseTo(m.totalUsd, 6); expect(l.margin).toBeCloseTo(m.totalUsd / 5, 6); for (const s of l.steps) { expect(s.target).toBeCloseTo(s.avg * 1.01, 6); expect(s.profit).toBeGreaterThan(0); } });
  it("perda no stop: conta à mão, sinal certo no short e ciclos para recuperar", () => { const l = ladder({ ...p, safetyCount: 0 }, 100, 5)!; expect(l.loss).toBeCloseTo(-(12 + 100 * 0.00055 + 88 * 0.00055), 6); expect(l.cyclesToRecover).toBe(Math.ceil(-l.loss / l.steps[0].profit)); const s = ladder({ ...p, side: "short", safetyCount: 0 }, 100, 5)!; expect(s.stop).toBeCloseTo(112, 6); expect(s.loss).toBeLessThan(-12); expect(s.steps[0].target).toBeLessThan(100); });
  it("martingale perde mais que preço médio; stop antes do último reforço avisa; valor ruim não quebra", () => { expect(ladder(p, 100, 5)!.loss).toBeLessThan(ladder({ ...p, volScale: 1 }, 100, 5)!.loss); expect(ladder({ ...p, slPct: 3 }, 100, 5)!.stopEarly).toBe(true); expect(ladder(p, 100, 5)!.stopEarly).toBe(false); expect(ladder({ ...p, stepPct: NaN }, 100, 5)).toBeNull(); expect(ladder({ ...p, tpPct: 0.05 }, 100, 5)!.cyclesToRecover).toBeNull(); });
});
