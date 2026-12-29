/** Calls VIP automáticas de ponta a ponta: migrações em Postgres real (PGlite) + executor + corretora simulada em 127.0.0.1 (assinatura conferida). */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer, type Server } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

process.env.BROKER_ENC_KEY = Buffer.alloc(32, 7).toString("base64"); process.env.BILLING_DB_SECRET = "segredo-de-teste-segredo-de-teste-1234";
let db: PGlite, srv: Server; const S = process.env.BILLING_DB_SECRET;
const ADM = "00000000-0000-4000-8000-0000000000aa", U = "00000000-0000-4000-8000-0000000000bb", F = "00000000-0000-4000-8000-0000000000cc"; const notes: { u: string; title: string }[] = [];
const rpc = async (fn: string, a: Record<string, unknown> = {}) => {
  const k = Object.keys(a);
  try { const r = await db.query<{ r: unknown }>(`select public.${fn}(${k.map((x, i) => `${x} => $${i + 1}`).join(", ")}) as r`, k.map((x) => (a[x] !== null && typeof a[x] === "object" ? JSON.stringify(a[x]) : a[x]))); return { data: r.rows[0]?.r ?? null, error: null }; }
  catch (e) { return { data: null, error: { message: (e as Error).message } }; }
};
vi.mock("@/lib/supabase/server", () => ({ getSupabase: async () => ({ rpc }) }));
vi.mock("@/services/notify", () => ({ safeNotify: async (u: string, n: { title: string }) => { notes.push({ u, title: n.title }); } }));
const q = async <T,>(s: string, p: unknown[] = []) => (await db.query<T>(s, p)).rows;
const login = (u: string) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [u]);
let base = ""; const ex = async (p: string) => (await fetch(`${base}/bybitx/${p}`)).json() as Promise<{ orders: Record<string, string>[]; calls: { p: string; b: Record<string, unknown> }[] }>;
let run: () => Promise<number>, conn = "";
const trade = async (call: string) => (await q<{ status: string; reason: string; qty: string; attempts: number }>("select * from public.vip_auto_trades where call_id = $1", [call]))[0];
const publish = async (o: Record<string, unknown> = {}) => { await login(ADM); const r = await rpc("admin_create_call", { p: { market: "crypto_futures", symbol: "BTC/USDT", direction: "long", entry: 64000, stop: 62000, tp1: 70000, leverage: 10, ...o }, p_publish: true }); if (r.error) throw new Error(r.error.message); return r.data as string; };
const close = async (id: string) => { await login(ADM); const r = await rpc("admin_close_call", { p_id: id, p_reason: "manual", p_exit: 65000 }); if (r.error) throw new Error(r.error.message); };

