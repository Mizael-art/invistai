/** Painel Automático de ponta a ponta: migrações em Postgres real (PGlite) + executor + conta demo com preços controlados. */
import { beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { FIXED_USD, panelStart, shareOf, splitSize, type SplitIn } from "@/lib/autoPanel";

process.env.BROKER_ENC_KEY = Buffer.alloc(32, 7).toString("base64"); process.env.BILLING_DB_SECRET = "segredo-de-teste-segredo-de-teste-1234";
let db: PGlite; const S = process.env.BILLING_DB_SECRET, U = "00000000-0000-4000-8000-0000000000bb", F = "00000000-0000-4000-8000-0000000000cc", notes: { u: string; title: string; message: string }[] = [];
const px: Record<string, number> = { SOLUSDT: 100, ETHUSDT: 3000, BTCUSDT: 60000, XRPUSDT: 2, DOGEUSDT: 0.2 };
const rpc = async (fn: string, a: Record<string, unknown> = {}) => { const k = Object.keys(a), arg = k.map((x, i) => `${x} => $${i + 1}`).join(", "), v = k.map((x) => (a[x] !== null && typeof a[x] === "object" && !Array.isArray(a[x]) ? JSON.stringify(a[x]) : a[x]));
  try { if (fn === "demo_get") return { data: (await db.query(`select * from public.demo_get(${arg})`, v)).rows, error: null }; return { data: (await db.query<{ r: unknown }>(`select public.${fn}(${arg}) as r`, v)).rows[0]?.r ?? null, error: null }; } catch (e) { return { data: null, error: { message: (e as Error).message } }; } };
vi.mock("@/lib/supabase/server", () => ({ getSupabase: async () => ({ rpc }) }));
vi.mock("@/services/notify", () => ({ safeNotify: async (u: string, n: { title: string; message: string }) => { notes.push({ u, title: n.title, message: n.message }); } }));
vi.mock("server-only", () => ({}));
const q = async <T,>(s: string, p: unknown[] = []) => (await db.query<T>(s, p)).rows, login = (u: string) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [u]);
let run: () => Promise<number>, demo = "", real = "", demoF = "";
const signal = async (strategy: string, symbol: string, o: Record<string, unknown> = {}) => (await q<{ id: string }>("insert into public.auto_signals (strategy, symbol, side, entry, stop, frac, leverage, opened_at) values ($1,$2,$3,$4,$5,$6,$7, clock_timestamp()) returning id", [strategy, symbol, o.side ?? "long", o.entry ?? px[symbol], o.stop ?? px[symbol] * 0.95, o.frac ?? 0.2, o.leverage ?? 5]))[0].id;
type T = { status: string; reason: string | null; qty: string | null; strategy: string | null; stop_loss: string }; const trade = async (id: string, c = demo) => (await q<T>("select * from public.vip_auto_trades where auto_id = $1 and connection_id = $2", [id, c]))[0];
const set = async (list: string[], cap: number | null = null, id = demo, u = U) => { await login(u); return (await rpc("auto_set", { p_id: id, p_strategies: list, p_capital: cap })).error?.message ?? null; };
const saldo = async (v: number, u = U) => { const { newState } = await import("@/lib/demo/engine"); await db.query("insert into public.demo_accounts (user_id, state, version, active) values ($1, $2, 1, true) on conflict (user_id) do update set state = excluded.state, version = public.demo_accounts.version + 1", [u, JSON.stringify(newState(v))]); };
const pos = async (u = U) => (await q<{ p: { symbol: string; size: number; side: string }[] }>("select state->'positions' as p from public.demo_accounts where user_id = $1", [u]))[0].p;

