/** Leitor do formato de conteúdo da TRADEON Academy (content/academy/*.md).
 *  Formato (linha a linha):
 *    @@module <slug>        → começa um módulo; linhas "chave: valor" logo abaixo são metadados
 *    @@lesson <slug>        → começa uma aula do módulo atual
 *    @@exam                 → questões da avaliação do módulo (escopo "module")
 *    @@final                → questões da avaliação geral (escopo "final")
 *    @<secao>               → seção de texto: description | intro | body | summary | glossary | exercises | videos | quiz
 *  Questões: "? [mc|tf|chart|calc|scenario|structure] enunciado", "- (x) alternativa correta :: por quê", "- ( ) errada :: por quê",
 *            "= explicação" e, opcional, "~ chart <preset>". Em [tf] as alternativas são geradas: "- (x) Verdadeiro :: ..." etc.
 *  Glossário: "Termo: definição". Exercícios: "? pergunta" / "! dica" / "> resposta". Vídeos: "- título | canal | url | descrição | duração | verificado(AAAA-MM-DD)".
 *  Sem dependências (usado pelo script de seed e pelos testes). */

export type Level = "iniciante" | "intermediario" | "avancado";
export interface QOption { id: string; text: string; why: string }
export interface Question { kind: string; prompt: string; options: QOption[]; answer: string; explanation: string; chart?: string; difficulty: number }
export interface Video { title: string; channel: string; url: string; description: string; duration: string; verified: string; kind: "video" | "link" | "search" }
export interface Lesson {
  slug: string; title: string; level: Level; minutes: number; objective: string; intro: string; body: string; summary: string;
  glossary: { term: string; def: string }[]; exercises: { q: string; hint: string; answer: string }[]; videos: Video[]; quiz: Question[]; lab: string[]; required: boolean; status: string;
}
export interface Module {
  slug: string; position: number; code: string; title: string; subtitle: string; description: string; objectives: string[]; level: Level; completion: string;
  pass_pct: number; exam_size: number; required: boolean; status: string; videos: Video[]; lessons: Lesson[]; exam: Question[];
}
export interface Curriculum { modules: Module[]; final: Question[] }

const LEVELS = ["iniciante", "intermediario", "avancado"];
const lvl = (s: string | undefined, d: Level = "iniciante"): Level => (s && LEVELS.includes(s) ? (s as Level) : d);

function parseVideos(lines: string[]): Video[] {
  return lines.filter((l) => l.trim().startsWith("-")).map((l) => {
    const [title = "", channel = "", url = "", description = "", duration = "", verified = ""] = l.trim().slice(1).split("|").map((x) => x.trim());
    const kind: Video["kind"] = /youtube\.com\/results/.test(url) ? "search" : /youtube\.com\/(watch|playlist)|youtu\.be\//.test(url) ? "video" : "link";
    return { title, channel, url, description, duration, verified, kind };
  });
}

function parseQuestions(lines: string[], where: string): Question[] {
  const out: Question[] = []; let q: Question | null = null; let n = 0;
  const push = () => { if (q) { if (q.kind === "tf" && !q.options.length) throw new Error(`${where}: questão V/F sem alternativas`); out.push(q); } };
  for (const raw of lines) {
    const line = raw.trim(); if (!line) continue;
    const mq = /^\?\s*(?:\[(\w+)(?::(\d))?\])?\s*(.+)$/.exec(line);
    if (mq) { push(); n = 0; q = { kind: mq[1] ?? "mc", prompt: mq[3], options: [], answer: "", explanation: "", difficulty: Number(mq[2] ?? 1) }; continue; }
    if (!q) continue;
    const mo = /^-\s*\((x| )\)\s*(.+?)(?:\s*::\s*(.+))?$/.exec(line);
    if (mo) { const id = String.fromCharCode(97 + n++); q.options.push({ id, text: mo[2].trim(), why: (mo[3] ?? "").trim() }); if (mo[1] === "x") q.answer = id; continue; }
    if (line.startsWith("=")) { q.explanation = (q.explanation ? q.explanation + " " : "") + line.slice(1).trim(); continue; }
    if (line.startsWith("~ chart")) { q.chart = line.replace(/^~\s*chart\s*/, "").trim(); continue; }
    q.prompt += " " + line;
  }
  push();
  for (const x of out) {
    if (x.options.length < 2) throw new Error(`${where}: questão com menos de 2 alternativas: ${x.prompt.slice(0, 60)}`);
    if (!x.answer) throw new Error(`${where}: questão sem alternativa correta: ${x.prompt.slice(0, 60)}`);
    if (!x.explanation) throw new Error(`${where}: questão sem explicação: ${x.prompt.slice(0, 60)}`);
  }
  return out;
}

