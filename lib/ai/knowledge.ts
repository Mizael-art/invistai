import type { SupabaseClient } from "@supabase/supabase-js";

/** Base de conhecimento da TRADEON AI: divisão de documentos em trechos e leitura pelo servidor (protegida pelo segredo). */
export function chunkText(text: string, max = 1200): string[] {
  const clean = text.replace(/\r/g, "").replace(/\t/g, " ").replace(/[  ]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!clean) return [];
  const paras = clean.split(/\n\s*\n|(?=\n#{1,6} )|(?=\n=+\n)/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = []; let cur = "";
  const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ""; };
  for (const p of paras) {
    if (p.length > max) {                                   // parágrafo enorme: quebra por frases
      push(); let buf = "";
      for (const s of p.split(/(?<=[.!?;:])\s+/)) { if ((buf + " " + s).length > max && buf) { out.push(buf.trim()); buf = ""; } buf += (buf ? " " : "") + (s.length > max ? s.slice(0, max) : s); }
      if (buf.trim()) out.push(buf.trim()); continue;
    }
    if ((cur + "\n\n" + p).length > max) push();
    cur += (cur ? "\n\n" : "") + p;
  }
  push();
  return out.map((c) => c.slice(0, 4000));
}
export interface KbDoc { title: string; content: string }
export interface Training { instructions: string; examples: { q: string; a: string }[]; docs: number; all?: KbDoc[] }
export interface KbHit { title: string; source: string | null; content: string; rank: number }
/** Tudo o que está em Admin → Treinar IA. Fica 2 minutos na memória do servidor; se a leitura completa falhar, cai para a configuração simples. */
let memo: { at: number; v: Training } | null = null;
export const resetTraining = () => { memo = null; };
export async function loadTraining(sb: SupabaseClient, secret: string | undefined): Promise<Training> {
  if (!secret) return { instructions: "", examples: [], docs: 0 };
  if (memo && Date.now() - memo.at < 120_000) return memo.v;
  const r = await sb.rpc("ai_kb_all", { secret }); if (!r.error && r.data) { memo = { at: Date.now(), v: r.data as Training }; return memo.v; }
  const { data, error } = await sb.rpc("ai_training_config", { secret }); if (error || !data) return { instructions: "", examples: [], docs: 0 };
  return data as Training;
}
/** Limite de texto que mandamos inteiro (cerca de 60 mil tokens). */
const FULL_MAX = 240_000;
export const kbSize = (t: Training | null) => (t?.all ?? []).reduce((s, d) => s + d.content.length, 0);
/** Este modelo consegue ler a base inteira? Groq e Cerebras grátis têm poucos tokens por minuto e recusariam. */
export const readsAll = (baseUrl: string, t: Training | null) => { const n = kbSize(t); return n > 0 && n <= FULL_MAX && !/groq|cerebras/i.test(baseUrl); };
/** Quem lê tudo vai na frente; a ordem entre os demais não muda. */
export const readersFirst = <T extends { baseUrl: string }>(chain: T[], t: Training | null): T[] => (kbSize(t) ? [...chain.filter((e) => readsAll(e.baseUrl, t)), ...chain.filter((e) => !readsAll(e.baseUrl, t))] : chain);
/** Lista dos assuntos da base, para o modelo pequeno saber o que existe. */
export const kbTopics = (t: Training | null, max = 1200) => { const o = (t?.all ?? []).flatMap((d) => [...d.content.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim())); let s = ""; for (const x of o) { if (s.length + x.length + 2 > max) break; s += (s ? "; " : "") + x; } return s; };
export async function kbSearch(sb: SupabaseClient, secret: string | undefined, q: string, k = 4): Promise<KbHit[]> {
  if (!secret || !q.trim()) return [];
  const { data, error } = await sb.rpc("ai_kb_search", { secret, q: q.slice(0, 500), k }); if (error || !data) return [];
  return data as KbHit[];
}
