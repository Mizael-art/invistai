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
    expect(+o.qty * 2000).toBeLessThanOrEqual(50); expect(+o.qty).toBeGreaterThan(0.02); expect(s.calls.some((c) => c.b.setMarginMode === "ISOLATED_MARGIN")).toBe(true);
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
  it("acesso: cliente só lê o próprio; funções do servidor exigem o segredo; só admin vê as contas", async () => {
    const as = async (u: string, s: string, p: unknown[] = []) => { await db.exec("set role authenticated"); await login(u); try { return (await db.query(s, p)).rows; } finally { await db.exec("reset role"); } };
    expect(await as(U, "select id,exchange,label,env,status,can_trade,permissions,trading_enabled,vip_auto,vip_auto_seen_at,max_order_risk_usd from public.broker_connections")).toHaveLength(1);
    expect((await as(U, "select id from public.vip_auto_trades")).length).toBeGreaterThan(0); expect(await as(F, "select id from public.vip_auto_trades")).toHaveLength(0);
    await expect(as(U, "update public.vip_auto_trades set status = 'open'")).rejects.toThrow(); await expect(as(U, "update public.broker_connections set vip_auto = true")).rejects.toThrow();
    await expect(as(U, "select public.vip_auto_load('errado')")).rejects.toThrow(); await expect(as(U, "select public.admin_user_accounts($1, array[$2]::uuid[])", [S, F])).rejects.toThrow();
    const r = (await as(ADM, "select public.admin_user_accounts($1, array[$2]::uuid[]) as r", [S, U])) as { r: { user_id: string }[] }[]; expect(r[0].r[0].user_id).toBe(U);
  });
  it("scalp: só na demo; conta real é recusada; admin convida na real e só o dono liga", async () => {
    await login(U); expect((await rpc("scalp_auto_set", { p_id: conn, p_on: true, p_max_risk: 10 })).error?.message).toContain("scalp_real_locked");
    const { seal } = await import("@/lib/broker/vault"), demo = (await q<{ id: string }>("insert into public.broker_connections (user_id, exchange, label, key_hint, key_enc, secret_enc, permissions, can_trade, env, status) values ($1,'demo','','d',$2,$3,'{\"futuresTrade\":true}',true,'live','active') returning id", [U, seal(U, `${U}:demo`), seal("demo", `${U}:demo`)]))[0].id;
    expect((await rpc("scalp_auto_set", { p_id: demo, p_on: true, p_max_risk: 10 })).error).toBeNull();
    const sig = (await q<{ id: string }>("insert into public.scalp_signals (robot, symbol, side, entry, stop, opened_at) values ('nasdaq','QQQUSDT','long',600,598.8, now() + interval '1 second') returning id"))[0].id;
    const l = (await rpc("scalp_auto_load", { secret: S })).data as { open: { conn: { id: string; max_risk: number } }[] }; expect(l.open).toHaveLength(1); expect(l.open[0].conn).toMatchObject({ id: demo, max_risk: 10 });
    const c = { secret: S, p_conn: demo, p_call: sig, p_client: "scp-1", p_symbol: "QQQUSDT", p_side: "long", p_sl: 598.8, p_tp: null }; expect((await rpc("scalp_auto_claim", c)).data).toBeTruthy(); expect((await rpc("scalp_auto_claim", { ...c, p_client: "scp-2" })).data).toBeNull(); expect((await rpc("scalp_auto_claim", { ...c, p_conn: conn, p_client: "scp-3" })).data, "conta real nunca reserva").toBeNull();
    await db.query("update public.vip_auto_trades set status = 'open' where client_id = 'scp-1'"); await db.query("update public.scalp_signals set status = 'closed', closed_at = now() where id = $1", [sig]); expect(((await rpc("scalp_auto_load", { secret: S })).data as { live: unknown[] }).live).toHaveLength(1);
    await login(U); expect((await rpc("admin_vip_auto", { p_id: demo, p_on: true })).error).not.toBeNull();
    await login(ADM); expect((await rpc("admin_vip_auto", { p_id: conn, p_on: true })).data).toMatchObject({ result: "invited" }); expect((await q<{ vip_auto: boolean; s: string | null }>("select vip_auto, vip_auto_seen_at as s from public.broker_connections where id = $1", [conn]))[0]).toEqual({ vip_auto: false, s: null });
    expect((await rpc("admin_vip_auto", { p_id: demo, p_on: true })).data).toMatchObject({ result: "on" }); expect((await rpc("admin_vip_auto", { p_id: demo, p_on: false })).data).toMatchObject({ result: "off" });
  });
});