export function parseCurriculum(files: { name: string; text: string }[]): Curriculum {
  const modules: Module[] = []; const final: Question[] = [];
  for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    let mod: Module | null = null; let les: Lesson | null = null; let mode: "module" | "lesson" | "exam" | "final" | null = null;
    let section: string | null = null; let buf: string[] = []; let meta = true;
    const flush = () => {
      if (!section) { buf = []; return; }
      const text = buf.join("\n").replace(/^\n+|\s+$/g, "");
      const where = `${f.name}:${les?.slug ?? mod?.slug ?? "?"}:${section}`;
      if (mode === "exam" && mod) mod.exam.push(...parseQuestions(buf, where));
      else if (mode === "final") final.push(...parseQuestions(buf, where));
      else if (mode === "module" && mod) {
        if (section === "description") mod.description = text; else if (section === "videos") mod.videos.push(...parseVideos(buf));
      } else if (mode === "lesson" && les) {
        if (section === "glossary") les.glossary = buf.map((l) => /^\s*-?\s*([^:]{1,80}):\s*(.+)$/.exec(l)).filter(Boolean).map((m) => ({ term: m![1].trim(), def: m![2].trim() }));
        else if (section === "exercises") {
          const ex: Lesson["exercises"] = [];
          for (const l of buf.map((x) => x.trim()).filter(Boolean)) {
            if (l.startsWith("?")) ex.push({ q: l.slice(1).trim(), hint: "", answer: "" });
            else if (l.startsWith("!") && ex.length) ex[ex.length - 1].hint = l.slice(1).trim();
            else if (l.startsWith(">") && ex.length) ex[ex.length - 1].answer = (ex[ex.length - 1].answer + " " + l.slice(1).trim()).trim();
          }
          les.exercises = ex;
        } else if (section === "videos") les.videos = parseVideos(buf);
        else if (section === "quiz") les.quiz = parseQuestions(buf, where);
        else if (["intro", "body", "summary"].includes(section)) (les as unknown as Record<string, string>)[section] = text;
      }
      buf = []; section = null;
    };
    const lines = f.text.replace(/\r/g, "").split("\n");
    for (const line of lines) {
      const top = /^@@(module|lesson|exam|final)\s*([a-z0-9-]*)\s*$/.exec(line);
      if (top) {
        flush(); meta = true; const [, kind, slug] = top;
        if (kind === "module") {
          mod = { slug, position: modules.length + 1, code: "", title: "", subtitle: "", description: "", objectives: [], level: "iniciante", completion: "", pass_pct: 70, exam_size: 10, required: true, status: "published", videos: [], lessons: [], exam: [] };
          modules.push(mod); mode = "module"; les = null;
        } else if (kind === "lesson") {
          if (!mod) throw new Error(`${f.name}: aula fora de módulo (${slug})`);
          les = { slug, title: "", level: mod.level, minutes: 8, objective: "", intro: "", body: "", summary: "", glossary: [], exercises: [], videos: [], quiz: [], lab: [], required: true, status: mod.status };
          mod.lessons.push(les); mode = "lesson";
        } else if (kind === "exam") { if (!mod) throw new Error(`${f.name}: @@exam fora de módulo`); mode = "exam"; section = "exam"; meta = false; les = null; }
        else { mode = "final"; section = "final"; meta = false; les = null; }
        continue;
      }
      const sec = /^@([a-z]+)\s*$/.exec(line);
      if (sec && mode !== "exam" && mode !== "final") { flush(); meta = false; section = sec[1]; continue; }
      if (meta && (mode === "module" || mode === "lesson")) {
        const kv = /^([a-z_]+):\s*(.*)$/.exec(line); if (!kv) continue; const [, k, v] = kv;
        if (mode === "module" && mod) {
          if (k === "objective") mod.objectives.push(v); else if (k === "title") mod.title = v; else if (k === "code") mod.code = v; else if (k === "subtitle") mod.subtitle = v;
          else if (k === "level") mod.level = lvl(v); else if (k === "completion") mod.completion = v; else if (k === "pass_pct") mod.pass_pct = Number(v); else if (k === "exam_size") mod.exam_size = Number(v);
          else if (k === "required") mod.required = v !== "false"; else if (k === "status") mod.status = v; else if (k === "position") mod.position = Number(v);
        } else if (les) {
          if (k === "title") les.title = v; else if (k === "level") les.level = lvl(v, les.level); else if (k === "minutes") les.minutes = Number(v); else if (k === "objective") les.objective = v;
          else if (k === "lab") les.lab = v.split(",").map((x) => x.trim()).filter(Boolean); else if (k === "required") les.required = v !== "false"; else if (k === "status") les.status = v;
        }
        continue;
      }
      buf.push(line);
    }
    flush();
  }
  return { modules, final };
}

/** Checagens de qualidade do conteúdo (usadas no teste e no script de seed). */
export function validate(c: Curriculum): string[] {
  const errs: string[] = []; const slugs = new Set<string>();
  for (const m of c.modules) {
    if (!m.title) errs.push(`${m.slug}: sem título`);
    if (slugs.has(m.slug)) errs.push(`slug repetido ${m.slug}`); slugs.add(m.slug);
    for (const l of m.lessons) {
      if (slugs.has(l.slug)) errs.push(`slug repetido ${l.slug}`); slugs.add(l.slug);
      if (!l.title) errs.push(`${l.slug}: sem título`);
      if (l.status === "published") {
        if (l.body.length < 400) errs.push(`${l.slug}: corpo curto demais (${l.body.length})`);
        if (!l.summary) errs.push(`${l.slug}: sem resumo`);
        if (l.quiz.length < 2) errs.push(`${l.slug}: quiz com menos de 2 questões`);
        if (!l.objective) errs.push(`${l.slug}: sem objetivo`);
      }
      for (const v of l.videos) if (!/^https:\/\//.test(v.url)) errs.push(`${l.slug}: link inválido ${v.url}`);
    }
    if (m.status === "published" && m.exam.length + m.lessons.reduce((a, l) => a + l.quiz.length, 0) < m.exam_size) errs.push(`${m.slug}: poucas questões para a avaliação`);
  }
  return errs;
}
