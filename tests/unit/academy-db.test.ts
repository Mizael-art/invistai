/** TRADEON Academy — migrações + seed em Postgres real (PGlite): RLS, gabaritos protegidos, progresso, avaliações, Lab e certificado. */
import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

let db: PGlite;
const STU = "00000000-0000-4000-8000-0000000000a1"; const ADM = "00000000-0000-4000-8000-0000000000a2";
async function as<T>(uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${uid ? "authenticated" : "anon"}`);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid ?? ""]);
  try { return await fn(); } finally { await db.exec("reset role"); }
}
const one = async (sql: string, p: unknown[] = []) => (await db.query<Record<string, unknown>>(sql, p)).rows[0];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(join("tests", "db", "supabase-shim.sql"), "utf8"));
  const dir = join("supabase", "migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.exec(`insert into auth.users (id, email) values ('${STU}', 'aluno@x.com'), ('${ADM}', 'adm@x.com') on conflict do nothing;`);
  await db.exec(`insert into public.app_admins (user_id) values ('${ADM}') on conflict do nothing;`).catch(() => undefined);
}, 120_000);

describe("conteúdo e RLS", () => {
  it("seed publicou 9 módulos com aulas e questões", async () => {
    const r = await one("select (select count(*) from academy_modules where status='published')::int m, (select count(*) from academy_lessons)::int l, (select count(*) from academy_questions)::int q, (select count(*) from academy_lab_challenges)::int c");
    expect(r).toMatchObject({ m: 9 }); expect(Number(r.l)).toBeGreaterThan(150); expect(Number(r.q)).toBeGreaterThan(400); expect(Number(r.c)).toBeGreaterThanOrEqual(8);
  });
  it("anônimo lê aulas publicadas, mas não questões nem gabaritos do Lab", async () => {
    await as(null, async () => {
      expect(Number((await one("select count(*)::int n from academy_lessons")).n)).toBeGreaterThan(150);
      await expect(db.query("select * from academy_questions limit 1")).rejects.toThrow();
      await expect(db.query("select * from academy_lab_keys limit 1")).rejects.toThrow();
    });
    await as(STU, async () => {
      expect(Number((await one("select count(*)::int n from academy_questions")).n)).toBe(0);
      await expect(db.query("select * from academy_lab_keys")).rejects.toThrow();
      await expect(db.query("insert into academy_lesson_progress (user_id, lesson_id, status) select $1, id, 'completed' from academy_lessons limit 1", [STU])).rejects.toThrow();
      await expect(db.query("insert into academy_certificates (code, user_id, full_name, hours, completed_at) values ('TA-0000-0000-0000', $1, 'Fulano Tal', 10, now())", [STU])).rejects.toThrow();
    });
  });
});

describe("fluxo do aluno", () => {
  it("exige tempo mínimo para concluir a aula e depois conclui", async () => {
    const lid = (await one("select id from academy_lessons where slug='m01-l01-o-que-e-mercado'")).id as string;
    await as(STU, async () => {
      await db.query("select academy_touch_lesson($1, 10, 20)", [lid]);
      const r1 = (await one("select academy_complete_lesson($1) r", [lid])).r as Record<string, unknown>;
      expect(r1.ok).toBe(false); expect(r1.error).toBe("min_time");
      for (let i = 0; i < 4; i++) await db.query("select academy_touch_lesson($1, 120, 80)", [lid]);
      const r2 = (await one("select academy_complete_lesson($1) r", [lid])).r as Record<string, unknown>;
      expect(r2.ok).toBe(true); expect(r2.achievements).toContain("first_lesson");
    });
  });
  it("monta prova sem gabarito e corrige no banco", async () => {
    const mid = (await one("select id from academy_modules where slug='m01-mercado'")).id as string;
    await as(STU, async () => {
      const s = (await one("select academy_quiz_start('module', $1) r", [mid])).r as { attempt_id: string; questions: { id: string; options: { id: string; why?: string }[] }[] };
      expect(s.questions.length).toBe(12); expect(JSON.stringify(s.questions)).not.toContain('"answer"'); expect(s.questions[0].options[0].why).toBeUndefined();
      const wrong = Object.fromEntries(s.questions.map((q) => [q.id, "z"]));
      const r = (await one("select academy_quiz_submit($1, $2) r", [s.attempt_id, wrong])).r as { passed: boolean; review: { explanation: string }[] };
      expect(r.passed).toBe(false); expect(r.review[0].explanation.length).toBeGreaterThan(5);
      await expect(db.query("select academy_quiz_submit($1, $2)", [s.attempt_id, wrong])).rejects.toThrow(/already_submitted/);
    });
  });
  it("aprova com as respostas certas e concede conquista do módulo", async () => {
    const mid = (await one("select id from academy_modules where slug='m01-mercado'")).id as string;
    const s = await as(STU, async () => (await one("select academy_quiz_start('module', $1) r", [mid])).r as { attempt_id: string; questions: { id: string }[] });
    const ans = Object.fromEntries((await db.query<{ id: string; answer: string }>("select id::text, answer from academy_questions where id = any($1::uuid[])", [s.questions.map((q) => q.id)])).rows.map((r) => [r.id, r.answer]));
    await as(STU, async () => {
      const r = (await one("select academy_quiz_submit($1, $2) r", [s.attempt_id, ans])).r as { passed: boolean; score_pct: number; achievements: string[] };
      expect(r.passed).toBe(true); expect(Number(r.score_pct)).toBe(100); expect(r.achievements).toContain("module:m01-mercado");
    });
  });
  it("avaliação final bloqueada enquanto houver aulas pendentes", async () => {
    await as(STU, async () => {
      const r = (await one("select academy_quiz_start('final', null) r")).r as { ok: boolean; error: string };
      expect(r.ok).toBe(false); expect(r.error).toBe("lessons_pending");
    });
  });
  it("Trading Lab corrige zona, níveis e simula a operação (stop primeiro)", async () => {
    await as(STU, async () => {
      const t = (await one("select academy_lab_submit('risco-tamanho', $1) r", [{ t1: 20, t2: 10, t3: 100, t4: "a" }])).r as { pct: number };
      expect(Number(t.pct)).toBe(100);
      const ob = (await one("select data from academy_lab_challenges where id='smc-ob-trade'")).data as { candles: { l: number; h: number }[] };
      const k = ob.candles[15];
      const r = (await one("select academy_lab_submit('smc-ob-trade', $1) r", [{ t1: { lo: k.l, hi: k.h }, t2: { side: "long", entry: k.h, stop: k.l - 0.5, tp: k.h + 3 * (k.h - k.l + 0.5), risk_pct: 1, capital: 1000, leverage: 3 } }])).r as { pct: number; trade: { rr: number; result: string }; reveal: { candles: unknown[] } };
      expect(Number(r.pct)).toBeGreaterThan(80); expect(Number(r.trade.rr)).toBeGreaterThanOrEqual(2); expect(["alvo", "stop", "aberta", "nao_executada"]).toContain(r.trade.result);
      expect(r.reveal.candles.length).toBeGreaterThan(5);
    });
  });
  it("certificado: não elegível agora; validação pública por código; admin emite e revoga com auditoria", async () => {
    await as(STU, async () => {
      const r = (await one("select academy_issue_certificate('Aluno de Teste') r")).r as { ok: boolean; error: string };
      expect(r.ok).toBe(false); expect(r.error).toBe("not_eligible");
    });
    const admins = await db.query("select 1 from information_schema.tables where table_name='app_admins'");
    if (!admins.rows.length) return;
    const code = await as(ADM, async () => (await one("select admin_academy_issue_certificate($1, 'Aluno de Teste', 21.5) c", [STU])).c as string);
    expect(code).toMatch(/^TA-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    const v = await as(null, async () => (await one("select academy_verify_certificate($1) v", [code.toLowerCase()])).v as Record<string, unknown>);
    expect(v).toMatchObject({ found: true, valid: true, full_name: "Aluno de Teste" });
    await as(STU, async () => { await expect(db.query("update academy_certificates set full_name='X Y Z' where code=$1", [code])).rejects.toThrow(); });
    await as(ADM, async () => { await db.query("select admin_academy_revoke_certificate($1, 'teste de revogação')", [code]); });
    const v2 = await as(null, async () => (await one("select academy_verify_certificate($1) v", [code])).v as Record<string, unknown>);
    expect(v2).toMatchObject({ found: true, valid: false, status: "revoked" });
    expect(Number((await one("select count(*)::int n from admin_audit_logs where action like 'academy.certificate.%'")).n)).toBe(2);
  });
  it("não-admin não consegue editar conteúdo", async () => {
    await as(STU, async () => { await expect(db.query("select admin_academy_save_module($1)", [{ slug: "x-test", title: "Teste" }])).rejects.toThrow(); });
  });
});

describe("importação pelo painel", () => {
  it("admin_academy_import reaplica o mesmo conteúdo sem duplicar (ids idênticos aos da migração 20)", async () => {
    const before = await one("select (select count(*) from academy_lessons)::int l, (select count(*) from academy_questions)::int q, (select count(*) from academy_lab_challenges)::int c");
    const seed = JSON.parse(readFileSync(join("lib", "academy", "seed-data.json"), "utf8"));
    const r = await as(ADM, async () => (await one("select admin_academy_import($1) r", [seed])).r as Record<string, number>);
    expect(r.modules).toBe(9);
    const after = await one("select (select count(*) from academy_lessons)::int l, (select count(*) from academy_questions)::int q, (select count(*) from academy_lab_challenges)::int c");
    expect(after).toEqual(before);
    await as(STU, async () => { await expect(db.query("select admin_academy_import($1)", [{ modules: [] }])).rejects.toThrow(); });
  });
});

describe("bootstrap automático (Academy vazia)", () => {
  it("o hash gravado na migração 22 é o do pacote oficial atual", async () => {
    const seed = readFileSync(join("lib", "academy", "seed-data.json"), "utf8");
    const r = await one("select md5(($1::jsonb)::text) = (select v from academy_meta where k = 'seed_md5') ok", [seed]);
    expect(r.ok).toBe(true);
  });
  it("recusa com conteúdo existente e recusa pacote diferente do oficial", async () => {
    const seed = JSON.parse(readFileSync(join("lib", "academy", "seed-data.json"), "utf8"));
    await as(null, async () => { expect(((await one("select academy_bootstrap($1) r", [seed])).r as { error: string }).error).toBe("not_empty"); });
    await db.exec("delete from academy_lab_challenges; delete from academy_questions; delete from academy_modules;");
    await as(null, async () => { expect(((await one("select academy_bootstrap($1) r", [{ modules: [] }])).r as { error: string }).error).toBe("invalid_payload"); });
    expect((await one("select count(*)::int n from academy_modules")).n).toBe(0);
  });
  it("com a Academy vazia, qualquer visitante carrega o pacote oficial uma vez", async () => {
    const seed = JSON.parse(readFileSync(join("lib", "academy", "seed-data.json"), "utf8"));
    const r = await as(null, async () => (await one("select academy_bootstrap($1) r", [seed])).r as Record<string, unknown>);
    expect(r.ok).toBe(true); expect(r.modules).toBe(9);
    expect((await one("select count(*)::int n from academy_lessons where status = 'published'")).n).toBeGreaterThan(150);
    await as(null, async () => { expect(((await one("select academy_bootstrap($1) r", [seed])).r as { error: string }).error).toBe("not_empty"); });
  });
});

