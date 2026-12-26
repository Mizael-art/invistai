import { cache } from "react";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";

/** Leituras da TRADEON Academy. Conteúdo publicado é público (RLS); progresso só do próprio usuário. */
export interface AcModule { id: string; slug: string; position: number; code: string; title: string; subtitle: string | null; description: string | null; objectives: string[]; level: string; est_minutes: number; completion_rule: string | null; pass_pct: number; exam_size: number; required: boolean; status: string }
export interface AcLessonLite { id: string; module_id: string; slug: string; position: number; title: string; level: string; est_minutes: number; required: boolean; status: string; lab_tags: string[] }
export interface AcLesson extends AcLessonLite { objective: string | null; intro: string | null; body: string; summary: string | null; glossary: { term: string; def: string }[]; exercises: { q: string; hint: string; answer: string }[] }
export interface AcResource { id: string; module_id: string | null; lesson_id: string | null; kind: string; title: string; channel: string | null; description: string | null; url: string; duration: string | null; verified_at: string | null; position: number }
export interface AcProgress {
  lessons: Record<string, { status: string; seconds: number; completed_at: string | null; updated_at: string }>;
  user: { last_lesson_id: string | null; total_seconds: number; study_days: number; streak_days: number; best_streak: number; last_study_date: string | null } | null;
  achievements: { key: string; earned_at: string }[];
  modulesPassed: Record<string, { best: number; attempts: number; passed: boolean }>;
  finalPassed: boolean; lab: { challenge_id: string; best: number; attempts: number; last: string }[];
  history: { kind: string; title: string; at: string; detail: string }[];
}
export interface AcRequirements { lessons_required: number; lessons_done: number; modules_required: number; modules_passed: number; final_passed: boolean; lab_required: number; lab_done: number; lab_avg_pct: number; lab_min_avg_pct: number; eligible: boolean; certificate: AcCertificate | null }
export interface AcCertificate { id: string; code: string; full_name: string; course: string; hours: number; completed_at: string; issued_at: string; status: string }

const MOD_COLS = "id,slug,position,code,title,subtitle,description,objectives,level,est_minutes,completion_rule,pass_pct,exam_size,required,status";
const LES_LITE = "id,module_id,slug,position,title,level,est_minutes,required,status,lab_tags";

async function loadCatalog(): Promise<{ modules: AcModule[]; lessons: AcLessonLite[] } | null> {
  const sb = await getSupabase(); if (!sb) return null;
  const [m, l] = await Promise.all([
    sb.from("academy_modules").select(MOD_COLS).eq("status", "published").order("position"),
    sb.from("academy_lessons").select(LES_LITE).eq("status", "published").order("position"),
  ]);
  if (m.error || l.error) return null;
  if ((m.data ?? []).length === 0 && Date.now() - bootAt > 600_000) {
    // Banco sem conteúdo: carrega o pacote oficial uma vez (o banco só aceita o pacote oficial e só com a Academy vazia).
    bootAt = Date.now();
    const seed = (await import("@/lib/academy/seed-data.json")).default;
    const b = await sb.rpc("academy_bootstrap", { p: seed });
    if (b.error) console.error("academy bootstrap", b.error.code, b.error.message?.slice(0, 200));
    else if ((b.data as { ok?: boolean } | null)?.ok) return loadCatalog();
  }
  return { modules: (m.data ?? []) as AcModule[], lessons: (l.data ?? []) as AcLessonLite[] };
}
let bootAt = 0;
export const getCatalog = cache(loadCatalog);

export async function getLesson(slug: string): Promise<{ lesson: AcLesson; resources: AcResource[] } | null> {
  if (!/^[a-z0-9-]{2,70}$/.test(slug)) return null;
  const sb = await getSupabase(); if (!sb) return null;
  const { data } = await sb.from("academy_lessons").select(`${LES_LITE},objective,intro,body,summary,glossary,exercises`).eq("slug", slug).maybeSingle();
  if (!data) return null;
  const { data: r } = await sb.from("academy_resources").select("*").eq("lesson_id", data.id).eq("status", "published").order("position");
  return { lesson: data as AcLesson, resources: (r ?? []) as AcResource[] };
}
export async function getModuleResources(moduleId: string): Promise<AcResource[]> {
  const sb = await getSupabase(); if (!sb) return [];
  const { data } = await sb.from("academy_resources").select("*").eq("module_id", moduleId).eq("status", "published").order("position");
  return (data ?? []) as AcResource[];
}
export const getGlossary = cache(async (): Promise<{ term: string; def: string; lesson: string; module: string }[]> => {
  const sb = await getSupabase(); if (!sb) return [];
  const { data } = await sb.from("academy_lessons").select("slug,glossary,module:academy_modules(slug)").eq("status", "published");
  const seen = new Map<string, { term: string; def: string; lesson: string; module: string }>();
  for (const r of (data ?? []) as unknown as { slug: string; glossary: { term: string; def: string }[]; module: { slug: string } | null }[])
    for (const g of r.glossary ?? []) { const k = g.term.toLowerCase(); if (!seen.has(k)) seen.set(k, { ...g, lesson: r.slug, module: r.module?.slug ?? "" }); }
  return [...seen.values()].sort((a, b) => a.term.localeCompare(b.term, "pt-BR"));
});

