/** Indicação e Reset Coins num Postgres de verdade (PGlite), com todas as migrações. */
import { beforeAll, describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
let db: PGlite; const S = "s".repeat(40), id = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, "0")}`, [A, B, C, D, E] = [1, 2, 3, 4, 5].map(id);
const q = async <T,>(s: string, p: unknown[] = []) => (await db.query<T>(s, p)).rows;
const como = async <T,>(u: string | null, s: string, p: unknown[] = []) => { await db.exec(`set role ${u ? "authenticated" : "anon"}`); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [u ?? ""]); try { return (await q<{ r: T }>(s, p))[0]?.r; } finally { await db.exec("reset role"); } };
const erro = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return (e as Error).message; } };
type Me = { code: string; coins: number; used: number; invited: number; paid: number; can_add: boolean }; const me = (u: string) => como<Me>(u, "select public.referral_me() r"), usa = (u: string, c: string) => como(u, "select public.referral_apply($1) r", [c]);
const conta = (u: string, ref?: string, dias = 0) => db.query("insert into auth.users (id, email, encrypted_password, raw_user_meta_data, created_at) values ($1, $2, 'h', $3, now() - make_interval(days => $4))", [u, `${u}@t.com`, JSON.stringify(ref ? { ref } : {}), dias]);
const paga = (u: string, inv: string, st = "paid", cents = 3990) => db.query("insert into public.subscription_payments (user_id, provider, provider_invoice_id, amount_cents, currency, status) values ($1,'stripe',$2,$3,'BRL',$4)", [u, inv, cents, st]);
beforeAll(async () => {
  db = new PGlite(); await db.exec(readFileSync(path.join(process.cwd(), "tests/db/supabase-shim.sql"), "utf8")); const M = path.join(process.cwd(), "supabase/migrations"); for (const f of readdirSync(M).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(path.join(M, f), "utf8"));
  await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]); await conta(A); await conta(B);
}, 90_000);
describe("indicação", () => {
  it("código próprio, estável, de 6 letras; outra pessoa não lê as tabelas", async () => {
    const a = await me(A), b = await me(B); expect(a.code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/); expect((await me(A)).code).toBe(a.code); expect(b.code).not.toBe(a.code); expect(a).toMatchObject({ coins: 0, invited: 0, paid: 0, can_add: true });
    for (const t of ["referral_codes", "referrals", "reset_coins"]) expect(await erro(como(B, `select 1 r from public.${t}`)), t).toMatch(/permission denied/); expect(await erro(como(null, "select public.referral_me() r"))).toBeTruthy(); expect(await erro(como(A, "select public._ref_apply($1, 'X') r", [A]))).toMatch(/permission denied/);
    expect(await como(null, "select public.referral_exists($1,$2) r", [S, ` ${a.code.toLowerCase()} `])).toBe(true); expect(await como(null, "select public.referral_exists($1,'ZZZZZZ') r", [S])).toBe(false); expect(await erro(como(null, "select public.referral_exists('x',$1) r", [a.code]))).toBeTruthy();
  });
  it("vale no cadastro ou depois; código errado, próprio, repetido, cruzado ou conta antiga não vale", async () => {
    const a = (await me(A)).code; await conta(C, a.toLowerCase()); expect(await me(C)).toMatchObject({ can_add: false }); expect((await me(A)).invited).toBe(1); await conta(D, "NADA99"); expect((await me(D)).can_add, "código ruim não impede o cadastro").toBe(true);
    expect(await erro(usa(D, "ZZZZZZ"))).toMatch(/bad_code/); expect(await erro(usa(D, (await me(D)).code))).toMatch(/own_code/); expect(await erro(usa(A, (await me(C)).code)), "um indica o outro").toMatch(/bad_code/); expect(await erro(usa(C, (await me(B)).code))).toMatch(/already/);
    await conta(E, undefined, 31); expect((await me(E)).can_add).toBe(false); expect(await erro(usa(E, a))).toMatch(/too_late/); await usa(D, a); expect((await me(A)).invited).toBe(2);
  });
  it("3 moedas só no primeiro pagamento de verdade; reembolso desfaz uma vez", async () => {
    await db.query("insert into public.plan_grants (user_id, plan_id) values ($1,'max')", [C]); await paga(C, "zero", "paid", 0); await paga(C, "falhou", "failed"); expect((await me(A)).coins, "cortesia, valor zero e falha não contam").toBe(0);
    await paga(C, "c1"); expect(await me(A)).toMatchObject({ coins: 3, paid: 1 }); await paga(C, "c2"); expect((await me(A)).coins, "a renovação não conta de novo").toBe(3); expect(await q("select title from public.notifications where user_id = $1 and kind = 'referral'", [A])).toHaveLength(1);
    await paga(D, "d1"); expect((await me(A)).coins).toBe(6); await db.query("update public.subscription_payments set status = 'refunded' where provider_invoice_id = 'd1'"); expect(await me(A)).toMatchObject({ coins: 3, paid: 1 }); await db.query("update public.subscription_payments set status = 'refunded' where provider_invoice_id in ('d1','c2')"); expect((await me(A)).coins, "reembolso de outro pagamento não tira").toBe(3);
  });
});
describe("Reset Coin", () => {
  const cr = () => como<{ left: number; coins: number }>(A, "select public.ai_credits() r"), reset = (u = A) => como<{ left: number; day_used: number; week_used: number; coins: number }>(u, "select public.credits_reset() r");
  it("renova dia e semana; não gasta moeda com crédito cheio nem funciona sem moeda", async () => {
    expect(await cr()).toMatchObject({ left: 30, coins: 3 }); expect(await erro(reset())).toMatch(/full/); expect((await cr()).coins).toBe(3);
    for (let i = 0; i < 2; i++) await como(A, "select public.ai_spend('analysis') r"); expect((await cr()).left).toBe(0); expect(await reset()).toMatchObject({ left: 30, day_used: 0, week_used: 0, coins: 2 }); expect(await me(A)).toMatchObject({ coins: 2, used: 1 });
    await como(B, "select public.ai_spend('message') r"); expect(await erro(reset(B))).toMatch(/no_coins/); expect((await como<{ left: number }>(B, "select public.ai_credits() r")).left, "sem moeda nada muda").toBe(25); expect(await erro(como(null, "select public.credits_reset() r"))).toBeTruthy();
  });
});