beforeAll(async () => {
  db = new PGlite(); await db.exec(readFileSync(path.join(process.cwd(), "tests/db/supabase-shim.sql"), "utf8"));
  const M = path.join(process.cwd(), "supabase/migrations"); for (const f of readdirSync(M).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(path.join(M, f), "utf8"));
  await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
  await db.query("insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values ($1,'adm@t.com','h','{}'), ($2,'u@t.com','h','{}'), ($3,'f@t.com','h','{}')", [ADM, U, F]);
  await db.query("insert into public.app_admins (user_id) values ($1)", [ADM]);
  await db.query("insert into public.subscriptions (user_id, plan_id, status, provider, current_period_end) values ($1, 'max', 'active', 'stripe', now() + interval '30 days') on conflict (user_id) do update set plan_id = 'max', status = 'active', current_period_end = excluded.current_period_end", [U]);
  const { exchange } = (await import("../mock-exchange.mjs" as string)) as { exchange: (...a: unknown[]) => Promise<boolean> };
  srv = createServer(async (req, res) => { const u = new URL(req.url!, "http://x"), send = (c: number, b: unknown) => { res.writeHead(c, { "content-type": "application/json" }); res.end(JSON.stringify(b)); }; if (!(await exchange(req, res, u, send))) send(404, {}); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`; process.env.BYBIT_BASE_URL = `${base}/bybitx`;
  const { seal } = await import("@/lib/broker/vault");
  const add = async (u: string) => (await q<{ id: string }>("insert into public.broker_connections (user_id, exchange, label, key_hint, key_enc, secret_enc, permissions, can_trade, env, status) values ($1,'bybit','','k',$2,$3,'{\"futuresTrade\":true}',true,'live','active') returning id", [u, seal("TRADEKEYBYBIT001", `${u}:bybit`), seal("TRADESECRETBYBIT1", `${u}:bybit`)]))[0].id;
  conn = await add(U); await add(F); run = (await import("@/services/vipAuto")).runVipAuto; await ex("__exmode?reset=1");
}, 90_000);
afterAll(() => { srv?.close(); });

describe("calls VIP automáticas", () => {
  it("desligado por padrão; ligar exige plano, dono e valor válido", async () => {
    const id = await publish(); await run(); expect(await trade(id)).toBeUndefined(); await close(id);
    await login(F); const cf = (await q<{ id: string }>("select id from public.broker_connections where user_id = $1", [F]))[0].id;
    expect((await rpc("vip_auto_set", { p_id: cf, p_on: true, p_max_risk: 20 })).error?.message).toContain("plan_required"); expect((await rpc("vip_auto_set", { p_id: conn, p_on: true })).error?.message).toContain("not_found");
    await db.query("update public.subscriptions set plan_id = 'pro', status = 'active', current_period_end = now() + interval '9 days' where user_id = $1", [F]); expect((await rpc("vip_auto_set", { p_id: cf, p_on: true, p_max_risk: 20 })).error?.message, "Pro só vê o histórico").toContain("plan_required"); await db.query("update public.subscriptions set plan_id = 'free', status = 'none' where user_id = $1", [F]);
    const antes = await publish();
    await login(U); expect((await rpc("vip_auto_set", { p_id: conn, p_on: true, p_max_risk: 0 })).error?.message).toContain("invalid"); expect((await rpc("vip_auto_set", { p_id: conn, p_on: true, p_max_risk: 50 })).error).toBeNull();
    await run(); expect((await ex("__exstate")).orders.length, "call publicada antes de ligar não entra").toBe(0); await close(antes);
  });
  it("abre uma vez, com stop, isolada e dentro da perda máxima; dois ciclos juntos não duplicam; fecha com a call", async () => {
    const id = await publish(); await Promise.all([run(), run()]); await run(); const s = await ex("__exstate"), t = await trade(id);
    expect(s.orders).toHaveLength(1); const o = s.orders[0]; expect(o).toMatchObject({ side: "Buy", stopLoss: "62000", takeProfit: "70000", symbol: "BTCUSDT" });
    expect(+o.qty * 2000).toBeLessThanOrEqual(50); expect(+o.qty).toBeGreaterThan(0); expect(s.calls.some((c) => c.b.setMarginMode === "ISOLATED_MARGIN")).toBe(true);
    expect(t.status).toBe("open"); expect(notes.some((n) => n.u === U && /aberto na sua conta/.test(n.title))).toBe(true);
    await close(id); await Promise.all([run(), run()]); const z = (await ex("__exstate")).orders; expect((await trade(id)).status).toBe("closed");
    expect(Math.abs(z.reduce((a, x) => a + (x.side === "Buy" ? 1 : -1) * +x.cumExecQty, 0)), "posição zerada, sem virar para o outro lado").toBeLessThan(1e-9);
  });
  it("não mexe em posição que o cliente já tinha, nem entra com o preço longe", async () => {
    await ex("__exmode?reset=1"); const a = await publish(); await run(); const b = await publish(); await run(); expect((await trade(b)).status).toBe("skipped"); expect((await trade(b)).reason).toMatch(/já tinha uma posição/);
    await close(b); await run(); expect((await trade(a)).status, "encerrar a segunda não fecha a primeira").toBe("open"); await close(a); await run();
    await ex("__exmode?reset=1"); await ex("__mark?s=BTCUSDT&p=65500"); const c = await publish(); await run(); expect((await trade(c)).reason).toMatch(/longe da entrada/); expect((await ex("__exstate")).orders).toHaveLength(0); await close(c); await ex("__exmode?reset=1");
  });
  it("corretora recusa: avisa e não insiste; resposta perdida: confere pelo ID e não duplica", async () => {
    await ex("__exmode?reset=1"); await ex("__exmode?create=reject"); const a = await publish(); await run(); await run(); expect((await trade(a)).status).toBe("error"); expect((await ex("__exstate")).orders).toHaveLength(0); await close(a);
    await ex("__exmode?reset=1"); await ex("__exmode?create=drop"); const b = await publish(); await run(); await ex("__exmode?create=ok");
    await db.query("update public.vip_auto_trades set updated_at = now() - interval '3 minutes' where status = 'opening'"); await run(); expect((await trade(b)).status).toBe("open"); expect((await ex("__exstate")).orders).toHaveLength(1);
    await close(b); await run(); expect((await trade(b)).status).toBe("closed");
  });
  it("stop alterado pela equipe vai para a corretora; desligar deixa a posição com o cliente", async () => {
    await ex("__exmode?reset=1"); const a = await publish(); await run(); await db.query("update public.vip_calls set stop = 63000 where id = $1", [a]); await run(); const st = await ex("__exstate"); expect(st.calls.some((c) => c.b.stopLoss === "63000")).toBe(true); const n = st.orders.length;
    await login(U); await rpc("vip_auto_set", { p_id: conn, p_on: false }); await close(a); await run(); expect((await ex("__exstate")).orders).toHaveLength(n); expect((await trade(a)).reason).toMatch(/ficou com você/);
    const b = await publish(); await run(); expect(await trade(b)).toBeUndefined(); await close(b);
  });
  it("call que segue um método: entra sem alvo e o stop móvel vai para a corretora uma vez só", async () => {
    await login(U); await rpc("vip_auto_set", { p_id: conn, p_on: true }); await ex("__exmode?reset=1"); const a = await publish(); await db.query("update public.vip_calls set source = 'bot', source_ref = '1798502640919', tp1 = null, tp2 = null, tp3 = null, tp4 = null where id = $1", [a]); await run(); expect((await trade(a)).status).toBe("open"); expect((await ex("__exstate")).orders).toHaveLength(1);
    await db.query("update public.vip_calls set trail = 63500 where id = $1", [a]); await run(); const n = async () => (await ex("__exstate")).calls.filter((c) => c.b.stopLoss === "63500").length; expect(await n()).toBe(1); await run(); expect(await n()).toBe(1); await close(a); await run(); expect((await trade(a)).status).toBe("closed"); await login(U); await rpc("vip_auto_set", { p_id: conn, p_on: false });
  });
  it("repostar: só admin; tenta de novo em quem ficou de fora, uma vez, e não mexe em quem entrou ou já saiu", async () => {
    await login(U); await rpc("vip_auto_set", { p_id: conn, p_on: true }); const repost = async (id: string, dry = false, u = ADM) => { await login(u); return rpc("admin_repost_call", { p_id: id, p_dry: dry }); };
    await ex("__exmode?reset=1"); await ex("__exmode?create=reject"); const a = await publish(); await run(); expect((await trade(a)).status).toBe("error"); await db.query("update public.vip_calls set published_at = now() - interval '2 hours' where id = $1", [a]); await ex("__exmode?create=ok"); await run(); expect((await trade(a)).status, "sozinho não tenta de novo").toBe("error");
    expect((await repost(a, false, U)).error?.message).toContain("admin_required"); expect((await repost(a, true)).data).toMatchObject({ out: 1, real: 1, open: 0 }); expect((await trade(a)).status, "só consultar não muda nada").toBe("error");
    const id0 = (await q<{ client_id: string }>("select client_id from public.vip_auto_trades where call_id = $1", [a]))[0].client_id; expect((await repost(a)).error).toBeNull(); await Promise.all([run(), run()]); expect((await trade(a)).status).toBe("open"); expect((await ex("__exstate")).orders).toHaveLength(1);
    const id1 = (await q<{ client_id: string }>("select client_id from public.vip_auto_trades where call_id = $1", [a]))[0].client_id; expect(id1).not.toBe(id0); expect(id1.length).toBeLessThanOrEqual(36);
    expect((await repost(a)).error?.message).toContain("too_soon"); await db.query("update public.vip_calls set reposted_at = now() - interval '5 minutes' where id = $1", [a]); expect((await repost(a)).error?.message, "quem entrou não é tocado").toContain("nobody_out"); await run(); expect((await ex("__exstate")).orders).toHaveLength(1);
    await db.query("update public.vip_auto_trades set status = 'closed' where call_id = $1", [a]); expect((await repost(a)).error?.message, "quem já saiu não volta").toContain("nobody_out"); await close(a); expect((await repost(a)).error?.message).toContain("not_active");
    await login(U); await rpc("vip_auto_set", { p_id: conn, p_on: false }); const b = await publish(); await login(U); await rpc("vip_auto_set", { p_id: conn, p_on: true }); await ex("__exmode?reset=1"); await run(); expect(await trade(b)).toBeUndefined(); await repost(b); await run(); expect((await trade(b)).status, "ligou depois da call: entra com o repost").toBe("open"); await close(b); await run(); await login(U); await rpc("vip_auto_set", { p_id: conn, p_on: false });
  });
  it("a % de margem vem do trade de origem; à mão, a escolhida pelo administrador", async () => {
    const pct = async (id: string) => Number((await q<{ m: string }>("select margin_pct m from public.vip_calls where id = $1", [id]))[0].m), em = 1798502640919, ref = "00000000-0000-4000-8000-00000000a024";
    await db.query("insert into public.auto_signals (strategy, symbol, side, entry, stop, frac, leverage, opened_at) values ('bot','BTCUSDT','long',64000,62000,0.1198,3,to_timestamp($1::numeric / 1000))", [em]);
    const a = await publish({ source: "bot", source_ref: String(em), tp1: null }); expect(await pct(a)).toBe(3.99); await close(a); const b = await publish({ margin_pct: 5 }); expect(await pct(b)).toBe(5); await close(b); const c = await publish(); expect(await pct(c)).toBe(3); await close(c);
    const d = await publish({ source: "ia24", source_ref: ref, tp1: null }); expect(await pct(d), "origem sem registro: 3%").toBe(3); await close(d);
  });
  it("mover stop: só admin; entrada ou lucro, nunca pior que o inicial; vai para a corretora, avisa e não fecha por preço antigo", async () => {
    await login(U); await rpc("vip_auto_set", { p_id: conn, p_on: true }); await ex("__exmode?reset=1"); const a = await publish(); await run(); expect((await trade(a)).status).toBe("open"); await ex("__mark?s=BTCUSDT&p=66500"); const mv = async (v: number | null, u = ADM) => { await login(u); return (await rpc("admin_move_stop", { p_id: a, p_stop: v })).error?.message ?? null; };
    expect(await mv(64000, U)).toContain("admin_required"); expect(await mv(61000)).toContain("stop_worse"); expect(await mv(62000)).toContain("stop_same"); expect(await mv(null)).toContain("stop_worse");
    expect(await mv(64000)).toBeNull(); await run(); const n = async (v: string) => (await ex("__exstate")).calls.filter((c) => c.b.stopLoss === v).length; expect(await n("64000")).toBe(1); await run(); expect(await n("64000"), "uma vez só").toBe(1); expect(Number((await q<{ s: string }>("select stop_loss s from public.vip_auto_trades where call_id = $1", [a]))[0].s)).toBe(64000);
    expect(await mv(65000), "no lucro").toBeNull(); await run(); expect(await n("65000")).toBe(1); const c = (await q<{ stop: string; trail: string }>("select stop, trail from public.vip_calls where id = $1", [a]))[0]; expect([Number(c.stop), Number(c.trail)], "o stop inicial fica guardado").toEqual([62000, 65000]);
    const l = ((await rpc("vip_stop_load", { secret: S })).data as { id: string; stop: number; since: string }[]).find((x) => x.id === a)!; expect(Number(l.stop)).toBe(65000); const { stopTouched } = await import("@/lib/callStop"), t = Date.parse(l.since); expect(stopTouched({ direction: "long", stop: 65000, since: l.since }, [{ t: t - 60_000, h: 66000, l: 64000 }]), "preço de antes da mudança não conta").toBeNull(); expect(stopTouched({ direction: "long", stop: 65000, since: l.since }, [{ t: t + 60_000, h: 66000, l: 64900 }])).not.toBeNull();
    expect((await q<{ message: string }>("select message from public.notifications where user_id = $1 and title = 'Stop movido: BTC/USDT' order by created_at", [U])).map((x) => x.message)).toEqual([expect.stringMatching(/no preço de entrada/), expect.stringMatching(/protegendo parte do lucro/)]);
    expect((await rpc("vip_stop_close", { secret: S, p_id: a, p_stop: 65000, p_at: new Date().toISOString() })).data).toBe(true); const z = (await q<{ status: string; g: string; h: boolean }>("select status, gross_result_pct g, stop_hit h from public.vip_calls where id = $1", [a]))[0]; expect(z.status).toBe("closed"); expect(Number(z.g), "fecha no lucro").toBeGreaterThan(0); expect(z.h).toBe(false); await run(); expect((await trade(a)).status).toBe("closed"); expect(await mv(64000)).toContain("not_active"); await ex("__exmode?reset=1"); await login(U); await rpc("vip_auto_set", { p_id: conn, p_on: false });
  });
  it("mover stop: contas da tela", async () => {
    const { stopIssue, stopPresets, stopResult } = await import("@/lib/moveStop"), L = { direction: "long" as const, entry: 0.003457, stop: 0.003292, leverage: 3, trail: null }, C = { direction: "short" as const, entry: 100, stop: 105, leverage: 2, trail: null };
    expect(stopPresets(L, 0.00355).map((x) => x.to)).toEqual([0.003457, 0.00348, 0.003504]); expect(stopPresets(L, 0.0034), "no prejuízo não há o que travar").toEqual([]); expect(stopPresets(C, 90).map((x) => x.to)).toEqual([100, 97.5, 95]);
    expect(stopIssue(L, 0.0036, 0.00355)).toMatch(/fecharia na hora/); expect(stopIssue(L, 0.0032, 0.00355)).toMatch(/pior/); expect(stopIssue(C, 106, 90)).toMatch(/pior/); expect(stopIssue(C, 95, 90)).toBeNull(); expect(stopIssue(L, null, 1)).toMatch(/Escolha/); expect(stopResult(L, 0.003457)).toBe(0); expect(stopResult(C, 95)).toBeCloseTo(10);
  });
  it("acesso: cliente só lê o próprio; funções do servidor exigem o segredo; só admin vê as contas", async () => {
    const as = async (u: string, s: string, p: unknown[] = []) => { await db.exec("set role authenticated"); await login(u); try { return (await db.query(s, p)).rows; } finally { await db.exec("reset role"); } };
    expect(await as(U, "select id,exchange,label,env,status,can_trade,permissions,trading_enabled,vip_auto,vip_auto_seen_at,max_order_risk_usd from public.broker_connections")).toHaveLength(1);
    expect((await as(U, "select id from public.vip_auto_trades")).length).toBeGreaterThan(0); expect(await as(F, "select id from public.vip_auto_trades")).toHaveLength(0);
    await expect(as(U, "update public.vip_auto_trades set status = 'open'")).rejects.toThrow(); await expect(as(U, "update public.broker_connections set vip_auto = true")).rejects.toThrow();
    await expect(as(U, "select public.vip_auto_load('errado')")).rejects.toThrow(); await expect(as(U, "select public.admin_user_accounts($1, array[$2]::uuid[])", [S, F])).rejects.toThrow();
    const r = (await as(ADM, "select public.admin_user_accounts($1, array[$2]::uuid[]) as r", [S, U])) as { r: { user_id: string }[] }[]; expect(r[0].r[0].user_id).toBe(U);
  });
  it("scalp descontinuado: ninguém liga; admin convida na real e só o dono liga", async () => {
    await login(U); expect((await rpc("scalp_auto_set", { p_id: conn, p_on: true, p_max_risk: 10 })).error?.message).toContain("scalp_ended");
    const { seal } = await import("@/lib/broker/vault"), demo = (await q<{ id: string }>("insert into public.broker_connections (user_id, exchange, label, key_hint, key_enc, secret_enc, permissions, can_trade, env, status) values ($1,'demo','','d',$2,$3,'{\"futuresTrade\":true}',true,'live','active') returning id", [U, seal(U, `${U}:demo`), seal("demo", `${U}:demo`)]))[0].id;
    expect((await rpc("scalp_auto_set", { p_id: demo, p_on: true, p_max_risk: 10 })).error?.message).toContain("scalp_ended"); expect((await rpc("scalp_auto_set", { p_id: demo, p_on: false })).error).toBeNull();
    await login(U); expect((await rpc("admin_vip_auto", { p_id: demo, p_on: true })).error).not.toBeNull();
    await login(ADM); expect((await rpc("admin_vip_auto", { p_id: conn, p_on: true })).data).toMatchObject({ result: "invited" }); expect((await q<{ vip_auto: boolean; s: string | null }>("select vip_auto, vip_auto_seen_at as s from public.broker_connections where id = $1", [conn]))[0]).toEqual({ vip_auto: false, s: null });
    expect((await rpc("admin_vip_auto", { p_id: demo, p_on: true })).data).toMatchObject({ result: "on" }); expect((await rpc("admin_vip_auto", { p_id: demo, p_on: false })).data).toMatchObject({ result: "off" });
  });
});
