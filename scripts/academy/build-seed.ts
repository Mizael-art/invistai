/** Gera a migração de conteúdo da TRADEON Academy a partir de content/academy/*.md e lib/academy/lab.ts.
 *  Uso: node --experimental-strip-types scripts/academy/build-seed.ts
 *  Saída: supabase/migrations/20260101000020_academy_seed.sql (idempotente: upsert por slug/id determinístico). */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { parseCurriculum, validate, type Question, type Video } from "../../lib/academy/parse.ts";
import { CHALLENGES, buildChallenge } from "../../lib/academy/lab.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dir = join(root, "content", "academy");
export function loadCurriculum() {
  return parseCurriculum(readdirSync(dir).filter((f) => f.endsWith(".md")).map((name) => ({ name, text: readFileSync(join(dir, name), "utf8") })));
}

const q = (s: string | null | undefined) => (s === null || s === undefined || s === "" ? "null" : `'${s.replace(/'/g, "''")}'`);
const j = (v: unknown) => `${q(JSON.stringify(v))}::jsonb`;
const arr = (a: string[]) => (a.length ? `array[${a.map(q).join(",")}]::text[]` : `'{}'::text[]`);
const uid = (k: string) => `md5(${q(k)})::uuid`;

export function buildSql(): string {
  const c = loadCurriculum(); const errs = validate(c);
  if (errs.length) throw new Error("Conteúdo inválido:\n" + errs.join("\n"));
  const out: string[] = ["-- GERADO por scripts/academy/build-seed.ts — não edite à mão. Conteúdo inicial da TRADEON Academy (editável depois pelo painel).", "set check_function_bodies = off;"];
  const qrow = (id: string, q0: Question, scope: string, mod: string | null, les: string | null) =>
    `insert into public.academy_questions (id, module_id, lesson_id, scope, kind, prompt, options, answer, explanation, chart, difficulty, status) values (${uid(id)}, ${mod ? `(select id from public.academy_modules where slug = ${q(mod)})` : "null"}, ${les ? `(select id from public.academy_lessons where slug = ${q(les)})` : "null"}, ${q(scope)}, ${q(q0.kind)}, ${q(q0.prompt)}, ${j(q0.options)}, ${q(q0.answer)}, ${q(q0.explanation)}, ${q0.chart ? j({ preset: q0.chart }) : "null"}, ${q0.difficulty}, 'published')
  on conflict (id) do update set kind = excluded.kind, prompt = excluded.prompt, options = excluded.options, answer = excluded.answer, explanation = excluded.explanation, chart = excluded.chart, difficulty = excluded.difficulty, status = 'published', updated_at = now();`;
  const res = (v: Video, i: number, mod: string | null, les: string | null) =>
    `insert into public.academy_resources (module_id, lesson_id, kind, title, channel, description, url, duration, verified_at, position) values (${mod ? `(select id from public.academy_modules where slug = ${q(mod)})` : "null"}, ${les ? `(select id from public.academy_lessons where slug = ${q(les)})` : "null"}, ${q(v.kind)}, ${q(v.title)}, ${q(v.channel)}, ${q(v.description)}, ${q(v.url)}, ${q(v.duration)}, ${v.verified ? q(v.verified) + "::date" : "null"}, ${i});`;
  for (const m of c.modules) {
    const est = m.lessons.reduce((a, l) => a + l.minutes, 0);
    out.push(`insert into public.academy_modules (id, slug, position, code, title, subtitle, description, objectives, level, est_minutes, completion_rule, pass_pct, exam_size, required, status) values (${uid("m:" + m.slug)}, ${q(m.slug)}, ${m.position}, ${q(m.code)}, ${q(m.title)}, ${q(m.subtitle)}, ${q(m.description)}, ${arr(m.objectives)}, ${q(m.level)}, ${est}, ${q(m.completion)}, ${m.pass_pct}, ${m.exam_size}, ${m.required}, ${q(m.status)})
  on conflict (slug) do update set position = excluded.position, code = excluded.code, title = excluded.title, subtitle = excluded.subtitle, description = excluded.description, objectives = excluded.objectives, level = excluded.level, est_minutes = excluded.est_minutes, completion_rule = excluded.completion_rule, pass_pct = excluded.pass_pct, exam_size = excluded.exam_size, required = excluded.required, status = excluded.status, updated_at = now();`);
    m.lessons.forEach((l, i) => {
      out.push(`insert into public.academy_lessons (id, module_id, slug, position, title, level, est_minutes, objective, intro, body, summary, glossary, exercises, lab_tags, required, status) values (${uid("l:" + l.slug)}, (select id from public.academy_modules where slug = ${q(m.slug)}), ${q(l.slug)}, ${i + 1}, ${q(l.title)}, ${q(l.level)}, ${l.minutes}, ${q(l.objective)}, ${q(l.intro)}, ${q(l.body)}, ${q(l.summary)}, ${j(l.glossary)}, ${j(l.exercises)}, ${arr(l.lab)}, ${l.required}, ${q(l.status)})
  on conflict (slug) do update set module_id = excluded.module_id, position = excluded.position, title = excluded.title, level = excluded.level, est_minutes = excluded.est_minutes, objective = excluded.objective, intro = excluded.intro, body = excluded.body, summary = excluded.summary, glossary = excluded.glossary, exercises = excluded.exercises, lab_tags = excluded.lab_tags, required = excluded.required, status = excluded.status, updated_at = now();`);
    });
    out.push(`delete from public.academy_resources where module_id = (select id from public.academy_modules where slug = ${q(m.slug)}) or lesson_id in (select l.id from public.academy_lessons l join public.academy_modules mm on mm.id = l.module_id where mm.slug = ${q(m.slug)});`);
    m.videos.forEach((v, i) => out.push(res(v, i, m.slug, null)));
    for (const l of m.lessons) {
      l.videos.forEach((v, i) => out.push(res(v, i, null, l.slug)));
      l.quiz.forEach((qq, i) => out.push(qrow(`q:${l.slug}:${i}`, qq, "lesson", null, l.slug)));
    }
    m.exam.forEach((qq, i) => out.push(qrow(`q:${m.slug}:exam:${i}`, qq, "module", m.slug, null)));
  }
  c.final.forEach((qq, i) => out.push(qrow(`q:final:${i}`, qq, "final", null, null)));
  CHALLENGES.forEach((ch, i) => {
    const b = buildChallenge(ch);
    out.push(`insert into public.academy_lab_challenges (id, position, category, difficulty, kind, title, prompt, data, lesson_tags, status) values (${q(ch.id)}, ${i + 1}, ${q(ch.category)}, ${q(ch.difficulty)}, ${q(ch.kind)}, ${q(ch.title)}, ${q(ch.prompt)}, ${j(b.data)}, ${arr(ch.lesson_tags)}, 'published')
  on conflict (id) do update set position = excluded.position, category = excluded.category, difficulty = excluded.difficulty, kind = excluded.kind, title = excluded.title, prompt = excluded.prompt, data = excluded.data, lesson_tags = excluded.lesson_tags, updated_at = now();`);
    out.push(`insert into public.academy_lab_keys (challenge_id, key, reveal) values (${q(ch.id)}, ${j(b.key)}, ${j(b.reveal)}) on conflict (challenge_id) do update set key = excluded.key, reveal = excluded.reveal;`);
  });
  return out.join("\n") + "\n";
}