beforeAll(async () => {
  const srv = createServer((req, res) => { const it = req.url!.includes("instruments-info"), list = Object.entries(px).map(([symbol, v]) => { const st = v > 50 ? "0.001" : "1"; return it ? { symbol, contractType: "LinearPerpetual", status: "Trading", baseCoin: symbol.replace("USDT", ""), quoteCoin: "USDT", settleCoin: "USDT", launchTime: "1600000000000", priceScale: "4", lotSizeFilter: { qtyStep: st, minOrderQty: st, maxOrderQty: "1000000", minNotionalValue: "5" }, priceFilter: { tickSize: "0.0001" }, leverageFilter: { minLeverage: "1", maxLeverage: "50" } } : { symbol, lastPrice: String(v), markPrice: String(v), indexPrice: String(v), price24hPcnt: "0", highPrice24h: String(v), lowPrice24h: String(v), turnover24h: "1000000000", volume24h: "1000", fundingRate: "0", nextFundingTime: "0", openInterestValue: "1", bid1Price: String(v), ask1Price: String(v) }; }); res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ retCode: 0, result: { category: "linear", nextPageCursor: "", list } })); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r)); srv.unref(); process.env.FUTURES_PUBLIC_URL = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  db = new PGlite(); await db.exec(readFileSync(path.join(process.cwd(), "tests/db/supabase-shim.sql"), "utf8")); const M = path.join(process.cwd(), "supabase/migrations"); for (const f of readdirSync(M).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(path.join(M, f), "utf8"));
  await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
  await db.query("insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values ($1,'u@t.com','h','{}'), ($2,'f@t.com','h','{}')", [U, F]);
  await db.query("insert into public.subscriptions (user_id, plan_id, status, provider, current_period_end) values ($1, 'pro', 'active', 'stripe', now() + interval '30 days') on conflict (user_id) do update set plan_id = 'pro', status = 'active', current_period_end = excluded.current_period_end", [U]);
  const { seal } = await import("@/lib/broker/vault"), add = async (u: string, ex: string) => (await q<{ id: string }>("insert into public.broker_connections (user_id, exchange, label, key_hint, key_enc, secret_enc, permissions, can_trade, env, status) values ($1,$4,'','k',$2,$3,'{\"futuresTrade\":true}',true,'live','active') returning id", [u, seal(u, `${u}:${ex}`), seal("x", `${u}:${ex}`), ex]))[0].id;
  demo = await add(U, "demo"); real = await add(U, "bybit"); demoF = await add(F, "demo"); await saldo(1000); await saldo(1000, F); const { runVipAuto } = await import("@/services/vipAuto"); run = () => runVipAuto(20_000, "auto");
}, 90_000);