export const getProgress = cache(async (): Promise<AcProgress | null> => {
  const user = await getSessionUser(); if (!user) return null;
  const sb = await getSupabase(); if (!sb) return null;
  const [lp, up, ach, qa, la] = await Promise.all([
    sb.from("academy_lesson_progress").select("lesson_id,status,seconds,completed_at,updated_at").eq("user_id", user.id),
    sb.from("academy_user_progress").select("last_lesson_id,total_seconds,study_days,streak_days,best_streak,last_study_date").eq("user_id", user.id).maybeSingle(),
    sb.from("academy_achievements").select("key,earned_at").eq("user_id", user.id).order("earned_at", { ascending: false }),
    sb.from("academy_quiz_attempts").select("scope,module_id,score_pct,passed,submitted_at").eq("user_id", user.id).not("submitted_at", "is", null).order("submitted_at", { ascending: false }).limit(300),
    sb.from("academy_lab_attempts").select("challenge_id,score,max_score,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(500),
  ]);
  const lessons: AcProgress["lessons"] = {};
  for (const r of (lp.data ?? []) as { lesson_id: string; status: string; seconds: number; completed_at: string | null; updated_at: string }[]) lessons[r.lesson_id] = r;
  const modulesPassed: AcProgress["modulesPassed"] = {}; let finalPassed = false; const history: AcProgress["history"] = [];
  for (const a of (qa.data ?? []) as { scope: string; module_id: string | null; score_pct: number; passed: boolean; submitted_at: string }[]) {
    if (a.scope === "final" && a.passed) finalPassed = true;
    if (a.scope === "module" && a.module_id) { const m = (modulesPassed[a.module_id] ??= { best: 0, attempts: 0, passed: false }); m.best = Math.max(m.best, Number(a.score_pct)); m.attempts++; m.passed ||= a.passed; }
    if (a.scope !== "lesson") history.push({ kind: "quiz", title: a.scope === "final" ? "Avaliação geral" : "Avaliação de módulo", at: a.submitted_at, detail: `${Number(a.score_pct).toLocaleString("pt-BR")}% · ${a.passed ? "aprovado" : "não aprovado"}` });
  }
  const labMap = new Map<string, { challenge_id: string; best: number; attempts: number; last: string }>();
  for (const a of (la.data ?? []) as { challenge_id: string; score: number; max_score: number; created_at: string }[]) {
    const pct = Number(a.score) / Number(a.max_score) * 100; const e = labMap.get(a.challenge_id);
    if (!e) labMap.set(a.challenge_id, { challenge_id: a.challenge_id, best: pct, attempts: 1, last: a.created_at }); else { e.best = Math.max(e.best, pct); e.attempts++; }
  }
  for (const r of Object.entries(lessons)) if (r[1].completed_at) history.push({ kind: "lesson", title: r[0], at: r[1].completed_at, detail: "Aula concluída" });
  history.sort((a, b) => b.at.localeCompare(a.at));
  return { lessons, user: (up.data as AcProgress["user"]) ?? null, achievements: (ach.data ?? []) as AcProgress["achievements"], modulesPassed, finalPassed, lab: [...labMap.values()], history: history.slice(0, 40) };
});

export async function getRequirements(): Promise<AcRequirements | null> {
  if (!(await getSessionUser())) return null;
  const sb = await getSupabase(); if (!sb) return null;
  const { data, error } = await sb.rpc("academy_requirements"); return error ? null : (data as AcRequirements);
}

export interface LabChallengeRow { id: string; position: number; category: string; difficulty: string; kind: string; title: string; prompt: string; lesson_tags: string[]; data: LabData }
export interface LabData { symbol: string; tf: string; data_kind: string; context: string | null; candles: { o: number; h: number; l: number; c: number; v: number }[]; ema: number[] | null; pane: "volume" | "rsi" | "macd" | null; tasks: { id: string; type: string; prompt: string; options?: { id: string; text: string }[]; unit?: string; help?: string; min?: number; max?: number }[] }
export const listChallenges = cache(async (): Promise<Omit<LabChallengeRow, "data">[]> => {
  const sb = await getSupabase(); if (!sb) return [];
  const { data } = await sb.from("academy_lab_challenges").select("id,position,category,difficulty,kind,title,prompt,lesson_tags").eq("status", "published").order("position");
  return (data ?? []) as Omit<LabChallengeRow, "data">[];
});
export async function getChallenge(id: string): Promise<LabChallengeRow | null> {
  if (!/^[a-z0-9-]{3,61}$/.test(id)) return null;
  const sb = await getSupabase(); if (!sb) return null;
  const { data } = await sb.from("academy_lab_challenges").select("*").eq("id", id).eq("status", "published").maybeSingle();
  return (data as LabChallengeRow) ?? null;
}

export async function verifyCertificate(code: string): Promise<Record<string, unknown> | null> {
  const sb = await getSupabase(); if (!sb) return null;
  const { data, error } = await sb.rpc("academy_verify_certificate", { p_code: code }); return error ? null : (data as Record<string, unknown>);
}