const md5uuid = (k: string) => { const h = createHash("md5").update(k).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
/** Mesmo conteúdo em JSON, para a importação pelo painel (admin_academy_import). */
export function buildPayload() {
  const c = loadCurriculum(); const errs = validate(c); if (errs.length) throw new Error(errs.join("\n"));
  const questions: Record<string, unknown>[] = [];
  const qj = (id: string, q0: Question, scope: string, module: string | null, lesson: string | null) => questions.push({ id: md5uuid(id), scope, module, lesson, kind: q0.kind, prompt: q0.prompt, options: q0.options, answer: q0.answer, explanation: q0.explanation, chart: q0.chart ? { preset: q0.chart } : null, difficulty: q0.difficulty });
  const rj = (v: Video, i: number, lesson: string | null) => ({ lesson, kind: v.kind, title: v.title, channel: v.channel || null, description: v.description || null, url: v.url, duration: v.duration || null, verified_at: v.verified || null, position: i });
  const modules = c.modules.map((m) => {
    m.lessons.forEach((l) => l.quiz.forEach((q0, i) => qj(`q:${l.slug}:${i}`, q0, "lesson", null, l.slug)));
    m.exam.forEach((q0, i) => qj(`q:${m.slug}:exam:${i}`, q0, "module", m.slug, null));
    return { id: md5uuid("m:" + m.slug), slug: m.slug, position: m.position, code: m.code, title: m.title, subtitle: m.subtitle || null, description: m.description || null, objectives: m.objectives, level: m.level,
      est_minutes: m.lessons.reduce((a, l) => a + l.minutes, 0), completion_rule: m.completion || null, pass_pct: m.pass_pct, exam_size: m.exam_size, required: m.required, status: m.status,
      lessons: m.lessons.map((l, i) => ({ id: md5uuid("l:" + l.slug), slug: l.slug, position: i + 1, title: l.title, level: l.level, est_minutes: l.minutes, objective: l.objective || null, intro: l.intro || null, body: l.body, summary: l.summary || null, glossary: l.glossary, exercises: l.exercises, lab_tags: l.lab, required: l.required, status: l.status })),
      resources: [...m.videos.map((v, i) => rj(v, i, null)), ...m.lessons.flatMap((l) => l.videos.map((v, i) => rj(v, i, l.slug)))] };
  });
  c.final.forEach((q0, i) => qj(`q:final:${i}`, q0, "final", null, null));
  const labs = CHALLENGES.map((ch, i) => { const b = buildChallenge(ch); return { id: ch.id, position: i + 1, category: ch.category, difficulty: ch.difficulty, kind: ch.kind, title: ch.title, prompt: ch.prompt, data: b.data, lesson_tags: ch.lesson_tags, key: b.key, reveal: b.reveal }; });
  return { modules, questions, labs };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const sql = buildSql();
  writeFileSync(join(root, "supabase", "migrations", "20260101000020_academy_seed.sql"), sql);
  writeFileSync(join(root, "lib", "academy", "seed-data.json"), JSON.stringify(buildPayload()));
  console.log(`ok: ${(sql.length / 1024).toFixed(0)} KB`);
}
