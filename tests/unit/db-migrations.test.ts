/**
 * Etapa 15 — aplica TODAS as migrações em um Postgres real (PGlite, Postgres 17 em WASM) e testa RLS, grants, restrições e triggers.
 * O esquema `auth` e os papéis `anon`/`authenticated` imitam o mínimo do Supabase (tests/db/supabase-shim.sql).
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const MIG = path.join(process.cwd(), "supabase/migrations");
let db: PGlite;
const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";

async function as<T>(uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${uid ? "authenticated" : "anon"}`);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid ?? ""]);
  try { return await fn(); } finally { await db.exec("reset role"); }
}
const plan = (u: string, p: "pro" | "max") => db.query("insert into public.subscriptions (user_id, plan_id, status, provider, current_period_end) values ($1, $2, 'active', 'stripe', now() + interval '30 days') on conflict (user_id) do update set plan_id = excluded.plan_id, status = excluded.status, current_period_end = excluded.current_period_end", [u, p]);
const fails = async (p: Promise<unknown>) => { try { await p; return false; } catch { return true; } };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(path.join(process.cwd(), "tests/db/supabase-shim.sql"), "utf8"));
  for (const f of readdirSync(MIG).filter((f) => f.endsWith(".sql")).sort()) await db.exec(readFileSync(path.join(MIG, f), "utf8"));
  await db.query(`insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values ($1,'a@t.com','h1',$3), ($2,'b@t.com','h2',$4)`,
    [A, B, JSON.stringify({ name: "Ana", phone: "+5511912345678" }), JSON.stringify({ name: "Bruno", phone: "123" })]);
}, 60_000);

describe("migrações em Postgres real", () => {
  it("todas aplicam em ordem e as tabelas têm RLS ligada", async () => {
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(`select relname, relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r' order by 1`);
    expect(r.rows.map((x) => x.relname)).toEqual(["academy_achievements", "academy_certificates", "academy_lab_attempts", "academy_lab_challenges", "academy_lab_keys", "academy_lesson_drafts", "academy_lesson_progress", "academy_lessons", "academy_meta", "academy_modules", "academy_questions", "academy_quiz_attempts", "academy_resources", "academy_user_progress", "action_log", "admin_audit_logs", "ai24_runs", "ai24_state", "ai24_trades", "ai_calls", "ai_conversations", "ai_examples", "ai_knowledge", "ai_knowledge_chunks", "ai_messages", "ai_requests", "ai_settings", "ai_usage", "app_admins", "app_downloads", "app_releases", "auto_choices", "auto_signals", "bot_accounts", "bot_equity", "bot_events", "bot_positions", "bot_state", "broker_connections", "broker_orders", "broker_watch", "call_signals", "cancel_feedback", "claude_spends", "community_blocks", "community_code_tries", "community_days", "community_friends", "community_images", "community_members", "community_messages", "community_people", "community_person_reports", "community_photos", "community_reports", "community_results", "community_rooms", "community_trades", "demo_accounts", "demo_extra", "favorites", "finder_alerts", "finder_runs", "notifications", "payment_webhook_events", "pc_docs", "plan_grants", "price_alerts", "profiles", "push_subscriptions", "rate_hits", "referral_codes", "referrals", "reset_coins", "scalp_robots", "scalp_signals", "strategy_alerts", "subscription_events", "subscription_payments", "subscription_plans", "subscriptions", "trade_bot_events", "trade_bots", "user_2fa", "user_preferences", "vip_auto_trades", "vip_call_events", "vip_calls"]);
    expect(r.rows.every((x) => x.relrowsecurity)).toBe(true);
  });
  it("cadastro cria perfil (nome; telefone só em E.164) e notificação de boas-vindas", async () => {
    const p = await db.query<{ id: string; name: string; phone: string | null }>("select id, name, phone from public.profiles order by name");
    expect(p.rows).toEqual([{ id: A, name: "Ana", phone: "+5511912345678" }, { id: B, name: "Bruno", phone: null }]);
    const n = await db.query("select user_id, kind, category, target, read_at from public.notifications where kind='welcome' order by user_id");
    expect(n.rows).toEqual([{ user_id: A, kind: "welcome", category: "account", target: "/perfil", read_at: null }, { user_id: B, kind: "welcome", category: "account", target: "/perfil", read_at: null }]);
  });
  it("confirmação de e-mail e troca de senha geram notificações (e não repetem)", async () => {
    await db.query("update auth.users set email_confirmed_at = now() where id = $1", [A]);
    await db.query("update auth.users set email_confirmed_at = now() where id = $1", [A]);
    await db.query("update auth.users set encrypted_password = 'h1b' where id = $1", [A]);
    await db.query("update auth.users set raw_user_meta_data = '{}' where id = $1", [A]);
    const k = await db.query<{ kind: string }>("select kind from public.notifications where user_id = $1 order by created_at, kind", [A]);
    expect(k.rows.map((x) => x.kind).sort()).toEqual(["email_confirmed", "password_changed", "welcome"]);
  });
});

describe("RLS: cada usuário só acessa os próprios dados", () => {
  it("perfis: lê/edita só o próprio", async () => {
    await as(A, async () => {
      expect((await db.query("select id from public.profiles")).rows).toEqual([{ id: A }]);
      const u = await db.query("update public.profiles set name = 'X' where id = $1", [B]); expect(u.affectedRows).toBe(0);
      await db.query("update public.profiles set name = 'Ana Maria' where id = $1", [A]);
    });
    expect((await db.query("select name from public.profiles where id=$1", [B])).rows).toEqual([{ name: "Bruno" }]);
  });
  it("favoritos: insere só para si, sem duplicata, apaga só os próprios", async () => {
    await as(A, async () => {
      await db.query("insert into public.favorites (user_id, item_type, item_id) values ($1,'asset','bitcoin')", [A]);
      expect(await fails(db.query("insert into public.favorites (user_id, item_type, item_id) values ($1,'asset','bitcoin')", [A]))).toBe(true);
      expect(await fails(db.query("insert into public.favorites (user_id, item_type, item_id) values ($1,'asset','eth')", [B]))).toBe(true);
    });
    await as(B, async () => {
      await db.query("insert into public.favorites (user_id, item_type, item_id) values ($1,'asset','bitcoin')", [B]);
      expect((await db.query("select user_id from public.favorites")).rows).toEqual([{ user_id: B }]);
      expect((await db.query("delete from public.favorites where user_id = $1", [A])).affectedRows).toBe(0);
    });
    expect((await db.query("select count(*)::int c from public.favorites")).rows[0]).toEqual({ c: 2 });
  });
  it("preferências: categorias de notificação restritas e isoladas", async () => {
    await as(A, async () => {
      await db.query("insert into public.user_preferences (user_id, notification_categories) values ($1, array['market','account']) on conflict (user_id) do update set notification_categories = excluded.notification_categories", [A]);
      expect(await fails(db.query("update public.user_preferences set notification_categories = array['sinais'] where user_id = $1", [A]))).toBe(true);
    });
    await as(B, async () => { expect((await db.query("select * from public.user_preferences where user_id=$1", [A])).rows).toEqual([]); });
  });
  it("notificações: lê só as próprias, só altera read_at, não cria nem apaga", async () => {
    await as(B, async () => {
      const r = await db.query<{ user_id: string }>("select user_id from public.notifications"); expect(r.rows.every((x) => x.user_id === B) && r.rows.length === 1).toBe(true);
      expect((await db.query("update public.notifications set read_at = now() where user_id = $1", [A])).affectedRows).toBe(0);
      await db.query("update public.notifications set read_at = now() where user_id = $1", [B]);
      expect(await fails(db.query("update public.notifications set title = 'hack' where user_id = $1", [B]))).toBe(true);
      expect(await fails(db.query("update public.notifications set user_id = $1 where user_id = $2", [A, B]))).toBe(true);
      expect(await fails(db.query("insert into public.notifications (user_id, kind, category) values ($1,'x','market')", [B]))).toBe(true);
      expect(await fails(db.query("delete from public.notifications where user_id = $1", [B]))).toBe(true);
      expect(await fails(db.query("truncate public.notifications"))).toBe(true);
      expect(await fails(db.query("truncate public.favorites"))).toBe(true);
    });
    expect((await db.query("select count(*)::int c from public.notifications where user_id=$1 and read_at is null", [A])).rows[0]).toEqual({ c: 3 });
  });
  it("visitante (anon) não tem acesso às tabelas privadas", async () => {
    await as(null, async () => {
      for (const t of ["profiles", "favorites", "user_preferences", "notifications"]) expect(await fails(db.query(`select * from public.${t}`)), t).toBe(true);
    });
  });
  it("destino de notificação só aceita caminho interno; categoria é restrita", async () => {
    expect(await fails(db.query("insert into public.notifications (user_id, kind, category, target) values ($1,'x','account','https://evil.com')", [A]))).toBe(true);
    expect(await fails(db.query("insert into public.notifications (user_id, kind, category, target) values ($1,'x','account','//evil.com')", [A]))).toBe(true);
    expect(await fails(db.query("insert into public.notifications (user_id, kind, category) values ($1,'x','signals')", [A]))).toBe(true);
  });
  it("excluir o usuário remove os dados dele em cascata", async () => {
    await db.query("delete from auth.users where id = $1", [B]);
    for (const t of ["profiles", "favorites", "user_preferences", "notifications"]) {
      const col = t === "profiles" ? "id" : "user_id";
      expect((await db.query(`select count(*)::int c from public.${t} where ${col} = $1`, [B])).rows[0], t).toEqual({ c: 0 });
    }
  });
});

describe("Etapa 1 — planos, assinaturas e cota da IA (Postgres real)", () => {
  const C = "33333333-3333-4333-8333-333333333333", D = "44444444-4444-4444-8444-444444444444";
  type Cr = { allowed?: boolean; plan: string; day_used: number; day_left: number; week_used: number; week_left: number | null; left: number };
  const spend = (uid: string, kind = "message") => as(uid, async () => (await db.query<{ r: Cr }>("select public.ai_spend($1) r", [kind])).rows[0].r), credits = (uid: string) => as(uid, async () => (await db.query<{ r: Cr }>("select public.ai_credits() r")).rows[0].r);
  beforeAll(async () => {
    await db.query("insert into auth.users (id, email) values ($1,'c@t.com'), ($2,'d@t.com')", [C, D]);
  });
  it("catálogo: FREE 30 por dia, PRO 300/dia e 1.200/semana, MAX 500/dia e 2.500/semana", async () => {
    const r = await db.query("select id, price_cents, credits_day d, credits_week w from public.subscription_plans order by sort");
    expect(r.rows).toEqual([{ id: "free", price_cents: 0, d: 50, w: null }, { id: "pro", price_cents: 3990, d: 400, w: 1600 }, { id: "max", price_cents: 7990, d: 800, w: 4000 }]);
  });
  it("toda conta nova nasce com assinatura FREE", async () => {
    const r = await db.query<{ plan_id: string; status: string }>("select plan_id, status from public.subscriptions where user_id = $1", [C]);
    expect(r.rows).toEqual([{ plan_id: "free", status: "none" }]);
  });
  it("FREE: 50 créditos dão 5 mensagens; a 6ª é bloqueada no banco", async () => {
    const r = []; for (let i = 0; i < 6; i++) r.push(await spend(C));
    expect(r.map((x) => x.allowed)).toEqual([true, true, true, true, true, false]); expect(r[4]).toMatchObject({ plan: "free", day_used: 50, left: 0, week_left: null }); expect(r[5]).toMatchObject({ day_used: 50, left: 0 });
    expect((await db.query("select messages_used from public.ai_usage where user_id = $1", [C])).rows[0]).toEqual({ messages_used: 5 });
  });
  it("o cliente não consegue zerar/alterar o contador, nem se dar um plano", async () => {
    await as(C, async () => {
      expect(await fails(db.query("update public.ai_usage set messages_used = 0 where user_id = $1", [C]))).toBe(true);
      expect(await fails(db.query("delete from public.ai_usage where user_id = $1", [C]))).toBe(true);
      expect(await fails(db.query("update public.subscriptions set plan_id = 'max', status = 'active' where user_id = $1", [C]))).toBe(true);
      expect(await fails(db.query("insert into public.subscription_payments (user_id, provider, provider_invoice_id, amount_cents, currency, status) values ($1,'stripe','in_x',5000,'brl','paid')", [C]))).toBe(true);
      expect(await fails(db.query("select public.current_plan($1)", [C]))).toBe(true);
    });
  });
  it("cada usuário só vê a própria assinatura, pagamentos e uso", async () => {
    await spend(D);
    await as(D, async () => {
      expect((await db.query("select user_id from public.subscriptions")).rows).toEqual([{ user_id: D }]);
      expect((await db.query("select user_id from public.ai_usage")).rows).toEqual([{ user_id: D }]);
      expect(await fails(db.query("select * from public.payment_webhook_events"))).toBe(true);
      expect(await fails(db.query("select * from public.admin_audit_logs"))).toBe(true);
    });
    await as(null, async () => { expect(await fails(db.query("select public.ai_spend('message')"))).toBe(true); expect(await fails(db.query("select public.ai_credits()"))).toBe(true); });
  });
  it("PRO pago e no período tem 400; ao vencer volta ao FREE e o bloqueio retorna", async () => {
    await db.query("update public.subscriptions set plan_id='pro', status='active', provider='stripe', current_period_end = now() + interval '30 days' where user_id = $1", [C]);
    expect(await spend(C)).toMatchObject({ allowed: true, plan: "pro", day_used: 60, day_left: 340, week_left: 1540, left: 340 });
    await db.query("update public.subscriptions set current_period_end = now() - interval '1 minute' where user_id = $1", [C]);
    expect((await spend(C)).allowed).toBe(false);
  });
  it("mensagem 10, análise 30 e robô 50 saem do mesmo saldo; nunca passa do limite; tipo inventado é recusado", async () => {
    const set = (d: number, w: number) => db.query("update public.ai_usage set day_credits = $2, week_credits = $3 where user_id = $1", [C, d, w]);
    await set(0, 0); expect(await spend(C)).toMatchObject({ allowed: true, left: 40 }); expect(await spend(C, "bot"), "faltam 10 para o robô").toMatchObject({ allowed: false, left: 40 });
    expect(await spend(C, "analysis")).toMatchObject({ allowed: true, left: 10 }); expect(await spend(C, "analysis"), "faltam 20 para a análise").toMatchObject({ allowed: false, left: 10 }); expect(await spend(C)).toMatchObject({ allowed: true, left: 0 });
    for (const k of ["", "gratis"]) expect(await fails(spend(C, k))).toBe(true); expect(await fails(as(C, () => db.query("select public.ai_spend(null)")))).toBe(true);
  });
  it("administrador desconta como o cliente, mas nunca fica sem saldo", async () => {
    await db.query("insert into public.app_admins (user_id) values ($1)", [D]); await db.query("update public.subscriptions set plan_id='max', status='active', provider='stripe', current_period_end = now() + interval '30 days' where user_id = $1", [D]); await db.query("update public.ai_usage set day_credits = 0, week_credits = 0 where user_id = $1", [D]);
    expect(await spend(D, "analysis")).toMatchObject({ allowed: true, left: 770 }); for (let i = 0; i < 40; i++) { const x = await spend(D, "bot") as { allowed: boolean; left: number }; expect(x.allowed).toBe(true); expect(x.left).toBeGreaterThanOrEqual(50); }
    await db.query("delete from public.app_admins where user_id = $1", [D]); await db.query("update public.subscriptions set plan_id='free', status='none', provider=null, current_period_end = null where user_id = $1", [D]);
  });
  it("teto da semana vale mesmo com saldo no dia; dia e semana viram sozinhos", async () => {
    await db.query("update public.subscriptions set plan_id='pro', status='active', current_period_end = now() + interval '30 days' where user_id = $1", [C]);
    await db.query("update public.ai_usage set day_credits = 390, week_credits = 1590 where user_id = $1", [C]);
    expect(await spend(C, "analysis")).toMatchObject({ allowed: false, left: 10 }); expect(await spend(C)).toMatchObject({ allowed: true, left: 0, week_left: 0 });
    await db.query("update public.ai_usage set day = day - 1 where user_id = $1", [C]); expect(await credits(C), "dia novo, semana cheia").toMatchObject({ day_used: 0, day_left: 400, week_left: 0, left: 0 }); expect((await spend(C)).allowed).toBe(false);
    await db.query("update public.ai_usage set week = week - 7 where user_id = $1", [C]); expect(await credits(C)).toMatchObject({ day_left: 400, week_used: 0, week_left: 1600, left: 400 }); expect(await spend(C, "analysis")).toMatchObject({ allowed: true, day_used: 30, week_used: 30 });
    expect((await db.query<{ d: number }>("select extract(isodow from public._br_week())::int d")).rows[0].d, "semana começa na segunda").toBe(1);
    await db.query("update public.subscriptions set plan_id='max' where user_id = $1", [C]); expect(await credits(C)).toMatchObject({ plan: "max", day_left: 770, week_left: 3970 }); expect(await spend(C, "bot")).toMatchObject({ allowed: true, day_used: 80 });
    expect(await fails(as(C, () => db.query("select public._ai_usage_today($1)", [C])))).toBe(true); expect(await fails(as(C, () => db.query("select public._ai_credits_view($1, 0, 0)", [C])))).toBe(true); expect(await fails(as(C, () => db.query("update public.ai_usage set day_credits = 0")))).toBe(true);
  });
  it("status sem pagamento (incomplete/canceled/unpaid) não libera recurso; past_due mantém até o fim do período pago", async () => {
    for (const [st, plan] of [["incomplete", "free"], ["canceled", "free"], ["unpaid", "free"], ["past_due", "max"], ["trialing", "max"]] as const) {
      await db.query("update public.subscriptions set plan_id='max', status=$2, current_period_end = now() + interval '5 days' where user_id = $1", [D, st]);
      expect((await db.query<{ p: string }>("select public.current_plan($1) p", [D])).rows[0].p, st).toBe(plan);
    }
  });
  it("administrador: só o servidor concede; usuário comum não se promove", async () => {
    await as(D, async () => { expect(await fails(db.query("insert into public.app_admins (user_id) values ($1)", [D]))).toBe(true); });
    expect((await db.query<{ a: boolean }>("select public.is_admin($1) a", [D])).rows[0].a).toBe(false);
    await db.query("insert into public.app_admins (user_id) values ($1)", [D]);
    expect((await db.query<{ a: boolean }>("select public.is_admin($1) a", [D])).rows[0].a).toBe(true);
  });
});

describe("Etapa 1 — escrita de cobrança protegida por segredo de servidor", () => {
  const S = "s".repeat(40), U = "55555555-5555-4555-8555-555555555555";
  const sync = (secret: string, plan = "pro", status = "active", end = "now() + interval '30 days'") =>
    db.query(`select public.billing_sync_subscription($1, $2, $3, $4, 'stripe', 'cus_1', 'sub_1', now(), now(), ${end}, false, null, 'teste')`, [secret, U, plan, status]);
  beforeAll(async () => {
    await db.query("insert into auth.users (id, email) values ($1, 'u@t.com')", [U]);
    await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex'))", [S]);
  });
  it("sem o segredo (ou com segredo errado/curto) nada é alterado — nem pelo usuário, nem por visitante", async () => {
    for (const bad of ["", "x", "s".repeat(39), "t".repeat(40)]) expect(await fails(sync(bad)), bad).toBe(true);
    await as(U, async () => { expect(await fails(sync("t".repeat(40)))).toBe(true); });
    await as(null, async () => { expect(await fails(sync("t".repeat(40)))).toBe(true); expect(await fails(db.query("select * from billing_private.settings"))).toBe(true); });
    expect((await db.query<{ p: string }>("select public.current_plan($1) p", [U])).rows[0].p).toBe("free");
  });
  it("com o segredo: assinatura sincronizada libera o plano e registra o histórico de mudança", async () => {
    await as(null, async () => { await sync(S, "max"); });
    expect((await db.query<{ p: string }>("select public.current_plan($1) p", [U])).rows[0].p).toBe("max");
    await sync(S, "pro");
    const ev = await db.query("select from_plan, to_plan, to_status from public.subscription_events where user_id = $1 order by created_at", [U]);
    expect(ev.rows).toEqual([{ from_plan: "free", to_plan: "max", to_status: "active" }, { from_plan: "max", to_plan: "pro", to_status: "active" }]);
    expect((await db.query("select public.billing_user_by_customer($1, 'cus_1') u", [S])).rows[0]).toEqual({ u: U });
  });
  it("evento do provedor processado uma única vez (idempotência) e liberável para nova tentativa", async () => {
    const claim = async () => (await db.query<{ c: boolean }>("select public.billing_claim_event($1, 'evt_1', 'stripe', 'invoice.paid') c", [S])).rows[0].c;
    expect([await claim(), await claim()]).toEqual([true, false]);
    await db.query("select public.billing_release_event($1, 'evt_1')", [S]); expect(await claim()).toBe(true);
  });
  it("pagamentos: pago → reembolsado; reembolso não é sobrescrito por reenvio do evento de pagamento", async () => {
    const pay = () => db.query("select public.billing_record_payment($1, $2, 'stripe', 'in_1', 'pro', 3000, 'BRL', 'paid', 'https://pay.stripe.com/i/1', now(), now() + interval '1 month', now())", [S, U]);
    await pay(); await db.query("select public.billing_mark_refund($1, 'in_1', true)", [S]); await pay();
    expect((await db.query("select status, amount_cents, currency, invoice_url from public.subscription_payments where provider_invoice_id = 'in_1'")).rows[0]).toEqual({ status: "refunded", amount_cents: 3000, currency: "brl", invoice_url: "https://pay.stripe.com/i/1" });
    await as(U, async () => { expect((await db.query("select provider_invoice_id from public.subscription_payments")).rows).toEqual([{ provider_invoice_id: "in_1" }]); });
  });
  it("cancelamento: status canceled devolve ao FREE", async () => {
    await sync(S, "pro", "canceled");
    expect((await db.query<{ p: string }>("select public.current_plan($1) p", [U])).rows[0].p).toBe("free");
  });
});

describe("Etapa 2 — conversas da TRADEON AI (Postgres real)", () => {
  const S = "s".repeat(40), C = "66666666-6666-4666-8666-666666666666", D = "77777777-7777-4777-8777-777777777777";
  beforeAll(async () => { await db.query("insert into auth.users (id, email) values ($1, 'c@t.com'), ($2, 'd@t.com')", [C, D]); });
  it("usuário cria conversa e mensagens próprias; outro usuário não lê nem escreve nelas", async () => {
    const conv = await as(C, async () => (await db.query<{ id: string }>("insert into public.ai_conversations (title) values ('BTC hoje') returning id")).rows[0].id);
    await as(C, async () => { await db.query("insert into public.ai_messages (conversation_id, role, content) values ($1, 'user', 'Analise BTC'), ($1, 'assistant', 'ok')", [conv]); });
    await as(D, async () => {
      expect((await db.query("select * from public.ai_conversations")).rows).toEqual([]);
      expect((await db.query("select * from public.ai_messages")).rows).toEqual([]);
      expect(await fails(db.query("insert into public.ai_messages (conversation_id, role, content) values ($1, 'user', 'invasão')", [conv]))).toBe(true);
      expect(await fails(db.query("insert into public.ai_messages (conversation_id, user_id, role, content) values ($1, $2, 'user', 'x')", [conv, C]))).toBe(true);
      await db.query("delete from public.ai_conversations where id = $1", [conv]);
    });
    await as(C, async () => {
      expect((await db.query("select role from public.ai_messages order by created_at, role desc")).rows.length).toBe(2);
      expect(await fails(db.query("update public.ai_messages set content = 'adulterado'"))).toBe(true);
      await db.query("update public.ai_messages set saved = true where role = 'assistant'");
      expect((await db.query<{ n: number }>("select count(*)::int n from public.ai_messages where saved")).rows[0].n).toBe(1);
      expect(await fails(db.query("insert into public.ai_messages (conversation_id, role, content) values ($1, 'system', 'x')", [conv]))).toBe(true);
      await db.query("delete from public.ai_conversations where id = $1", [conv]);
      expect((await db.query("select * from public.ai_messages")).rows).toEqual([]);
    });
    await as(null, async () => { expect(await fails(db.query("select * from public.ai_conversations"))).toBe(true); });
  });
  it("devolução de créditos e log de uso só com o segredo do servidor", async () => {
    await as(C, async () => { await db.query("select public.ai_spend('message')"); await db.query("select public.ai_spend('message')"); });
    await as(C, async () => {
      expect(await fails(db.query("select public.ai_refund($1, 'message')", ["t".repeat(40)]))).toBe(true);
      await db.query("select public.ai_refund($1, 'message')", [S]);
      expect((await db.query<{ r: { day_used: number; week_used: number } }>("select public.ai_credits() r")).rows[0].r).toMatchObject({ day_used: 10, week_used: 10 });
      expect(await fails(db.query("select public.ai_log_request($1, 'openai', 'm', 1, 2, '{snapshot}', 'ok', null, 10)", ["t".repeat(40)]))).toBe(true);
      await db.query("select public.ai_log_request($1, 'openai', 'gpt', 10, 20, '{get_asset_indicators}', 'ok', null, 900)", [S]);
      expect(await fails(db.query("select * from public.ai_requests"))).toBe(true);
    });
    expect((await db.query("select user_id, provider, tools, status from public.ai_requests")).rows).toEqual([{ user_id: C, provider: "openai", tools: ["get_asset_indicators"], status: "ok" }]);
  });
});

describe("Etapa 3 — Calls VIP e funções administrativas (Postgres real)", () => {
  const ADM = "88888888-8888-4888-8888-888888888888", PRO = "99999999-9999-4999-8999-999999999999", FREE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", TOP = "abababab-abab-4bab-8bab-abababababab", S = "s".repeat(40);
  const call = { market: "crypto_futures", symbol: "btc/usdt", direction: "long", entry: "95000", stop: "93000", tp1: "96000", tp2: "97000", tp3: "98000", tp4: "100000", leverage: "10", notes: "teste", analyst: "Fulano (CNPI 0000)" };
  const id = async (q: Promise<{ rows: { id: string }[] }>) => (await q).rows[0].id;
  beforeAll(async () => {
    await db.query("insert into auth.users (id, email) values ($1, 'adm@t.com'), ($2, 'pro@t.com'), ($3, 'free@t.com'), ($4, 'top@t.com')", [ADM, PRO, FREE, TOP]); await db.query("insert into public.plan_grants (user_id, plan_id) values ($1, 'max')", [TOP]);
    await db.query("insert into public.app_admins (user_id) values ($1)", [ADM]);
    await db.query(`select public.billing_sync_subscription($1, $2, 'pro', 'active', 'stripe', 'cus_p', 'sub_p', now(), now(), now() + interval '30 days', false, null, 'teste')`, [S, PRO]);
  });
  it("só administrador cria/publica; níveis inválidos são rejeitados", async () => {
    await as(PRO, async () => { expect(await fails(db.query("select public.admin_create_call($1::jsonb)", [JSON.stringify(call)]))).toBe(true); });
    await as(PRO, async () => { expect(await fails(db.query("insert into public.vip_calls (market, symbol, direction, entry, stop, tp1) values ('crypto_spot','BTC','long',1,0.5,2)"))).toBe(true); });
    await as(ADM, async () => {
      expect(await fails(db.query("select public.admin_create_call($1::jsonb) id", [JSON.stringify({ ...call, stop: "96500" })]))).toBe(true);           // stop acima da entrada em LONG
      expect(await fails(db.query("select public.admin_create_call($1::jsonb) id", [JSON.stringify({ ...call, tp2: "95500" })]))).toBe(true);           // TP2 abaixo do TP1
      expect(await fails(db.query("select public.admin_create_call($1::jsonb) id", [JSON.stringify({ ...call, market: "crypto_spot" })]))).toBe(true); // alavancagem fora de futuros/forex
      expect(await fails(db.query("select public.admin_create_call($1::jsonb) id", [JSON.stringify({ ...call, direction: "short" })]))).toBe(true);     // SHORT com níveis de LONG
    });
  });
  it("rascunho invisível; publicação avisa e aparece só para o MAX; o PRO vê depois de encerrada e registra auditoria", async () => {
    const cid = await as(ADM, () => id(db.query<{ id: string }>("select public.admin_create_call($1::jsonb) id", [JSON.stringify(call)])));
    await as(PRO, async () => { expect((await db.query("select * from public.vip_calls")).rows).toEqual([]); });
    await as(ADM, async () => { await db.query("select public.admin_publish_call($1)", [cid]); });
    await as(PRO, async () => { expect((await db.query("select * from public.vip_calls")).rows, "PRO não vê call aberta").toEqual([]); expect((await db.query("select * from public.vip_call_events")).rows).toEqual([]); expect((await db.query("select * from public.notifications where kind = 'vip_call'")).rows).toEqual([]); });
    await as(TOP, async () => {
      const r = await db.query<{ symbol: string; status: string; leverage: string }>("select symbol, status, leverage::text from public.vip_calls");
      expect(r.rows).toEqual([{ symbol: "BTC/USDT", status: "active", leverage: "10" }]);
      expect((await db.query<{ type: string }>("select type from public.vip_call_events")).rows.map((x) => x.type)).toEqual(["published"]);
      const n = await db.query<{ title: string; target: string }>("select title, target from public.notifications where kind = 'vip_call'"); expect(n.rows).toEqual([{ title: "Nova call: LONG BTC/USDT", target: `/calls/${cid}` }]);
    });
    await as(FREE, async () => { expect((await db.query("select * from public.vip_calls")).rows).toEqual([]); expect((await db.query("select * from public.notifications where kind = 'vip_call'")).rows).toEqual([]); });
    const a = await db.query<{ action: string }>("select action from public.admin_audit_logs where target_id = $1 order by created_at", [cid]);
    expect(a.rows.map((x) => x.action)).toEqual(["vip_call.create", "vip_call.publish"]);
    await as(ADM, async () => {
      expect(await fails(db.query("select public.admin_hit_target($1, 2::smallint)", [cid]))).toBe(true);                                  // fora de ordem
      await db.query("select public.admin_hit_target($1, 1::smallint)", [cid]); await db.query("select public.admin_hit_target($1, 2::smallint, 97100)", [cid]);
      await db.query("select public.admin_close_call($1, 'targets', null, 0.1)", [cid]);
    });
    const c = await db.query<{ status: string; exit_price: string; gross_result_pct: string; net_result_pct: string; targets_hit: number }>("select status, exit_price::text, gross_result_pct::text, net_result_pct::text, targets_hit from public.vip_calls where id = $1", [cid]);
    // saída padrão = TP2 (97000): (97000-95000)/95000 = 2,1053% × 10x = 21,0526%; líquido (2,1053 − 0,1) × 10 = 20,0526%
    expect(c.rows[0]).toEqual({ status: "closed", exit_price: "97000", gross_result_pct: "21.0526", net_result_pct: "20.0526", targets_hit: 2 });
    await as(PRO, async () => { expect((await db.query("select status from public.vip_calls")).rows).toEqual([{ status: "closed" }]); expect((await db.query("select * from public.vip_call_events")).rows.length).toBeGreaterThan(1); });
    await as(FREE, async () => { expect((await db.query("select * from public.vip_calls")).rows).toEqual([]); expect((await db.query("select * from public.vip_call_events")).rows).toEqual([]); });
    await as(ADM, async () => { expect(await fails(db.query("select public.admin_update_call($1, $2::jsonb)", [cid, JSON.stringify(call)]))).toBe(true); });   // encerrada não é editável
  });
  it("SHORT com stop: resultado negativo; cancelamento; manual exige preço de saída", async () => {
    const s = { ...call, direction: "short", entry: "3000", stop: "3100", tp1: "2900", tp2: "", tp3: "", tp4: "", leverage: "" , market: "crypto_spot", symbol: "ETH/USDT" };
    const cid = await as(ADM, () => id(db.query<{ id: string }>("select public.admin_create_call($1::jsonb, true) id", [JSON.stringify(s)])));
    await as(ADM, async () => { expect(await fails(db.query("select public.admin_close_call($1, 'manual')", [cid]))).toBe(true); await db.query("select public.admin_close_call($1, 'stop')", [cid]); });
    const r = await db.query<{ g: string; n: string | null; stop_hit: boolean }>("select gross_result_pct::text g, net_result_pct::text n, stop_hit from public.vip_calls where id = $1", [cid]);
    expect(r.rows[0]).toEqual({ g: "-3.3333", n: null, stop_hit: true });
    const c2 = await as(ADM, () => id(db.query<{ id: string }>("select public.admin_create_call($1::jsonb, true) id", [JSON.stringify(s)])));
    await as(ADM, async () => { await db.query("select public.admin_cancel_call($1, 'condição invalidada')", [c2]); expect(await fails(db.query("select public.admin_publish_call($1)", [c2]))).toBe(true); });
  });
  it("painel admin: visão geral, usuários e gestão de administradores só para admin", async () => {
    await as(PRO, async () => { for (const q of ["select public.admin_overview()", "select * from public.admin_list_users()", `select public.admin_set_admin('${PRO}', true)`, "select * from public.admin_audit()"]) expect(await fails(db.query(q)), q).toBe(true); });
    await as(ADM, async () => {
      const o = (await db.query<{ o: { mrr_cents: number; users: number; calls: Record<string, number> } }>("select public.admin_overview() o")).rows[0].o;
      expect(o.mrr_cents).toBeGreaterThanOrEqual(3000); expect(o.users).toBeGreaterThanOrEqual(3); expect(o.calls.closed).toBe(2);
      const u = await db.query<{ email: string; plan: string; is_admin: boolean }>("select email, plan, is_admin from public.admin_list_users('pro@')"); expect(u.rows).toEqual([{ email: "pro@t.com", plan: "pro", is_admin: false }]);
      await db.query("select public.admin_set_admin($1, true)", [PRO]); expect(await fails(db.query("select public.admin_set_admin($1, false)", [ADM]))).toBe(true);
    });
    await as(PRO, async () => { expect((await db.query<{ a: boolean }>("select public.am_admin() a")).rows[0].a).toBe(true); });
    await as(FREE, async () => { expect((await db.query<{ a: boolean; p: string }>("select public.am_admin() a, public.my_plan() p")).rows[0]).toEqual({ a: false, p: "free" }); });
  });
});

describe("Treino da IA (instruções, base de conhecimento, exemplos)", () => {
  const ADM = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", USR = "cccccccc-cccc-4ccc-8ccc-cccccccccccc", S = "s".repeat(40);
  beforeAll(async () => { await db.query("insert into auth.users (id, email) values ($1, 'kbadm@t.com'), ($2, 'kbusr@t.com')", [ADM, USR]); await db.query("insert into public.app_admins (user_id) values ($1)", [ADM]); });
  it("admin cadastra; usuário comum não lê nem escreve; busca em português encontra o trecho certo", async () => {
    await as(ADM, async () => {
      await db.query("select public.admin_ai_set_instructions('Sempre cite a gestão de risco.')");
      await db.query("select public.admin_ai_add_doc('Gestão de risco', 'manual interno', array['O risco por operação deve ficar entre 0,5% e 1% do capital.', 'Wyckoff: fases de acumulação, markup, distribuição e markdown.'])");
      await db.query("select public.admin_ai_add_example('O que é stop?', 'Stop é o nível que invalida a operação.')");
      const p = await db.query<{ title: string }>("select title from public.admin_ai_kb_preview('qual o risco ideal por operação?')"); expect(p.rows[0].title).toBe("Gestão de risco");
    });
    await as(USR, async () => {
      for (const q of ["select * from public.ai_knowledge_chunks", "select * from public.ai_settings", "select public.admin_ai_training()", "select public.admin_ai_set_instructions('x')", `select * from public.ai_kb_search('${"t".repeat(40)}', 'risco')`])
        expect(await fails(db.query(q)), q).toBe(true);
      const r = await db.query<{ content: string }>("select content from public.ai_kb_search($1, 'riscos nas operações', 3)", [S]);
      expect(r.rows[0].content).toMatch(/0,5% e 1%/);                                   // stemming: "riscos/operações" acha "risco/operação"
      expect((await db.query("select * from public.ai_kb_search($1, 'acumulação wyckoff', 3)", [S])).rows.length).toBe(1);
      const c = (await db.query<{ c: { instructions: string; examples: unknown[]; docs: number } }>("select public.ai_training_config($1) c", [S])).rows[0].c;
      expect(c).toMatchObject({ instructions: "Sempre cite a gestão de risco.", docs: 1 }); expect(c.examples).toHaveLength(1);
    });
  });
  it("documento desativado sai da busca; exclusão remove os trechos; ações auditadas", async () => {
    const id = (await db.query<{ id: string }>("select id from public.ai_knowledge limit 1")).rows[0].id;
    await as(ADM, async () => { await db.query("select public.admin_ai_doc_set($1, false)", [id]); });
    expect((await db.query("select * from public.ai_kb_search($1, 'risco', 3)", [S])).rows).toEqual([]);
    await as(ADM, async () => { await db.query("select public.admin_ai_doc_set($1, null, true)", [id]); });
    expect((await db.query<{ n: number }>("select count(*)::int n from public.ai_knowledge_chunks")).rows[0].n).toBe(0);
    const a = await db.query<{ action: string }>("select action from public.admin_audit_logs where action like 'ai.%' order by created_at");
    expect(a.rows.map((x) => x.action)).toEqual(["ai.instructions", "ai.doc.add", "ai.example.add", "ai.doc.toggle", "ai.doc.delete"]);
  });
});

describe("Conexões com corretoras (Postgres real)", () => {
  const U1 = "dddddddd-dddd-4ddd-8ddd-dddddddddddd", U2 = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", S = "s".repeat(40);
  const save = (perm: object) => db.query<{ id: string }>("select public.broker_save($1, 'bybit', 'Principal', 'AbCd…wXyZ', 'v1:iv:tag:ct', 'v1:iv:tag:ct2', $2::jsonb, false, true) id", [S, JSON.stringify(perm)]);
  beforeAll(async () => { await db.query("insert into auth.users (id, email) values ($1, 'b1@t.com'), ($2, 'b2@t.com')", [U1, U2]); });
  it("salva só com o segredo do servidor, recusa chave com saque e não expõe o cifrado ao cliente", async () => {
    const id = await as(U1, async () => {
      expect(await fails(db.query("select public.broker_save($1, 'bybit', 'x', 'h', 'a', 'b', '{}'::jsonb, false, false)", ["t".repeat(40)]))).toBe(true);
      expect(await fails(save({ read: true, withdraw: true }))).toBe(true);
      expect(await fails(db.query("insert into public.broker_connections (user_id, exchange, key_hint, key_enc, secret_enc) values ($1, 'bybit', 'h', 'a', 'b')", [U1]))).toBe(true);
      const r = await save({ read: true, withdraw: false }); return r.rows[0].id;
    });
    await as(U1, async () => {
      expect(await fails(db.query("select key_enc from public.broker_connections"))).toBe(true);
      expect(await fails(db.query("select * from public.broker_connections"))).toBe(true);           // select * inclui colunas cifradas → negado
      expect((await db.query("select exchange, key_hint, status from public.broker_connections")).rows).toEqual([{ exchange: "bybit", key_hint: "AbCd…wXyZ", status: "active" }]);
      expect(await fails(db.query("update public.broker_connections set key_enc = 'x'"))).toBe(true);
      await db.query("update public.broker_connections set bots_allowed = true where id = $1", [id]);
      const c = await db.query<{ key_enc: string }>("select key_enc from public.broker_credentials($1, $2)", [S, id]); expect(c.rows[0].key_enc).toBe("v1:iv:tag:ct");
    });
    await as(U2, async () => {
      expect((await db.query("select id from public.broker_connections")).rows).toEqual([]);
      expect((await db.query("select * from public.broker_credentials($1, $2)", [S, id])).rows).toEqual([]);
      await db.query("delete from public.broker_connections where id = $1", [id]);
    });
    await as(U1, async () => {
      await db.query("select public.broker_mark($1, $2, 'invalid', null, 'invalid_key')", [S, id]);
      expect((await db.query("select status, bots_allowed, last_error from public.broker_connections")).rows).toEqual([{ status: "invalid", bots_allowed: false, last_error: "invalid_key" }]);
      await db.query("delete from public.broker_connections where id = $1", [id]); expect((await db.query("select id from public.broker_connections")).rows).toEqual([]);
    });
  });
});

describe("Envio de ordens às corretoras (Postgres real)", () => {
  const U1 = "9a9a9a9a-9a9a-4a9a-8a9a-9a9a9a9a9a9a", U2 = "9b9b9b9b-9b9b-4b9b-8b9b-9b9b9b9b9b9b", S = "s".repeat(40);
  const cid = (n: number) => n.toString(16).padStart(32, "0");
  const begin = (conn: string, client: string, loss = 5, lev = 3) => db.query<{ id: string; existing: boolean; status: string }>(
    "select * from public.broker_order_begin($1, $2, $3, 'site', 'BTCUSDT', 'long', 'market', 0.01, null, 60000, 70000, $4, $5)", [S, conn, client, lev, loss]);
  let conn = "";
  beforeAll(async () => {
    await db.query("insert into auth.users (id, email) values ($1, 'o1@t.com'), ($2, 'o2@t.com')", [U1, U2]);
    conn = await as(U1, async () => (await db.query<{ id: string }>("select public.broker_save($1, 'bybit', '', 'TrAd…eKey', 'a', 'b', $2::jsonb, true, false, 'testnet') id", [S, JSON.stringify({ read: true, futuresTrade: true, withdraw: false })])).rows[0].id);
  });
  it("envio nasce desligado; só o dono liga, e só com permissão de negociação; o cliente não altera direto", async () => {
    await as(U1, async () => {
      expect((await db.query("select env, trading_enabled, max_order_risk_usd::float r, max_leverage from public.broker_connections")).rows).toEqual([{ env: "testnet", trading_enabled: false, r: 20, max_leverage: 10 }]);
      expect(await fails(begin(conn, cid(1)))).toBe(true);                                                  // desligado → recusa
      expect(await fails(db.query("update public.broker_connections set trading_enabled = true"))).toBe(true);
      expect(await fails(db.query("select public.broker_trading_set($1, true, 0, null, null)", [conn]))).toBe(true);   // risco inválido
      await db.query("select public.broker_trading_set($1, true, 10, 2, 5)", [conn]);
    });
    await as(U2, async () => { expect(await fails(db.query("select public.broker_trading_set($1, false, null, null, null)", [conn]))).toBe(true); });
  });
  it("limites do dono, idempotência, auditoria e isolamento", async () => {
    await as(U1, async () => {
      expect(await fails(begin(conn, cid(2), 10.5))).toBe(true);                     // acima do risco por ordem
      expect(await fails(begin(conn, cid(3), 5, 6))).toBe(true);                     // acima da alavancagem máxima
      const a = (await begin(conn, cid(4))).rows[0]; expect(a.existing).toBe(false); expect(a.status).toBe("pending");
      const again = (await begin(conn, cid(4))).rows[0]; expect(again).toMatchObject({ id: a.id, existing: true });   // mesma ordem, sem duplicar
      await db.query("select public.broker_order_update($1, $2, 'filled', 'ex-1', 60100, 0.01, 'attached', null)", [S, a.id]);
      await begin(conn, cid(5)); expect(await fails(begin(conn, cid(6)))).toBe(true);   // limite diário (2)
      expect(await fails(db.query("insert into public.broker_orders (user_id, exchange, env, source, client_order_id, symbol, side, order_type, qty, stop_loss, leverage, est_loss_usd) values ($1,'bybit','live','site',$2,'BTCUSDT','long','market',1,1,1,1)", [U1, cid(7)]))).toBe(true);
      expect(await fails(db.query("update public.broker_orders set status = 'filled'"))).toBe(true);
      expect((await db.query("select status, exchange_order_id, env from public.broker_orders where client_order_id = $1", [cid(4)])).rows).toEqual([{ status: "filled", exchange_order_id: "ex-1", env: "testnet" }]);
    });
    await as(U2, async () => {
      expect((await db.query("select id from public.broker_orders")).rows).toEqual([]);
      expect(await fails(begin(conn, cid(4)))).toBe(true);                           // ID de outra conta
    });
  });
  it("chave invalidada ou sem negociação desliga o envio; reconectar também", async () => {
    await as(U1, async () => {
      await db.query("select public.broker_mark($1, $2, 'active', $3::jsonb, null)", [S, conn, JSON.stringify({ read: true, futuresTrade: false, withdraw: false })]);
      expect((await db.query("select trading_enabled from public.broker_connections")).rows).toEqual([{ trading_enabled: false }]);
      await db.query("select public.broker_mark($1, $2, 'active', $3::jsonb, null)", [S, conn, JSON.stringify({ read: true, futuresTrade: true, withdraw: false })]);
      await db.query("select public.broker_trading_set($1, true, null, 50, null)", [conn]);
      await db.query("select public.broker_save($1, 'bybit', '', 'TrAd…eKey', 'c', 'd', $2::jsonb, true, false, 'testnet')", [S, JSON.stringify({ read: true, futuresTrade: true, withdraw: false })]);
      expect((await db.query("select trading_enabled from public.broker_connections")).rows).toEqual([{ trading_enabled: false }]);
    });
  });
});

describe("Plano concedido pelo administrador (cortesia, não pagamento)", () => {
  const ADM = "c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1", U = "c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2", P = "c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3", S = "s".repeat(40);
  beforeAll(async () => {
    await db.query("insert into auth.users (id, email) values ($1, 'gadm@t.com'), ($2, 'gu@t.com'), ($3, 'gpaid@t.com')", [ADM, U, P]);
    await db.query("insert into public.app_admins (user_id) values ($1)", [ADM]);
    await db.query(`select public.billing_sync_subscription($1, $2, 'pro', 'active', 'stripe', 'cus_g', 'sub_g', now(), now(), now() + interval '30 days', false, null, 'teste')`, [S, P]);
  });
  const plan = async (uid: string) => (await db.query<{ p: string }>("select public.current_plan($1) p", [uid])).rows[0].p;
  it("só admin concede; usuário não se dá plano nem escreve na tabela", async () => {
    await as(U, async () => {
      expect(await fails(db.query("select public.admin_set_plan($1, 'max')", [U]))).toBe(true);
      expect(await fails(db.query("insert into public.plan_grants (user_id, plan_id) values ($1, 'max')", [U]))).toBe(true);
    });
    expect(await plan(U)).toBe("free");
  });
  it("concede PRO/MAX com ou sem prazo, sem tocar em assinatura/pagamento; auditado", async () => {
    await as(ADM, async () => { await db.query("select public.admin_set_plan($1, 'max', 30, 'parceiro')", [U]); });
    expect(await plan(U)).toBe("max");
    await as(U, async () => {
      expect((await db.query<{ p: string }>("select public.my_plan() p")).rows[0].p).toBe("max");
      expect((await db.query("select plan_id from public.plan_grants")).rows).toEqual([{ plan_id: "max" }]);
      expect(await fails(db.query("select note from public.plan_grants"))).toBe(true);
    });
    expect((await db.query("select count(*)::int n from public.subscription_payments where user_id = $1", [U])).rows[0]).toEqual({ n: 0 });
    expect((await db.query("select plan_id, status from public.subscriptions where user_id = $1", [U])).rows).toEqual([{ plan_id: "free", status: "none" }]);
    const a = await db.query<{ action: string; details: { plan: string; days: number } }>("select action, details from public.admin_audit_logs where target_id = $1 order by created_at", [U]);
    expect(a.rows.map((x) => [x.action, x.details.plan, x.details.days])).toEqual([["plan.grant", "max", 30]]);
    await as(ADM, async () => {
      const r = await db.query<{ plan: string; grant_plan: string; grant_expires: string | null }>("select plan, grant_plan, grant_expires from public.admin_list_users('gu@')");
      expect(r.rows[0].plan).toBe("max"); expect(r.rows[0].grant_plan).toBe("max"); expect(r.rows[0].grant_expires).not.toBeNull();
      await db.query("select public.admin_set_plan($1, 'pro')", [U]);
    });
    expect(await plan(U)).toBe("pro");
    expect((await db.query("select expires_at from public.plan_grants where user_id = $1", [U])).rows).toEqual([{ expires_at: null }]);
  });
  it("concessão vencida não vale; FREE remove a cortesia mas não cancela assinatura paga; maior plano prevalece", async () => {
    await db.query("update public.plan_grants set expires_at = now() - interval '1 minute' where user_id = $1", [U]);
    expect(await plan(U)).toBe("free");
    await as(ADM, async () => {
      await db.query("select public.admin_set_plan($1, 'max')", [P]); expect((await db.query<{ plan: string }>("select plan from public.admin_list_users('gpaid@')")).rows[0].plan).toBe("max");
      await db.query("select public.admin_set_plan($1, 'free')", [P]);
      for (const q of ["select public.admin_set_plan($1, 'gold')", "select public.admin_set_plan($1, 'pro', 0)", "select public.admin_set_plan($1, 'pro', 99999)"]) expect(await fails(db.query(q, [P])), q).toBe(true);
      expect(await fails(db.query("select public.admin_set_plan('c9c9c9c9-c9c9-4c9c-8c9c-c9c9c9c9c9c9', 'pro')"))).toBe(true);
    });
    expect(await plan(P)).toBe("pro");
  });
});

describe("Achador de calls (Postgres real)", () => {
  const S = "s".repeat(40), PRO = "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1", FREE = "f2f2f2f2-f2f2-4f2f-8f2f-f2f2f2f2f2f2", ADM = "f3f3f3f3-f3f3-4f3f-8f3f-f3f3f3f3f3f3", OFF = "f4f4f4f4-f4f4-4f4f-8f4f-f4f4f4f4f4f4";
  const sig = (o: Record<string, unknown> = {}) => JSON.stringify({ symbol: "SOLUSDT", display: "SOL/USDT", side: "long", setup: "bos_pullback", htf_trend: "up", counter_trend: false,
    entry: 145.25, stop: 143.27, targets: [147.8, 153.7], rr: 4.27, risk_pct: 1.37, quality: 80, evidence: ["4h: alta", "15m: BOS"], confirm_at: "2026-11-20T11:47:00Z", ...o });
  const ins = (secret: string, o?: Record<string, unknown>) => db.query<{ id: string | null }>("select public.finder_insert($1, $2::jsonb) id", [secret, sig(o)]);
  beforeAll(async () => {
    await db.query("insert into auth.users (id, email) values ($1, 'fp@t.com'), ($2, 'ff@t.com'), ($3, 'fa@t.com'), ($4, 'fo@t.com')", [PRO, FREE, ADM, OFF]);
    await db.query("insert into public.app_admins (user_id) values ($1)", [ADM]);
    for (const u of [PRO, OFF]) await db.query(`select public.billing_sync_subscription($1, $2, 'pro', 'active', 'stripe', $3, $4, now(), now(), now() + interval '30 days', false, null, 'teste')`, [S, u, "cus_" + u.slice(0, 4), "sub_" + u.slice(0, 4)]);
  });
  it("só o servidor (segredo) grava; usuário não insere nem altera sinais", async () => {
    expect(await fails(ins("t".repeat(40)))).toBe(true);
    await as(PRO, async () => {
      expect(await fails(db.query("insert into public.call_signals (symbol, display, side, setup, htf_trend, entry, stop, targets, rr, risk_pct, quality, confirm_at) values ('XUSDT','X/USDT','long','bos_pullback','up',1,0.9,'{1.2}',2,1,80,now())"))).toBe(true);
      expect(await fails(db.query("select public.finder_state($1)", ["t".repeat(40)]))).toBe(true);
    });
  });
  it("alertas: cada um configura os seus; grava sinal e avisa no app só assinantes que pediram e acima da qualidade mínima", async () => {
    await as(PRO, async () => { await db.query("insert into public.finder_alerts (user_id, inapp, min_quality) values ($1, true, 60)", [PRO]); });
    await as(OFF, async () => { await db.query("insert into public.finder_alerts (user_id, inapp) values ($1, false)", [OFF]); });
    await as(FREE, async () => { await db.query("insert into public.finder_alerts (user_id, inapp) values ($1, true)", [FREE]); expect(await fails(db.query("insert into public.finder_alerts (user_id) values ($1)", [PRO]))).toBe(true); });
    await as(ADM, async () => { await db.query("insert into public.finder_alerts (user_id, inapp, min_quality) values ($1, true, 90)", [ADM]); });
    const id = (await ins(S)).rows[0].id; expect(id).toBeTruthy();
    const n = await db.query<{ user_id: string; target: string; title: string }>("select user_id, target, title from public.notifications where kind = 'call_signal' and user_id = any($1)", [[PRO, FREE, ADM, OFF]]);
    expect(n.rows.map((r) => r.user_id)).toEqual([PRO]);                                    // OFF desligou, FREE não tem plano, ADM pediu qualidade ≥ 90 expect(n.rows[0].target).toBe("/achador?s=" + id); expect(n.rows[0].title).toBe("Achador: COMPRA SOL/USDT confirmado");
    expect((await ins(S)).rows[0].id).toBeNull();                                         // mesma confirmação: ignora
    expect((await ins(S, { setup: "sweep_choch", confirm_at: "2026-11-20T12:02:00Z" })).rows[0].id).toBeNull();  // já há sinal ativo no símbolo
    for (const bad of [{ stop: 146 }, { targets: [144] }, { quality: 120 }, { setup: "magic" }]) expect(await fails(ins(S, { symbol: "ETHUSDT", display: "ETH/USDT", ...bad })), JSON.stringify(bad)).toBe(true);
  });
  it("sem preferência salva, assinante recebe aviso no app (padrão ligado)", async () => {
    const OTHER = "f5f5f5f5-f5f5-4f5f-8f5f-f5f5f5f5f5f5"; await db.query("insert into auth.users (id, email) values ($1, 'fx@t.com')", [OTHER]);
    await db.query(`select public.billing_sync_subscription($1, $2, 'max', 'active', 'stripe', 'cus_fx', 'sub_fx', now(), now(), now() + interval '30 days', false, null, 'teste')`, [S, OTHER]);
    const id = (await ins(S, { symbol: "XRPUSDT", display: "XRP/USDT", confirm_at: "2026-11-21T09:00:00Z" })).rows[0].id;
    expect((await db.query("select count(*)::int n from public.notifications where kind = 'call_signal' and user_id = $1 and target = $2", [OTHER, "/achador?s=" + id])).rows[0]).toEqual({ n: 1 });
    await db.query("select public.finder_update($1, $2, 'expired', 0::smallint, null, null)", [S, id]);
  });
  it("leitura: PRO e admin veem; FREE e visitante não", async () => {
    for (const u of [PRO, ADM]) await as(u, async () => { expect((await db.query("select symbol from public.call_signals order by symbol")).rows).toEqual([{ symbol: "SOLUSDT" }, { symbol: "XRPUSDT" }]); });
    await as(FREE, async () => { expect((await db.query("select * from public.call_signals")).rows).toEqual([]); expect((await db.query("select * from public.finder_runs")).rows).toEqual([]); });
    await as(null, async () => { expect(await fails(db.query("select * from public.call_signals"))).toBe(true); });
  });
  it("acompanhamento: resultado final notifica, fecha e não volta a mudar", async () => {
    const st = (await db.query<{ s: { id: string; targets: string[] }[] }>("select public.finder_state($1) s", [S])).rows[0].s; expect(st).toHaveLength(1);
    await db.query("select public.finder_update($1, $2, 'active', 1::smallint, null, 148)", [S, st[0].id]);
    await db.query("select public.finder_update($1, $2, 'target', 2::smallint, 153.7, 153.9)", [S, st[0].id]);
    await db.query("select public.finder_update($1, $2, 'stopped', 0::smallint, 143.27, 143)", [S, st[0].id]);
    const r = await db.query("select status, targets_hit, exit_price::float, closed_at is not null closed from public.call_signals where id = $1", [st[0].id]);
    expect(r.rows).toEqual([{ status: "target", targets_hit: 2, exit_price: 153.7, closed: true }]);
    const n = await db.query<{ title: string }>("select title from public.notifications where kind = 'call_signal_result' and user_id = $1", [PRO]); expect(n.rows.map((x) => x.title)).toEqual(["Achador: COMPRA SOL/USDT — alvo final atingido"]);
    expect((await db.query("select count(*)::int n from public.notifications where kind like 'call_signal%' and user_id = any($1)", [[FREE, OFF]])).rows[0]).toEqual({ n: 0 });
    expect((await db.query<{ s: unknown[] }>("select public.finder_state($1) s", [S])).rows[0].s).toEqual([]);
  });
  it("push: só inscrições de assinantes com push ligado; inscrição é do próprio usuário", async () => {
    await as(PRO, async () => {
      await db.query("insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, 'https://push.example/abc', $2, 'authauthauth')", [PRO, "p".repeat(80)]);
      await db.query("update public.finder_alerts set push = true where user_id = $1", [PRO]);
      expect(await fails(db.query("select p256dh from public.push_subscriptions"))).toBe(true);
    });
    await as(FREE, async () => { expect(await fails(db.query("insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, 'https://push.example/x', $2, 'authauthauth')", [PRO, "p".repeat(80)]))).toBe(true); });
    expect((await db.query("select endpoint from public.finder_push_targets($1, 80::smallint)", [S])).rows).toEqual([]);   // aviso ao vivo é do MAX
    await plan(PRO, "max");
    expect((await db.query("select endpoint from public.finder_push_targets($1, 80::smallint)", [S])).rows).toEqual([{ endpoint: "https://push.example/abc" }]);
    expect((await db.query("select endpoint from public.finder_push_targets($1, 59::smallint)", [S])).rows).toEqual([]); await plan(PRO, "pro");
    await db.query("select public.finder_push_gone($1, 'https://push.example/abc')", [S]);
    expect((await db.query("select count(*)::int n from public.push_subscriptions")).rows[0]).toEqual({ n: 0 });
  });
  it("admin transforma sinal em rascunho de Call VIP (uma vez, auditado); usuário comum não", async () => {
    const id = (await ins(S, { symbol: "ETHUSDT", display: "ETH/USDT", side: "short", entry: 2000, stop: 2050, targets: [1950, 1880], confirm_at: "2026-11-21T10:00:00Z" })).rows[0].id!;
    await as(PRO, async () => { expect(await fails(db.query("select public.admin_signal_to_call($1)", [id]))).toBe(true); });
    await as(ADM, async () => {
      const c = (await db.query<{ c: string }>("select public.admin_signal_to_call($1) c", [id])).rows[0].c;
      expect((await db.query<{ c: string }>("select public.admin_signal_to_call($1) c", [id])).rows[0].c).toBe(c);
      const v = await db.query("select status, symbol, direction, entry::float, stop::float, tp1::float, tp2::float from public.vip_calls where id = $1", [c]);
      expect(v.rows).toEqual([{ status: "draft", symbol: "ETH/USDT", direction: "short", entry: 2000, stop: 2050, tp1: 1950, tp2: 1880 }]);
    });
    expect((await db.query("select count(*)::int n from public.admin_audit_logs where action = 'signal.to_call'")).rows[0]).toEqual({ n: 1 });
  });
  it("registro de execuções guarda só 7 dias", async () => {
    await db.query("insert into public.finder_runs (ran_at, scanned) values (now() - interval '8 days', 1)");
    await db.query("select public.finder_log_run($1, 60, 2, 1, 3, 9000, null)", [S]);
    expect((await db.query("select scanned from public.finder_runs")).rows).toEqual([{ scanned: 60 }]);
  });
});

describe("TRADEON Radar (app de desktop VIP): versões, downloads e bucket privado", () => {
  const ADM = "d1d1d1d1-d1d1-4d1d-8d1d-d1d1d1d1d1d1", VIP = "d2d2d2d2-d2d2-4d2d-8d2d-d2d2d2d2d2d2", FREE = "d3d3d3d3-d3d3-4d3d-8d3d-d3d3d3d3d3d3";
  const SHA = "a".repeat(64);
  beforeAll(async () => {
    await db.query("insert into auth.users (id, email) values ($1, 'thadm@t.com'), ($2, 'thvip@t.com'), ($3, 'thfree@t.com')", [ADM, VIP, FREE]);
    await db.query("insert into public.app_admins (user_id) values ($1)", [ADM]);
    await as(ADM, async () => { await db.query("select public.admin_set_plan($1, 'pro', 30, 'teste')", [VIP]); });
    await db.query("insert into storage.objects (bucket_id, name) values ('apps', 'radar/TRADEON-Radar-1.0.0-win64.zip')");
  });
  it("bucket 'apps' é privado e só MAX enxergam o arquivo", async () => {
    await as(VIP, async () => { expect((await db.query("select name from storage.objects")).rows).toEqual([]); }); await plan(VIP, "max");   // PRO não baixa; MAX sim
    expect((await db.query("select public from storage.buckets where id = 'apps'")).rows).toEqual([{ public: false }]);
    await as(VIP, async () => { expect((await db.query("select name from storage.objects")).rows).toEqual([{ name: "radar/TRADEON-Radar-1.0.0-win64.zip" }]); });
    await as(FREE, async () => { expect((await db.query("select name from storage.objects")).rows).toEqual([]); });
    await as(null, async () => { expect((await db.query("select name from storage.objects")).rows).toEqual([]); });
  });
  it("só administrador publica; usuário comum não escreve nem vê rascunho", async () => {
    await as(VIP, async () => {
      expect(await fails(db.query("select public.admin_publish_release('1.0.0', 'radar/x.zip')"))).toBe(true);
      expect(await fails(db.query("insert into public.app_releases (version, storage_path) values ('9.9.9', 'radar/x.zip')"))).toBe(true);
    });
    await as(ADM, async () => {
      await db.query("select public.admin_publish_release('0.9.0', 'radar/old.zip', 10, null, 'rascunho', false)");
      await db.query("select public.admin_publish_release('1.0.0', 'radar/TRADEON-Radar-1.0.0-win64.zip', 123456, $1, 'primeira versão')", [SHA.toUpperCase()]);
      expect(await fails(db.query("select public.admin_publish_release('1.0', 'radar/a.zip')"))).toBe(true);           // versão inválida
      expect(await fails(db.query("select public.admin_publish_release('1.0.1', 'radar/../etc')"))).toBe(true);        // caminho inválido
      expect(await fails(db.query("select public.admin_publish_release('1.0.2', 'outro/a.zip')"))).toBe(true);
    });
    await as(FREE, async () => { expect((await db.query("select version, sha256 from public.app_releases")).rows).toEqual([{ version: "1.0.0", sha256: SHA }]); });
    await as(null, async () => { expect(await fails(db.query("select version from public.app_releases"))).toBe(true); });
  });
  it("download: VIP registra o próprio; FREE não; ninguém registra pelo outro", async () => {
    const rid = (await db.query<{ id: string }>("select id from public.app_releases where version = '1.0.0'")).rows[0].id;
    await as(VIP, async () => {
      await db.query("insert into public.app_downloads (release_id) values ($1)", [rid]);
      expect(await fails(db.query("insert into public.app_downloads (user_id, release_id) values ($1, $2)", [FREE, rid]))).toBe(true);
      expect((await db.query("select user_id from public.app_downloads")).rows).toEqual([{ user_id: VIP }]);
    });
    await as(FREE, async () => {
      expect(await fails(db.query("insert into public.app_downloads (release_id) values ($1)", [rid]))).toBe(true);
      expect((await db.query("select id from public.app_downloads")).rows).toEqual([]);
    });
  });
  it("bot simulado: escrita só com segredo, leitura só para admin, posição aberta única por estratégia/ativo", async () => {
    const S = "s".repeat(40), Adm = "88888888-8888-4888-8888-888888888888";
    await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
    const ops = { accounts: [{ id: "principal", name: "Bot", start_equity: 1000, equity: 1000, peak: 1000, validated: true }],
      open: [{ id: "99999999-9999-4999-8999-999999999999", account_id: "principal", strategy_id: "s1", symbol: "BTCUSDT", side: "long", entry: 100, qty: 1, stop: 95, target: "", trail_atr: 3, risk_usd: 5, opened_at: new Date().toISOString(), signal_bar: new Date().toISOString(), max_until: "", last_check: new Date().toISOString() }],
      events: [{ account_id: "principal", kind: "open", message: "Long BTC" }], equity: [{ account_id: "principal", at: new Date().toISOString(), equity: 1000 }], state: [{ key: "meta:last_tick", value: "x" }] };
    expect(await fails(as(null, () => db.query("select public.bot_apply($1, $2)", ["errado".repeat(8), JSON.stringify(ops)])))).toBe(true);
    await as(null, () => db.query("select public.bot_apply($1, $2)", [S, JSON.stringify(ops)]));
    await as(null, () => db.query("select public.bot_apply($1, $2)", [S, JSON.stringify({ open: [{ ...ops.open[0], id: "99999999-9999-4999-8999-999999999998" }] })]));
    const l = (await as(null, () => db.query<{ j: { open: unknown[]; accounts: unknown[] } }>("select public.bot_load($1) j", [S]))).rows[0].j; expect(l.open).toHaveLength(1); expect(l.accounts).toHaveLength(1);
    await as(null, () => db.query("select public.bot_apply($1, $2)", [S, JSON.stringify({ update: [{ id: ops.open[0].id, status: "closed", exit: 95, pnl: -5.2, r: -1.04, reason: "stop", closed_at: new Date().toISOString() }] })]));
    expect((await db.query<{ status: string }>("select status from public.bot_positions where id = $1", [ops.open[0].id])).rows[0].status).toBe("closed");
    expect(await fails(as(A, () => db.query("select public.bot_view()")))).toBe(true);
    expect(await fails(as(A, () => db.query("select * from public.bot_positions")))).toBe(true);
    await db.query("insert into auth.users (id, email, encrypted_password) values ($1, 'adm@t.com', 'h') on conflict do nothing", [Adm]); await db.query("insert into public.app_admins (user_id) values ($1) on conflict do nothing", [Adm]);
    const v = (await as(Adm, () => db.query<{ j: { positions: unknown[]; events: unknown[] } }>("select public.bot_view() j"))).rows[0].j; expect(v.positions).toHaveLength(1); expect(v.events.length).toBeGreaterThan(0);
  });
  it("robôs reais: criação só com segredo + dono, limites (alavancagem, contrato ocupado, publicar VIP), parar, vitrine sem dados pessoais", async () => {
    const S = "s".repeat(40), U = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1", O = "a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2";
    await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
    for (const [id, e] of [[U, "tbu@t.com"], [O, "tbo@t.com"]]) await db.query("insert into auth.users (id, email, encrypted_password) values ($1, $2, 'h') on conflict do nothing", [id, e]);
    const conn = (await db.query<{ id: string }>("insert into public.broker_connections (user_id, exchange, key_hint, key_enc, secret_enc, trading_enabled, max_leverage, status, can_trade) values ($1, 'bybit', 'h', 'ke', 'se', true, 5, 'active', true) returning id", [U])).rows[0].id;
    const P = (x: object = {}) => JSON.stringify({ connection_id: conn, type: "grid", symbol: "BTCUSDT", symbols: ["BTCUSDT"], params: { lower: 1, upper: 2 }, investment: 100, leverage: 3, ...x });
    expect(await fails(as(U, () => db.query("select public.tb_create($1, $2::jsonb)", ["e".repeat(40), P()])))).toBe(true);
    expect(await fails(as(O, () => db.query("select public.tb_create($1, $2::jsonb)", [S, P()])))).toBe(true);                       // conexão de outro usuário
    expect(await fails(as(U, () => db.query("select public.tb_create($1, $2::jsonb)", [S, P({ leverage: 9 })])))).toBe(true);        // acima do limite da conexão
    expect(await fails(as(U, () => db.query("select public.tb_create($1, $2::jsonb)", [S, P()])))).toBe(true);                       // conta real no FREE
    await plan(U, "pro");
    const id = (await as(U, () => db.query<{ id: string }>("select public.tb_create($1, $2::jsonb) id", [S, P()]))).rows[0].id;
    expect(await fails(as(U, () => db.query("select public.tb_create($1, $2::jsonb)", [S, P({ type: "combo", symbols: ["ETHUSDT", "BTCUSDT"] })])))).toBe(true); // contrato ocupado
    expect(await fails(as(U, () => db.query("select * from public.trade_bots")))).toBe(true);
    const l = (await as(null, () => db.query<{ j: { bot: { id: string }; conn: { key_enc: string } }[] }>("select public.tb_load($1, 10) j", [S]))).rows[0].j; expect(l).toHaveLength(1); expect(l[0].conn.key_enc).toBe("ke");
    expect(await fails(as(null, () => db.query("select public.tb_load($1, 10)", ["e".repeat(40)])))).toBe(true);
    await as(null, () => db.query("select public.tb_save($1, $2::jsonb)", [S, JSON.stringify([{ id, status: "running", state: { x: 1 }, realized_delta: 2.5, unrealized: 1, events: [{ kind: "pair", message: "ok" }] }])]));
    await db.query("update public.trade_bots set public = true where id = $1", [id]);
    expect((await as(null, () => db.query<{ j: unknown[] }>("select public.tb_public('grid') j"))).rows[0].j).toHaveLength(0);   // menos de 7 dias: fora da vitrine
    await db.query("update public.trade_bots set started_at = now() - interval '8 days', state = state || '{\"maxdd\": 4.2, \"curve\": [{\"t\":1,\"v\":0},{\"t\":2,\"v\":3.5}]}'::jsonb where id = $1", [id]);
    const pub = (await as(null, () => db.query<{ j: Record<string, unknown>[] }>("select public.tb_public('grid') j"))).rows[0].j; expect(pub).toHaveLength(1); expect(pub[0].roi).toBe(3.5); expect(Number(pub[0].maxdd)).toBe(4.2); expect(pub[0].pnl_source).toBe("estimado"); expect((pub[0].curve as unknown[]).length).toBeGreaterThan(0); expect(pub[0]).not.toHaveProperty("user_id"); expect(pub[0]).not.toHaveProperty("state");
    expect((await as(O, () => db.query<{ n: number }>("select public.tb_stop($1) n", [id]))).rows[0].n).toBe(0);   // outro usuário não para
    expect((await as(U, () => db.query<{ n: number }>("select public.tb_stop(null) n"))).rows[0].n).toBe(1);
    await as(null, () => db.query("select public.tb_save($1, $2::jsonb)", [S, JSON.stringify([{ id, status: "running" }])]));   // "parar" prevalece sobre o ciclo
    expect((await db.query<{ status: string }>("select status from public.trade_bots where id = $1", [id])).rows[0].status).toBe("stopping");
    const mine = (await as(U, () => db.query<{ j: { bot: Record<string, unknown>; events: unknown[] }[] }>("select public.tb_mine() j"))).rows[0].j; expect(mine[0].bot).not.toHaveProperty("state"); expect(mine[0].events.length).toBeGreaterThan(1);
  });
  it("histórico da IA: só servidor grava/atualiza; público lê números e lista", async () => {
    const S = "s".repeat(40);
    await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
    const row = { symbol: "BTCUSDT", side: "long", mode: "day", entry: 100, entry_type: "mercado", stop: 98, target: 104, rr: 2, quality: 70, fallback: false, expires_at: new Date(Date.now() + 3600e3).toISOString() };
    expect(await fails(as(null, () => db.query("select public.ai_call_record($1, $2::jsonb)", ["e".repeat(40), JSON.stringify([row])])))).toBe(true);
    expect((await as(null, () => db.query<{ n: number }>("select public.ai_call_record($1, $2::jsonb) n", [S, JSON.stringify([row, row])]))).rows[0].n).toBe(1);   // repetido em 4 h não conta
    const open = (await as(null, () => db.query<{ id: string }>("select id from public.ai_calls_open($1)", [S]))).rows; expect(open).toHaveLength(1);
    await as(null, () => db.query("select public.ai_calls_update($1, $2::jsonb)", [S, JSON.stringify([{ id: open[0].id, status: "target", exit: 104, r: 2 }])]));
    expect(await fails(as("a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1", () => db.query("select * from public.ai_calls")))).toBe(true);
    const p = (await as(null, () => db.query<{ j: { total: number; by_mode: Record<string, { wins: number; sum_r: number }>; recent: Record<string, unknown>[] } }>("select public.ai_perf() j"))).rows[0].j;
    expect(p.total).toBe(1); expect(p.by_mode.day.wins).toBe(1); expect(Number(p.by_mode.day.sum_r)).toBe(2); expect(p.recent[0]).not.toHaveProperty("id");
  });
  it("conta demo, alertas, notificações e vigia: só servidor com segredo; demo com controle de versão", async () => {
    const S = "s".repeat(40), U = "d1d1d1d1-d1d1-4d1d-8d1d-d1d1d1d1d1d1";
    await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
    await db.query("insert into auth.users (id, email, encrypted_password) values ($1, 'demo@t.com', 'h') on conflict do nothing", [U]);
    const st = JSON.stringify({ v: 1, start: 1000, balance: 1000, positions: [], orders: [], fills: [], closed: [], lev: {}, seq: 0, created: "" });
    expect(await fails(as(U, () => db.query("select public.demo_enable($1, 'k', 's', $2::jsonb)", [S, JSON.stringify({ balance: 1 })])))).toBe(true);
    const cid = (await as(U, () => db.query<{ id: string }>("select public.demo_enable($1, 'k', 's', $2::jsonb) id", [S, st]))).rows[0].id;
    const c = (await db.query<{ exchange: string; trading_enabled: boolean }>("select exchange, trading_enabled from public.broker_connections where id = $1", [cid])).rows[0]; expect(c).toEqual({ exchange: "demo", trading_enabled: true });
    const g = (await as(null, () => db.query<{ version: number }>("select * from public.demo_get($1, $2)", [S, U]))).rows[0]; expect(g.version).toBe(1);
    const st2 = JSON.stringify({ ...JSON.parse(st), positions: [{ symbol: "BTCUSDT" }] });
    expect((await as(null, () => db.query<{ ok: boolean }>("select public.demo_put($1, $2, 1, $3::jsonb) ok", [S, U, st2]))).rows[0].ok).toBe(true);
    expect((await as(null, () => db.query<{ ok: boolean }>("select public.demo_put($1, $2, 1, $3::jsonb) ok", [S, U, st2]))).rows[0].ok).toBe(false);   // versão antiga
    expect((await as(null, () => db.query<{ u: string }>("select public.demo_active($1) u", [S]))).rows.map((r) => r.u)).toContain(U);
    expect(await fails(as(null, () => db.query("select * from public.demo_get($1, $2)", ["e".repeat(40), U])))).toBe(true);
    expect(await fails(as(U, () => db.query("select * from public.demo_accounts")))).toBe(true);
    // alertas: dono cria/lê; servidor dispara
    const aid = (await as(U, () => db.query<{ id: string }>("select public.alert_create('BTCUSDT','below',60000,'teste',false) id"))).rows[0].id;
    expect((await as(U, () => db.query("select id from public.price_alerts"))).rows).toHaveLength(1);
    await as(null, () => db.query("select public.alerts_update($1, $2::jsonb)", [S, JSON.stringify([{ id: aid, last: 59000, fired: true }])]));
    expect((await db.query<{ active: boolean }>("select active from public.price_alerts where id = $1", [aid])).rows[0].active).toBe(false);
    // notificação do servidor
    await as(null, () => db.query("select public.notify_user($1, $2, 'trade_tp', 'account', 'Alvo', 'ok', '/trade')", [S, U]));
    expect((await as(U, () => db.query("select title from public.notifications where kind = 'trade_tp'"))).rows).toHaveLength(1);
    expect(await fails(as(null, () => db.query("select public.notify_user($1, $2, 'x', 'account', 'a', 'b', null)", ["e".repeat(40), U])))).toBe(true);
    // vigia ignora a demo
    expect((await as(null, () => db.query<{ j: { id: string }[] }>("select public.watch_load($1) j", [S]))).rows[0].j.some((x) => x.id === cid)).toBe(false);
  });
  it("várias contas demo: limite por plano no banco, cada uma com o seu estado", async () => {
    const S = "s".repeat(40), U = "a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7", V = "a8a8a8a8-a8a8-4a8a-8a8a-a8a8a8a8a8a8", st = (b: number, x: object = {}) => JSON.stringify({ balance: b, positions: [], orders: [], ...x }), k = (n: number) => `00000000-0000-4000-8000-00000000000${n}`; await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
    for (const [u, e] of [[U, "a7@t.com"], [V, "a8@t.com"]]) await db.query("insert into auth.users (id, email, encrypted_password) values ($1, $2, 'h') on conflict do nothing", [u, e]);
    /* conta nova ganha Pro de cortesia: aqui começa no Free */ await db.query("delete from public.plan_grants where user_id = $1", [U]); const add = (u: string, n: number, b = 500) => as(u, () => db.query<{ id: string }>("select public.demo_add($1, $2, 'Teste', 'k', 's', $3::jsonb) id", [S, k(n), st(b)])), get = async (key: string) => (await as(null, () => db.query<{ state: { balance: number }; version: number }>("select * from public.demo_get($1, $2)", [S, key]))).rows[0];
    expect(await fails(add(U, 1))).toBe(true); const main = (await as(U, () => db.query<{ id: string }>("select public.demo_enable($1, 'k', 's', $2::jsonb) id", [S, st(1000)]))).rows[0].id;
    expect(await fails(add(U, 1))).toBe(true); await db.query("insert into public.plan_grants (user_id, plan_id) values ($1, 'pro') on conflict (user_id) do update set plan_id = 'pro'", [U]); await add(U, 1); await add(U, 2); expect(await fails(add(U, 3))).toBe(true); await db.query("update public.plan_grants set plan_id = 'max' where user_id = $1", [U]); await add(U, 3); await add(U, 4); expect(await fails(add(U, 5))).toBe(true); expect(await fails(as(U, () => db.query("select public.demo_add($1, $2, '', 'k', 's', $3::jsonb)", ["e".repeat(40), k(6), st(500)])))).toBe(true);
    expect((await db.query<{ h: string }>("select key_hint h from public.broker_connections where user_id = $1 and exchange = 'demo' order by key_hint", [U])).rows.map((r) => r.h)).toEqual(["DEMO", "DEMO2", "DEMO3", "DEMO4", "DEMO5"]);
    const put = (key: string, v: number, s: string) => as(null, () => db.query<{ ok: boolean }>("select public.demo_put($1, $2, $3, $4::jsonb) ok", [S, key, v, s])).then((r) => r.rows[0].ok); expect(await put(k(1), 1, st(480, { cfd: { mk: { NAS100: { positions: [{ id: "a" }], orders: [] } } } }))).toBe(true); expect(await put(k(1), 1, st(1))).toBe(false); expect((await get(k(1))).state.balance).toBe(480); expect((await get(k(2))).state.balance).toBe(500); expect((await get(U)).state.balance).toBe(1000);
    const act = (await as(null, () => db.query<{ u: string }>("select public.demo_active($1) u", [S]))).rows.map((r) => r.u); expect(act).toContain(k(1)); expect(act).not.toContain(k(2)); expect((await as(null, () => db.query<{ o: string }>("select public.demo_owner($1, $2) o", [S, k(1)]))).rows[0].o).toBe(U); expect((await as(null, () => db.query<{ o: string }>("select public.demo_owner($1, $2) o", [S, U]))).rows[0].o).toBe(U);
    const reset = (u: string, n: number) => as(u, () => db.query<{ ok: boolean }>("select public.demo_extra_reset($1, $2, $3::jsonb) ok", [S, k(n), st(700)])).then((r) => r.rows[0].ok); expect(await reset(V, 1)).toBe(false); expect(await reset(U, 1)).toBe(true); expect((await get(k(1))).state.balance).toBe(700);
    expect((await as(U, () => db.query<{ id: string }>("select public.demo_enable($1, 'k', 's', $2::jsonb) id", [S, st(2000)]))).rows[0].id).toBe(main); expect((await get(k(2))).state.balance).toBe(500); expect(await fails(as(U, () => db.query("select * from public.demo_extra")))).toBe(true);
    for (let i = 0; i < 5; i++) await as(U, () => db.query("select public.broker_save($1, 'bybit', 'x', $2, 'k', 's', '{}'::jsonb, true, false, 'live')", [S, `h${i}`])); expect(await fails(as(U, () => db.query("select public.broker_save($1, 'bybit', 'x', 'h9', 'k', 's', '{}'::jsonb, true, false, 'live')", [S])))).toBe(true);
  });
  it("app de PC: cada um só vê e grava os seus documentos; versão velha não apaga a nova; limites no banco", async () => {
    const put = (u: string, d: object[]) => as(u, () => db.query("select public.pc_docs_put($1::jsonb)", [JSON.stringify(d)])), list = async (u: string) => (await as(u, () => db.query<{ id: string; data: { v: number } }>("select id, data from public.pc_docs order by id"))).rows;
    await put(A, [{ id: "s1", kind: "strategy", data: { v: 1 }, at: 10 }, { id: "s2", kind: "strategy", data: { v: 2 }, at: 10 }]); await put(A, [{ id: "s1", kind: "strategy", data: { v: 9 }, at: 5 }]); expect(await list(A)).toEqual([{ id: "s1", data: { v: 1 } }, { id: "s2", data: { v: 2 } }]); expect(await list(B)).toEqual([]);
    await put(B, [{ id: "s1", kind: "strategy", data: null, at: 99, del: true }]); expect(await list(A)).toHaveLength(2); await put(A, [{ id: "s1", kind: "strategy", at: 11, del: true }]); expect((await list(A)).map((x) => x.id)).toEqual(["s2"]);
    expect(await fails(put(A, [{ id: "x", kind: "outro", data: 1, at: 1 }]))).toBe(true); expect(await fails(as(A, () => db.query("insert into public.pc_docs values ($1,'risk','x','{}',1)", [A])))).toBe(true); expect(await fails(put(A, [{ id: "a", kind: "risk", data: 1, at: 1 }, { id: "b", kind: "risk", data: 1, at: 1 }]))).toBe(true); expect(await fails(as(null, () => db.query("select public.pc_docs_put('[]'::jsonb)")))).toBe(true);
  });
  it("alertas de estratégia: dono cria e apaga; servidor lê com segredo e marca; quem não repete desliga", async () => {
    const S = "s".repeat(40); await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
    const mk = (u: string, rep: boolean, sy = "{BTCUSDT}") => as(u, () => db.query<{ id: string }>("select public.strategy_alert_create('Teste', '{\"id\":\"a\"}'::jsonb, $1::text[], '60', $2, null) id", [sy, rep])); const id = (await mk(A, false)).rows[0].id; await mk(A, true); expect(await fails(mk(A, true, "{btc}"))).toBe(true);
    expect((await as(B, () => db.query("select id from public.strategy_alerts"))).rows).toHaveLength(0); expect(await fails(as(A, () => db.query("select * from public.strategy_alerts_load($1, '{60}')", ["e".repeat(40)])))).toBe(true); expect((await as(null, () => db.query("select * from public.strategy_alerts_load($1, '{60}')", [S]))).rows).toHaveLength(2); expect((await as(null, () => db.query("select * from public.strategy_alerts_load($1, '{5}')", [S]))).rows).toHaveLength(0);
    await as(null, () => db.query("select public.strategy_alerts_save($1, $2::jsonb)", [S, JSON.stringify([{ id, state: { BTCUSDT: 7 }, fired: true, text: "BTC compra" }])])); expect((await db.query("select active, last_text, state from public.strategy_alerts where id = $1", [id])).rows[0]).toEqual({ active: false, last_text: "BTC compra", state: { BTCUSDT: 7 } });
    await as(B, () => db.query("delete from public.strategy_alerts")); expect((await db.query("select 1 from public.strategy_alerts")).rows).toHaveLength(2); await as(A, () => db.query("delete from public.strategy_alerts")); expect((await db.query("select 1 from public.strategy_alerts")).rows).toHaveLength(0);
  });
  it("2FA e histórico: só servidor; status para o dono; log com segredo", async () => {
    const S = "s".repeat(40), U = "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1";
    await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
    await db.query("insert into auth.users (id, email, encrypted_password) values ($1, 'sec@t.com', 'h') on conflict do nothing", [U]);
    expect(await fails(as(U, () => db.query("select public.tfa_setup($1, 'enc')", ["e".repeat(40)])))).toBe(true);
    await as(U, () => db.query("select public.tfa_setup($1, 'enc')", [S]));
    expect((await as(U, () => db.query<{ s: boolean }>("select public.tfa_status() s"))).rows[0].s).toBe(false);
    await as(U, () => db.query("select public.tfa_mark($1, 100, true)", [S]));
    expect((await as(U, () => db.query<{ s: boolean }>("select public.tfa_status() s"))).rows[0].s).toBe(true);
    expect(await fails(as(U, () => db.query("select public.tfa_setup($1, 'outro')", [S])))).toBe(true);   // já ligada: não troca o segredo
    await as(U, () => db.query("select public.tfa_mark($1, 90, null)", [S]));
    expect((await as(U, () => db.query<{ last_step: string }>("select * from public.tfa_get($1)", [S]))).rows[0].last_step).toEqual(expect.anything()); expect(Number((await as(U, () => db.query<{ last_step: string }>("select * from public.tfa_get($1)", [S]))).rows[0].last_step)).toBe(100);   // passo nunca volta
    expect(await fails(as(U, () => db.query("select * from public.user_2fa")))).toBe(true);
    await as(null, () => db.query("select public.log_action($1, $2, 'order', true, 'real', 'BTCUSDT', 'x', 'iPhone')", [S, U]));
    expect((await as(U, () => db.query("select kind from public.action_log"))).rows).toHaveLength(1);
    expect(await fails(as(null, () => db.query("select public.log_action($1, $2, 'order', true, 'real', 'BTCUSDT', 'x', 'iPhone')", ["e".repeat(40), U])))).toBe(true);
    await as(U, () => db.query("select public.tfa_mark($1, 101, false)", [S])); expect((await as(U, () => db.query<{ s: boolean }>("select public.tfa_status() s"))).rows[0].s).toBe(false);
  });
});