describe("tamanho da cópia", () => {
  const base = (o: Partial<SplitIn> = {}, frac: number | null = 0.2): SplitIn => ({ call: { id: "x", symbol: "SOLUSDT", direction: "long", entry: 100, stop: 95, tp1: null, tp2: null, tp3: null, tp4: null, leverage: 5, status: "active", frac }, mark: 100, equity: 1000, available: 1000, split: { n: 2, capital: null }, rules: { qtyStep: 0.001, minQty: 0.001, minNotional: 5, maxLeverage: 50 }, ...o });
  it("divide em partes iguais e copia a proporção", () => { expect(shareOf(900, { n: 3, capital: null })).toBe(300); expect(shareOf(900, { n: 2, capital: 100 })).toBe(50); expect(shareOf(80, { n: 2, capital: 100 }), "nunca mais que o saldo").toBe(40); expect(splitSize(base())).toMatchObject({ ok: true, qty: 1, fixed: false }); });
  it("calls VIP arriscam 1% da parte no stop", () => { const r = splitSize(base({}, null)); expect(r.ok && r.qty * 5).toBeGreaterThan(4); expect(r.ok && r.qty * 5).toBeLessThanOrEqual(5); });
  it("a % não alcança o mínimo: ordem fixa de US$ 5", () => { const r = splitSize(base({ equity: 30, available: 30 })); expect(r).toMatchObject({ ok: true, fixed: true }); expect(r.ok && r.qty * 100).toBeGreaterThanOrEqual(FIXED_USD); expect(r.ok && r.qty * 100).toBeLessThan(5.2); });
  it("exemplo do dono: US$ 100 e trade de 1% dariam US$ 1; abre com US$ 5", () => { const r = splitSize(base({ equity: 100, available: 100, split: { n: 1, capital: null } }, 0.01)); expect(r).toMatchObject({ ok: true, fixed: true }); expect(r.ok && r.qty * 100).toBeCloseTo(5.05, 1); });
  it("menos de US$ 5 na conta, sem saldo livre ou moeda cara: não abre e explica", () => { expect(splitSize(base({ equity: 4.99, available: 4.99 }))).toMatchObject({ ok: false, reason: expect.stringMatching(/menos que os US\$ 5/) }); expect(splitSize(base({ equity: 30, available: 0.5 }))).toMatchObject({ ok: false, reason: expect.stringMatching(/Saldo livre/) }); expect(splitSize(base({ equity: 30, available: 30, mark: 60000, call: { ...base().call, entry: 60000, stop: 57000 }, rules: { qtyStep: 0.001, minQty: 0.001, minNotional: 5, maxLeverage: 50 } }))).toMatchObject({ ok: false, reason: expect.stringMatching(/menor ordem/) }); });
  it("nunca usa mais margem que a parte", () => { const r = splitSize(base({ split: { n: 1, capital: null } }, 9)); expect(r.ok && (r.qty * 100) / r.leverage).toBeLessThanOrEqual(900); });
});
describe("painel no banco", () => {
  it("trava a conta real, exige plano, dono e valor válido", async () => {
    for (const x of ["bot", "claude", "ia24"]) expect(await set([x], null, real)).toContain("auto_real_locked"); expect(await set(["vip"], null, real)).toBeNull(); expect(await set(["bot"], 4)).toContain("invalid"); expect(await set(["xx"])).toContain("invalid"); expect(await set(["bot"], null, demoF)).toContain("not_found");
    expect(await set(["ia24"], null, demoF, F)).toContain("plan_required"); expect(await set(["vip"], null, demoF, F)).toContain("plan_required"); expect(await set(["bot", "claude"], null, demoF, F)).toBeNull(); expect(await set([], null, demoF, F)).toBeNull(); expect(await set([], null, real)).toBeNull();
    expect(await set(["vip", "bot", "claude", "ia24"], 500)).toBeNull(); expect((await q<{ s: { n: number; capital: number } }>("select public._auto_split($1) as s", [demo]))[0].s).toEqual({ n: 4, capital: 500 });
    await db.exec("set role authenticated"); try { await login(F); expect(await q("select * from public.auto_choices")).toHaveLength(0); await expect(q("select * from public.auto_signals")).rejects.toThrow(); await expect(q("insert into public.auto_choices (connection_id, user_id, strategy) values ($1,$2,'bot')", [demoF, F])).rejects.toThrow(); await expect(q("select public._auto_split($1)", [demo])).rejects.toThrow(); } finally { await db.exec("reset role"); } expect(await set([])).toBeNull();
  });
  it("IA 24h: operação aprovada vira sinal, o stop móvel segue e o fechamento encerra", async () => {
    const ins = (sym: string, ok: boolean) => q<{ id: string }>("insert into public.ai24_trades (symbol, tf, side, setup, entry, stop, target, rr, approved, confidence, bar_t, max_until, qty, risk_usd, margin_usd) values ($1,'240','long','continuacao',100,95,115,3,$2,'alta',now(),now() + interval '1 day',2,10,40) returning id", [sym, ok]); const id = (await ins("AAAUSDT", true))[0].id; await ins("BBBUSDT", false);
    const l = () => q<{ symbol: string; stop: string; frac: string; status: string }>("select symbol, stop, frac, status from public.auto_signals where strategy = 'ia24'"); expect(await l()).toEqual([{ symbol: "AAAUSDT", stop: "95", frac: expect.stringMatching(/^0\.20*$/), status: "active" }]);
    await db.query("update public.ai24_trades set trail = 99 where id = $1", [id]); expect((await l())[0].stop).toBe("99"); await db.query("update public.ai24_trades set status = 'stop', exit = 99, r = -0.2, closed_at = now() where id = $1", [id]); expect((await l())[0].status).toBe("closed");
  });
});
describe("cópia na conta demo", () => {
  it("abre uma vez com a parte certa e stop, avisa, segue o stop, fecha com o método e avisa", async () => {
    const velho = await signal("bot", "SOLUSDT"); expect(await set(["bot", "claude"])).toBeNull(); await run(); expect(await trade(velho), "sinal de antes de ligar não entra").toBeUndefined();
    const id = await signal("bot", "SOLUSDT"); await signal("ia24", "XRPUSDT"); await Promise.all([run(), run()]); await run(); const p = await pos(); expect(p).toHaveLength(1); expect(p[0].size).toBeCloseTo(1, 3); expect(await trade(id)).toMatchObject({ status: "open", strategy: "bot" });
    const n = notes.filter((x) => /trade aberto/.test(x.title)); expect(n).toHaveLength(1); expect(n[0]).toMatchObject({ u: U, title: "Bot: trade aberto na sua conta · SOLUSDT" }); expect(n[0].message).toMatch(/US\$ 100/);
    await db.query("update public.auto_signals set stop = 98 where id = $1", [id]); await run(); expect(Number((await trade(id)).stop_loss)).toBe(98); expect(notes.some((x) => /Stop atualizado/.test(x.title)), "stop móvel não enche de aviso").toBe(false);
    await db.query("update public.auto_signals set status = 'closed', closed_at = now() where id = $1", [id]); await run(); expect(await pos()).toHaveLength(0); expect((await trade(id)).status).toBe("closed"); expect(notes.some((x) => x.title === "Bot: trade encerrado na sua conta · SOLUSDT")).toBe(true);
  });
  it("mesma moeda em dois métodos: só o primeiro abre e o segundo avisa", async () => { const a = await signal("bot", "ETHUSDT"); await run(); const b = await signal("claude", "ETHUSDT"); await run(); expect((await trade(a)).status).toBe("open"); expect(await trade(b)).toMatchObject({ status: "skipped", reason: expect.stringMatching(/já tinha uma posição/) }); expect(notes.at(-1)!.title).toBe("Claude: trade não aberto · ETHUSDT"); await db.query("update public.auto_signals set status = 'closed' where id = any($1)", [[a, b]]); await run(); expect(await pos()).toHaveLength(0); });
  it("conta pequena abre com US$ 5 fixos; abaixo de US$ 5 não abre e avisa", async () => {
    await saldo(20); const a = await signal("claude", "XRPUSDT", { frac: 0.2 }); await run(); const v = (await pos())[0].size * 2; expect(v).toBeGreaterThanOrEqual(5); expect(v).toBeLessThanOrEqual(7.5); await db.query("update public.auto_signals set status = 'closed' where id = $1", [a]); await run();
    await saldo(4); const k = notes.length, b = await signal("claude", "DOGEUSDT"); await run(); await run(); expect(await pos()).toHaveLength(0); expect((await trade(b)).status).toBe("skipped"); const n = notes.slice(k); expect(n).toHaveLength(1); expect(n[0].title).toBe("Claude: trade não aberto · DOGEUSDT"); expect(n[0].message).toMatch(/US\$ 4,00, menos que os US\$ 5/); await db.query("update public.auto_signals set status = 'closed' where id = $1", [b]);
  });
  it("desligar para de abrir e deixa o trade aberto com o cliente", async () => { await saldo(1000); expect(await set(["bot"])).toBeNull(); const a = await signal("bot", "SOLUSDT"); await run(); expect(await set([])).toBeNull(); const b = await signal("bot", "ETHUSDT"); await db.query("update public.auto_signals set status = 'closed' where id = $1", [a]); await run(); expect(await pos()).toHaveLength(1); expect((await trade(a)).reason).toMatch(/ficou com você/); expect(await trade(b)).toBeUndefined(); });
});

describe("em que conta o painel abre", () => {
  it("na que tem mais métodos ligados; sem nada ligado, na demo", () => {
    const real = (n: number) => ({ demo: false, on: Array(n).fill("x") }), demo = (n: number) => ({ demo: true, on: Array(n).fill("x") });
    expect(panelStart([real(1), demo(4)])).toBe(1); expect(panelStart([real(0), demo(0)])).toBe(1); expect(panelStart([real(1), demo(0)])).toBe(0); expect(panelStart([real(1), demo(1)])).toBe(1); expect(panelStart([real(0)])).toBe(0);
  });
});