describe("IA 24h (Postgres real)", () => {
  const S = "s".repeat(40), PRO = "e1e1e1e1-e1e1-4e1e-8e1e-e1e1e1e1e1e1", FREE = "e2e2e2e2-e2e2-4e2e-8e2e-e2e2e2e2e2e2";
  const op = (o: Record<string, unknown> = {}) => ({ symbol: "SOLUSDT", tf: "240", side: "long", setup: "continuacao", entry: 100, stop: 97, target: 107, rr: 2.33, approved: true, blocks: [], confidence: "alta", analysis: { favor: ["x"] }, bar_t: "2026-12-22T00:00:00Z", opened_at: new Date().toISOString(), max_until: "2027-01-03T00:00:00Z", qty: 3.333, risk_usd: 10, margin_usd: 66.7, ...o });
  const apply = async (ops: unknown, s = S) => (await db.query<{ r: { id: string; symbol: string }[] }>("select public.ai24_apply($1,$2::jsonb) r", [s, JSON.stringify(ops)])).rows[0].r;
  const load = async () => (await db.query<{ r: { open: unknown[]; pnl: number; pnl_month: number; today_r: number; state: Record<string, unknown> } }>("select public.ai24_load($1) r", [S])).rows[0].r;
  beforeAll(async () => { for (const [id, e] of [[PRO, "ai24p@t.com"], [FREE, "ai24f@t.com"]]) await db.query("insert into auth.users (id, email, encrypted_password) values ($1,$2,'h')", [id, e]); await db.query("insert into public.plan_grants (user_id, plan_id) values ($1,'pro') on conflict (user_id) do update set plan_id = 'pro'", [PRO]).catch(async () => { throw new Error("plan_grants"); }); });
  beforeAll(async () => { await plan(PRO, "max"); });
  it("segredo errado não grava; uma operação aberta por moeda e tempo; não duplica", async () => {
    expect(await fails(apply({ open: [op()] }, "t".repeat(40)))).toBe(true); expect(await apply({ open: [op()], run: { scanned: 40, read: 40 } })).toHaveLength(1); expect(await apply({ open: [op(), op({ bar_t: "2026-12-22T04:00:00Z" })] })).toHaveLength(0);
    expect(await fails(apply({ open: [op({ symbol: "XRPUSDT", stop: 101 })] }))).toBe(true); expect((await load()).open).toHaveLength(1);
  });
  it("bloqueada pelo risco é registrada sem tamanho e sem aviso; aprovada avisa só o MAX", async () => {
    expect(await apply({ open: [op({ symbol: "ETHUSDT", approved: false, blocks: ["1h em observação"], qty: 0, risk_usd: 0 })] })).toHaveLength(1);
    const n = await db.query<{ user_id: string; title: string }>("select user_id, title from public.notifications where kind = 'ai24_open'"); expect(n.rows.some((x) => x.user_id === PRO)).toBe(true); expect(n.rows.some((x) => x.user_id === FREE)).toBe(false); expect(n.rows.every((x) => x.title.includes("SOLUSDT"))).toBe(true);
  });
  it("fecha com resultado em USDT só na aprovada; fechada não muda mais", async () => {
    const ids = (await db.query<{ id: string; symbol: string }>("select id, symbol from public.ai24_trades")).rows, now = new Date().toISOString(); await apply({ update: ids.map((x) => ({ id: x.id, status: "target", exit: 107, r: 2.2, closed_at: now, best_r: 2.33, worst_r: -0.4 })) });
    const r = await db.query<{ symbol: string; pnl: number | null }>("select symbol, pnl::float from public.ai24_trades order by symbol"); expect(r.rows).toEqual([{ symbol: "ETHUSDT", pnl: null }, { symbol: "SOLUSDT", pnl: 22 }]);
    await apply({ update: [{ id: ids[0].id, status: "stop", exit: 97, r: -1, closed_at: now }] }); const l = await load(); expect(l.open).toHaveLength(0); expect(Number(l.pnl)).toBe(22); expect(Number(l.pnl_month)).toBe(22); expect(Number(l.today_r)).toBe(2.2);
    expect((await db.query<{ message: string }>("select message from public.notifications where kind = 'ai24_close' limit 1")).rows[0].message).toContain("+22,00 USDT (+2,20R)");
  });
  it("MAX lê tudo; PRO e FREE só o histórico; anônimo nada; ninguém escreve direto", async () => {
    await as(PRO, async () => { expect((await db.query("select id from public.ai24_trades")).rows).toHaveLength(2); expect((await db.query("select id from public.ai24_runs")).rows.length).toBeGreaterThan(0); expect(await fails(db.query("update public.ai24_trades set r = 9"))).toBe(true); expect(await fails(db.query("select public._ai24_notify('a','b','c',gen_random_uuid())"))).toBe(true); });
    const vis = (u: string) => as(u, async () => [(await db.query("select id from public.ai24_trades where status = 'open'")).rows.length, (await db.query("select id from public.ai24_trades where status <> 'open'")).rows.length, (await db.query("select id from public.ai24_runs")).rows.length, (await db.query("select key from public.ai24_state")).rows.length]);
    const ended = (await db.query("select id from public.ai24_trades where status <> 'open'")).rows.length; await plan(PRO, "pro"); expect(await vis(PRO)).toEqual([0, ended, 0, 0]); expect(await vis(FREE)).toEqual([0, ended, 0, 0]); await plan(PRO, "max");
    await as(null, async () => { expect(await fails(db.query("select id from public.ai24_trades"))).toBe(true); });
  });
});

describe("exclusão da própria conta (Postgres real)", () => {
  const S = "s".repeat(40), id = (n: number) => `f7e6d5c4-0000-4000-8000-00000000000${n}`;
  const mk = async (n: number) => { await db.query("insert into auth.users (id, email, encrypted_password) values ($1,$2,'h')", [id(n), `del${n}@t.com`]); return id(n); };
  const del = (u: string | null, s = S) => as(u, async () => (await db.query<{ r: string }>("select public.account_delete($1) r", [s])).rows[0].r);
  const exists = async (u: string) => (await db.query("select 1 from auth.users where id = $1", [u])).rows.length === 1;
  it("anônimo e segredo errado não apagam", async () => {
    const u = await mk(1); expect(await fails(del(null))).toBe(true); expect(await fails(del(u, "x".repeat(40)))).toBe(true); expect(await exists(u)).toBe(true);
  });
  it("apaga só a própria conta e tudo que é dela", async () => {
    const u = await mk(2), outro = await mk(3); await db.query("insert into public.favorites (user_id, item_type, item_id) values ($1,'asset','bitcoin'), ($2,'asset','bitcoin')", [u, outro]);
    expect(await del(u)).toBe("ok"); expect(await exists(u)).toBe(false); expect(await exists(outro)).toBe(true);
    const t = (await db.query<{ t: string; c: string }>("select k.conrelid::regclass::text t, a.attname c from pg_constraint k join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1] where k.contype = 'f' and k.confrelid = 'auth.users'::regclass")).rows;
    for (const x of t) expect((await db.query(`select 1 from ${x.t} where ${x.c} = $1`, [u])).rows, x.t).toHaveLength(0);
    expect((await db.query("select 1 from public.favorites where user_id = $1", [outro])).rows).toHaveLength(1);
  });
  it("administrador não se apaga por aqui", async () => { const u = await mk(4); await db.query("insert into public.app_admins (user_id) values ($1)", [u]); expect(await del(u)).toBe("admin_account"); expect(await exists(u)).toBe(true); });
  it("assinatura que ainda renova impede; já cancelada, libera", async () => {
    const u = await mk(5); await plan(u, "pro"); await db.query("update public.subscriptions set provider_subscription_id = 'sub_del5' where user_id = $1", [u]);
    expect(await del(u)).toBe("subscription_active"); expect(await exists(u)).toBe(true);
    await db.query("update public.subscriptions set cancel_at_period_end = true where user_id = $1", [u]); expect(await del(u)).toBe("ok");
  });
  it("robô rodando na conta real impede; parado, libera", async () => {
    const u = await mk(6), c = (await db.query<{ id: string }>("insert into public.broker_connections (user_id, exchange, label, key_hint, key_enc, secret_enc, permissions, can_trade) values ($1,'bybit','t','ABCD',$2,$2,'{}',true) returning id", [u, "v1." + "a".repeat(60)])).rows[0].id;
    await db.query("insert into public.trade_bots (user_id, connection_id, type, symbol, symbols, params, investment, leverage, status) values ($1,$2,'grid','BTCUSDT','{BTCUSDT}','{}',100,2,'running')", [u, c]);
    expect(await del(u)).toBe("bots_running"); await db.query("update public.trade_bots set status = 'stopped' where user_id = $1", [u]); expect(await del(u)).toBe("ok"); expect(await exists(u)).toBe(false);
  });
});
