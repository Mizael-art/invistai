"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { acPost } from "../client";
import { Md } from "../Md";

type Mod = { id: string; slug: string; position: number; code: string; title: string; status: string; required: boolean; pass_pct: number; exam_size: number; level: string; subtitle: string | null; description: string | null; objectives: string[]; completion_rule: string | null };
type Les = { id: string; module_id: string; slug: string; position: number; title: string; status: string; est_minutes: number; required: boolean };
type Cert = { code: string; full_name: string; hours: number; issued_at: string; status: string; user_id: string; issued_by_admin: string | null; revoked_reason: string | null };
type Lab = { id: string; title: string; category: string; difficulty: string; status: string };
type Q = { id?: string; module_id?: string | null; lesson_id?: string | null; scope: string; kind: string; prompt: string; options: { id: string; text: string; why: string }[]; answer: string; explanation: string; difficulty: number; status: string; chart?: { preset?: string } | null };
type R = { id?: string; module_id?: string | null; lesson_id?: string | null; kind: string; title: string; channel: string; description: string; url: string; duration: string; verified_at: string; status?: string };
type Student = { user_id: string; email: string; name: string | null; lessons_done: number; modules_passed: number; final_passed: boolean; lab_done: number; hours: number; last_active: string; certificate: string | null; cert_status: string | null };

const ST: Record<string, string> = { draft: "Rascunho", published: "Publicado", archived: "Arquivado" };
const api = (body: Record<string, unknown>) => acPost<{ ok: boolean; data: unknown }>(body, "/api/admin/academy");
const ERRS: Record<string, string> = { admin_required: "Apenas administradores.", invalid_data: "Dados inválidos (confira slug, campos obrigatórios e a alternativa correta).", invalid_input: "Formulário incompleto.", not_found: "Não encontrado.", reason_required: "Informe o motivo.", already_certified: "O aluno já tem certificado válido." };

export function AcademyAdmin({ overview, modules, lessons, certificates, labs }: { overview: Record<string, unknown>; modules: Mod[]; lessons: Les[]; certificates: Cert[]; labs: Lab[] }) {
  const [tab, setTab] = useState<"ov" | "content" | "students" | "certs" | "lab">("ov");
  const k = (x: string) => String(overview[x] ?? 0);
  return (<>
    <div className="page-h"><div><h1>TRADEON Academy</h1><p className="mt" style={{ margin: "6px 0 0" }}>Conteúdo, avaliações, alunos e certificados. Toda alteração é auditada.</p></div></div>
    <nav className="seg" style={{ marginBottom: 16 }}>{([["ov", "Visão geral"], ["content", "Conteúdo"], ["lab", "Trading Lab"], ["students", "Alunos"], ["certs", "Certificados"]] as const).map(([id, t]) => <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{t}</button>)}</nav>
    {tab === "ov" && <>
      <ImportDefault empty={modules.length === 0} />
      <div className="cv-kpis">{([["Alunos", "students"], ["Ativos (7 dias)", "active_7d"], ["Aulas concluídas", "lessons_completed"], ["Horas estudadas", "hours"], ["Avaliações enviadas", "attempts"], ["Aprovação (módulos/final)", "pass_rate"], ["Tentativas no Lab", "lab_attempts"], ["Certificados válidos", "certificates"]] as const).map(([t, x]) => <div key={x} className="card cv-kpi"><span className="src">{t}</span><b className="num">{x === "pass_rate" ? `${k(x)}%` : k(x)}</b></div>)}</div>
      <section className="card"><h2 className="cv-h">Módulos</h2><div className="tw"><table><thead><tr><th>Módulo</th><th>Status</th><th>Aulas publicadas</th><th>Aprovados</th><th>Nota média</th></tr></thead><tbody>
        {((overview.modules as { id: string; code: string; title: string; status: string; lessons: number; passed: number; avg_score: number | null }[]) ?? []).map((m) => <tr key={m.id}><td>{m.code} · {m.title}</td><td>{ST[m.status]}</td><td>{m.lessons}</td><td>{m.passed}</td><td>{m.avg_score ?? "—"}</td></tr>)}
      </tbody></table></div></section>
    </>}
    {tab === "content" && <Content modules={modules} lessons={lessons} />}
    {tab === "lab" && <LabAdmin labs={labs} />}
    {tab === "students" && <Students />}
    {tab === "certs" && <Certs certificates={certificates} />}
  </>);
}

function useAct() {
  const router = useRouter(); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  async function run(body: Record<string, unknown>, ok = "Salvo.") {
    setBusy(true); setMsg(""); const r = await api(body); setBusy(false);
    if (!r.ok) { setMsg(ERRS[r.error] ?? "Não foi possível salvar."); return null; }
    setMsg(ok); router.refresh(); return r.data.data;
  }
  return { run, msg, busy, setMsg };
}

function Content({ modules, lessons }: { modules: Mod[]; lessons: Les[] }) {
  const [sel, setSel] = useState<{ kind: "module" | "lesson"; id: string | null; module?: string } | null>(null);
  const { run, msg, busy } = useAct();
  const move = (list: { id: string }[], i: number, d: number, kind: "module" | "lesson") => { const ids = list.map((x) => x.id); const j = i + d; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; void run({ action: "reorder", kind, ids }, "Ordem atualizada."); };
  return (<div className="ac-admin">
    <div className="card ac-admin-tree">
      <div className="row"><b>Estrutura</b><button className="btn s sm" onClick={() => setSel({ kind: "module", id: null })}>+ Módulo</button></div>
      {msg && <p className="src">{msg}</p>}
      <ol>{modules.map((m, i) => <li key={m.id}>
        <div className="ac-tree-row"><button className="lk" onClick={() => setSel({ kind: "module", id: m.id })}><b>{m.code}</b> {m.title}</button><span className={`bd ${m.status === "published" ? "" : "v"}`}>{ST[m.status]}</span>
          <button className="ic sm" disabled={busy} onClick={() => move(modules, i, -1, "module")} aria-label="Subir">↑</button><button className="ic sm" disabled={busy} onClick={() => move(modules, i, 1, "module")} aria-label="Descer">↓</button></div>
        <ol>{lessons.filter((l) => l.module_id === m.id).map((l, j, arr) => <li key={l.id} className="ac-tree-row"><button className="lk" onClick={() => setSel({ kind: "lesson", id: l.id, module: m.id })}>{j + 1}. {l.title}</button>{l.status !== "published" && <span className="bd v">{ST[l.status]}</span>}
          <button className="ic sm" disabled={busy} onClick={() => move(arr, j, -1, "lesson")} aria-label="Subir">↑</button><button className="ic sm" disabled={busy} onClick={() => move(arr, j, 1, "lesson")} aria-label="Descer">↓</button></li>)}
          <li><button className="lk" onClick={() => setSel({ kind: "lesson", id: null, module: m.id })}>+ Nova aula</button></li></ol>
      </li>)}</ol>
    </div>
    <div>{!sel ? <p className="note">Escolha um módulo ou aula para editar. Aulas publicadas editadas viram <b>rascunho</b> até você publicar; o aluno continua vendo a versão publicada.</p>
      : sel.kind === "module" ? <ModuleForm key={sel.id ?? "new"} mod={modules.find((m) => m.id === sel.id) ?? null} />
      : <LessonForm key={sel.id ?? `new-${sel.module}`} id={sel.id} moduleId={sel.module!} modules={modules} />}</div>
  </div>);
}

function ModuleForm({ mod }: { mod: Mod | null }) {
  const { run, msg, busy } = useAct();
  const [f, setF] = useState({ slug: mod?.slug ?? "", code: mod?.code ?? "", title: mod?.title ?? "", subtitle: mod?.subtitle ?? "", description: mod?.description ?? "", objectives: (mod?.objectives ?? []).join("\n"), level: mod?.level ?? "iniciante", completion_rule: mod?.completion_rule ?? "", pass_pct: String(mod?.pass_pct ?? 70), exam_size: String(mod?.exam_size ?? 10), required: mod?.required ?? true, status: mod?.status ?? "draft" });
  const [extra, setExtra] = useState<{ questions: Q[]; resources: R[] } | null>(null);
  const s = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const save = () => run({ action: "save_module", data: { id: mod?.id ?? "", ...f, objectives: f.objectives.split("\n").map((x) => x.trim()).filter(Boolean), pass_pct: Number(f.pass_pct), exam_size: Number(f.exam_size), required: f.required } });
  async function load() { if (!mod) return; const r = await api({ action: "get_module", id: mod.id }); if (r.ok) setExtra(r.data.data as { questions: Q[]; resources: R[] }); }
  return (<section className="card ac-form">
    <h2 className="cv-h">{mod ? `Editar ${mod.code}` : "Novo módulo"}</h2>
    <div className="ac-row wrap">
      <label className="field"><span>Slug</span><input value={f.slug} onChange={s("slug")} placeholder="m10-exemplo" /></label>
      <label className="field"><span>Código</span><input value={f.code} onChange={s("code")} placeholder="Módulo 10" /></label>
      <label className="field"><span>Nível</span><select value={f.level} onChange={s("level")}><option value="iniciante">Iniciante</option><option value="intermediario">Intermediário</option><option value="avancado">Avançado</option></select></label>
      <label className="field"><span>Nota mínima (%)</span><input value={f.pass_pct} onChange={s("pass_pct")} /></label>
      <label className="field"><span>Questões na avaliação</span><input value={f.exam_size} onChange={s("exam_size")} /></label>
      <label className="field"><span>Status</span><select value={f.status} onChange={s("status")}><option value="draft">Rascunho</option><option value="published">Publicado</option><option value="archived">Arquivado</option></select></label>
    </div>
    <label className="field"><span>Título</span><input value={f.title} onChange={s("title")} /></label>
    <label className="field"><span>Subtítulo</span><input value={f.subtitle} onChange={s("subtitle")} /></label>
    <label className="field"><span>Apresentação (markdown)</span><textarea rows={5} value={f.description} onChange={s("description")} /></label>
    <label className="field"><span>Objetivos (um por linha)</span><textarea rows={4} value={f.objectives} onChange={s("objectives")} /></label>
    <label className="field"><span>Critério de conclusão</span><input value={f.completion_rule} onChange={s("completion_rule")} /></label>
    <label className="ac-check"><input type="checkbox" checked={f.required} onChange={(e) => setF({ ...f, required: e.target.checked })} /> Obrigatório para o certificado</label>
    <div className="row"><button className="btn" disabled={busy} onClick={save}>Salvar módulo</button>{mod && <button className="btn s" onClick={load}>Questões da avaliação e vídeos</button>}</div>
    {msg && <p className="src" role="status">{msg}</p>}
    {mod && extra && <><Questions items={extra.questions} scope="module" moduleId={mod.id} lessonId={null} onChange={load} /><Resources items={extra.resources} moduleId={mod.id} lessonId={null} onChange={load} /></>}
  </section>);
}

function LessonForm({ id, moduleId, modules }: { id: string | null; moduleId: string; modules: Mod[] }) {
  const { run, msg, busy, setMsg } = useAct();
  const empty = { module_id: moduleId, slug: "", title: "", level: "iniciante", est_minutes: "8", objective: "", intro: "", body: "", summary: "", glossary: "", exercises: "", lab_tags: "", required: true };
  const [f, setF] = useState(empty); const [loaded, setLoaded] = useState(!id); const [status, setStatus] = useState("draft"); const [hasDraft, setHasDraft] = useState(false);
  const [extra, setExtra] = useState<{ questions: Q[]; resources: R[] }>({ questions: [], resources: [] }); const [prev, setPrev] = useState(false);
  async function load() {
    if (!id) return; const r = await api({ action: "get_lesson", id }); if (!r.ok) { setMsg("Não foi possível carregar a aula."); return; }
    const d = r.data.data as { row: Record<string, unknown>; draft: { data: Record<string, unknown> } | null; questions: Q[]; resources: R[] };
    const src = { ...d.row, ...(d.draft?.data ?? {}) } as Record<string, unknown>;
    setF({ module_id: String(src.module_id), slug: String(src.slug ?? ""), title: String(src.title ?? ""), level: String(src.level ?? "iniciante"), est_minutes: String(src.est_minutes ?? 8), objective: String(src.objective ?? ""), intro: String(src.intro ?? ""), body: String(src.body ?? ""), summary: String(src.summary ?? ""),
      glossary: ((src.glossary as { term: string; def: string }[]) ?? []).map((g) => `${g.term}: ${g.def}`).join("\n"), exercises: ((src.exercises as { q: string; hint: string; answer: string }[]) ?? []).map((e) => `? ${e.q}${e.hint ? `\n! ${e.hint}` : ""}${e.answer ? `\n> ${e.answer}` : ""}`).join("\n"),
      lab_tags: ((src.lab_tags as string[]) ?? []).join(", "), required: src.required !== false });
    setStatus(String(d.row.status)); setHasDraft(!!d.draft); setExtra({ questions: d.questions, resources: d.resources }); setLoaded(true);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [id]);
  if (!loaded) return <p className="note">Carregando…</p>;
  const payload = () => {
    const ex: { q: string; hint: string; answer: string }[] = []; for (const l of f.exercises.split("\n").map((x) => x.trim()).filter(Boolean)) { if (l.startsWith("?")) ex.push({ q: l.slice(1).trim(), hint: "", answer: "" }); else if (l.startsWith("!") && ex.length) ex[ex.length - 1].hint = l.slice(1).trim(); else if (l.startsWith(">") && ex.length) ex[ex.length - 1].answer = l.slice(1).trim(); }
    return { id: id ?? "", ...f, est_minutes: Number(f.est_minutes), glossary: f.glossary.split("\n").map((l) => /^([^:]{1,80}):\s*(.+)$/.exec(l.trim())).filter(Boolean).map((m) => ({ term: m![1].trim(), def: m![2].trim() })), exercises: ex, lab_tags: f.lab_tags.split(",").map((x) => x.trim()).filter(Boolean) };
  };
  const s = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (<section className="card ac-form">
    <div className="row"><h2 className="cv-h">{id ? "Editar aula" : "Nova aula"}</h2>{id && <span className="bd v">{ST[status]}</span>}{hasDraft && <span className="bd a">Rascunho pendente</span>}</div>
    <div className="ac-row wrap">
      <label className="field"><span>Módulo</span><select value={f.module_id} onChange={s("module_id")}>{modules.map((m) => <option key={m.id} value={m.id}>{m.code}</option>)}</select></label>
      <label className="field"><span>Slug</span><input value={f.slug} onChange={s("slug")} /></label>
      <label className="field"><span>Nível</span><select value={f.level} onChange={s("level")}><option value="iniciante">Iniciante</option><option value="intermediario">Intermediário</option><option value="avancado">Avançado</option></select></label>
      <label className="field"><span>Minutos</span><input value={f.est_minutes} onChange={s("est_minutes")} /></label>
      <label className="field"><span>Tags do Lab</span><input value={f.lab_tags} onChange={s("lab_tags")} placeholder="sr, smc" /></label>
    </div>
    <label className="field"><span>Título</span><input value={f.title} onChange={s("title")} /></label>
    <label className="field"><span>Objetivo</span><input value={f.objective} onChange={s("objective")} /></label>
    <label className="field"><span>Introdução</span><textarea rows={2} value={f.intro} onChange={s("intro")} /></label>
    <label className="field"><span>Conteúdo (markdown · diretivas ::chart nome, ::fig nome, ::tool risk-calc · avisos &gt; [!risco], [!atencao], [!dica], [!exemplo] · imagens só por link https)</span><textarea rows={18} className="mono" value={f.body} onChange={s("body")} /></label>
    <label className="field"><span>Resumo (markdown)</span><textarea rows={4} value={f.summary} onChange={s("summary")} /></label>
    <label className="field"><span>Glossário (Termo: definição, um por linha)</span><textarea rows={4} value={f.glossary} onChange={s("glossary")} /></label>
    <label className="field"><span>Exercícios (? pergunta / ! dica / &gt; resposta)</span><textarea rows={4} value={f.exercises} onChange={s("exercises")} /></label>
    <label className="ac-check"><input type="checkbox" checked={f.required} onChange={(e) => setF({ ...f, required: e.target.checked })} /> Aula obrigatória</label>
    <div className="row">
      <button className="btn s" disabled={busy} onClick={async () => { const r = await run({ action: "save_lesson", data: payload(), publish: false }, status === "published" ? "Rascunho salvo (versão publicada inalterada)." : "Salvo como rascunho."); if (r && !id) setMsg("Aula criada. Selecione-a na lista para continuar."); }}>Salvar rascunho</button>
      <button className="btn" disabled={busy} onClick={() => run({ action: "save_lesson", data: payload(), publish: true }, "Publicado.")}>Publicar</button>
      <button className="btn s" onClick={() => setPrev(!prev)}>{prev ? "Fechar prévia" : "Prévia"}</button>
      {hasDraft && id && <button className="btn d" disabled={busy} onClick={() => run({ action: "discard_draft", lesson: id }, "Rascunho descartado.")}>Descartar rascunho</button>}
      {id && status !== "archived" && <button className="btn d" disabled={busy} onClick={() => confirm("Arquivar esta aula? Ela some para os alunos; o progresso é mantido.") && run({ action: "set_status", kind: "lesson", id, status: "archived" }, "Aula arquivada.")}>Arquivar</button>}
    </div>
    {msg && <p className="src" role="status">{msg}</p>}
    {prev && <div className="ac-preview card"><h1>{f.title}</h1><Md text={f.body} /></div>}
    {id && <><Questions items={extra.questions} scope="lesson" moduleId={null} lessonId={id} onChange={load} /><Resources items={extra.resources} moduleId={null} lessonId={id} onChange={load} /></>}
  </section>);
}

function Questions({ items, scope, moduleId, lessonId, onChange }: { items: Q[]; scope: string; moduleId: string | null; lessonId: string | null; onChange: () => void }) {
  const blank: Q = { scope, module_id: moduleId, lesson_id: lessonId, kind: "mc", prompt: "", options: [{ id: "a", text: "", why: "" }, { id: "b", text: "", why: "" }, { id: "c", text: "", why: "" }], answer: "a", explanation: "", difficulty: 1, status: "published" };
  const [ed, setEd] = useState<Q | null>(null); const { run, msg, busy } = useAct();
  async function save() { if (!ed) return; const r = await run({ action: "save_question", data: { ...ed, options: ed.options.filter((o) => o.text.trim()), chart: ed.chart?.preset ? ed.chart : null } }); if (r) { setEd(null); onChange(); } }
  return (<div className="ac-sub"><div className="row"><h3>Questões ({items.length})</h3><button className="btn s sm" onClick={() => setEd(blank)}>+ Questão</button></div>
    <ul className="ac-ul">{items.map((q) => <li key={q.id}><button className="lk" onClick={() => setEd(q)}>{q.prompt.slice(0, 90)}</button> <span className="src">{q.kind} · {ST[q.status]}</span>{q.status !== "archived" && <button className="lk dn" onClick={async () => { await run({ action: "set_status", kind: "question", id: q.id, status: "archived" }, "Arquivada."); onChange(); }}>arquivar</button>}</li>)}</ul>
    {ed && <div className="card ac-qedit">
      <div className="ac-row wrap"><label className="field"><span>Tipo</span><select value={ed.kind} onChange={(e) => setEd({ ...ed, kind: e.target.value })}>{["mc", "tf", "chart", "calc", "scenario", "structure"].map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="field"><span>Gráfico (preset, opcional)</span><input value={ed.chart?.preset ?? ""} onChange={(e) => setEd({ ...ed, chart: e.target.value ? { preset: e.target.value } : null })} placeholder="trend-up" /></label>
        <label className="field"><span>Dificuldade</span><select value={ed.difficulty} onChange={(e) => setEd({ ...ed, difficulty: Number(e.target.value) })}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option></select></label></div>
      <label className="field"><span>Enunciado</span><textarea rows={2} value={ed.prompt} onChange={(e) => setEd({ ...ed, prompt: e.target.value })} /></label>
      {ed.options.map((o, i) => <div key={o.id} className="ac-row"><label className="ac-check"><input type="radio" checked={ed.answer === o.id} onChange={() => setEd({ ...ed, answer: o.id })} /> correta</label>
        <input placeholder={`Alternativa ${o.id}`} value={o.text} onChange={(e) => { const op = [...ed.options]; op[i] = { ...o, text: e.target.value }; setEd({ ...ed, options: op }); }} />
        <input placeholder="Por que está certa/errada" value={o.why} onChange={(e) => { const op = [...ed.options]; op[i] = { ...o, why: e.target.value }; setEd({ ...ed, options: op }); }} /></div>)}
      {ed.options.length < 6 && <button className="lk" onClick={() => setEd({ ...ed, options: [...ed.options, { id: String.fromCharCode(97 + ed.options.length), text: "", why: "" }] })}>+ alternativa</button>}
      <label className="field"><span>Explicação geral</span><textarea rows={2} value={ed.explanation} onChange={(e) => setEd({ ...ed, explanation: e.target.value })} /></label>
      <div className="row"><button className="btn" disabled={busy} onClick={save}>Salvar questão</button><button className="btn s" onClick={() => setEd(null)}>Cancelar</button></div>
      {msg && <p className="src">{msg}</p>}
    </div>}
  </div>);
}

function Resources({ items, moduleId, lessonId, onChange }: { items: R[]; moduleId: string | null; lessonId: string | null; onChange: () => void }) {
  const blank: R = { module_id: moduleId, lesson_id: lessonId, kind: "video", title: "", channel: "", description: "", url: "https://", duration: "", verified_at: new Date().toISOString().slice(0, 10) };
  const [ed, setEd] = useState<R | null>(null); const { run, msg, busy } = useAct();
  return (<div className="ac-sub"><div className="row"><h3>Vídeos, links e imagens ({items.length})</h3><button className="btn s sm" onClick={() => setEd(blank)}>+ Recurso</button></div>
    <ul className="ac-ul">{items.map((r) => <li key={r.id}><button className="lk" onClick={() => setEd({ ...r, channel: r.channel ?? "", description: r.description ?? "", duration: r.duration ?? "", verified_at: r.verified_at ?? "" })}>{r.title}</button> <span className="src">{r.kind} · {r.url.slice(0, 50)}</span>{r.status !== "archived" && <button className="lk dn" onClick={async () => { await run({ action: "set_status", kind: "resource", id: r.id, status: "archived" }, "Arquivado."); onChange(); }}>arquivar</button>}</li>)}</ul>
    {ed && <div className="card ac-qedit"><div className="ac-row wrap">
      <label className="field"><span>Tipo</span><select value={ed.kind} onChange={(e) => setEd({ ...ed, kind: e.target.value })}><option value="video">Vídeo</option><option value="link">Link externo</option><option value="image">Imagem</option><option value="search">Pesquisa</option></select></label>
      <label className="field"><span>Título</span><input value={ed.title} onChange={(e) => setEd({ ...ed, title: e.target.value })} /></label>
      <label className="field"><span>Canal / fonte</span><input value={ed.channel} onChange={(e) => setEd({ ...ed, channel: e.target.value })} /></label>
      <label className="field"><span>URL (https)</span><input value={ed.url} onChange={(e) => setEd({ ...ed, url: e.target.value })} /></label>
      <label className="field"><span>Duração</span><input value={ed.duration} onChange={(e) => setEd({ ...ed, duration: e.target.value })} /></label>
      <label className="field"><span>Conferido em</span><input type="date" value={ed.verified_at} onChange={(e) => setEd({ ...ed, verified_at: e.target.value })} /></label></div>
      <label className="field"><span>Descrição</span><input value={ed.description} onChange={(e) => setEd({ ...ed, description: e.target.value })} /></label>
      <p className="src">Confira se o link existe e se o conteúdo corresponde ao título antes de publicar. Não use links encurtados.</p>
      <div className="row"><button className="btn" disabled={busy} onClick={async () => { const r = await run({ action: "save_resource", data: ed }); if (r) { setEd(null); onChange(); } }}>Salvar</button><button className="btn s" onClick={() => setEd(null)}>Cancelar</button></div>
      {msg && <p className="src">{msg}</p>}</div>}
  </div>);
}

function LabAdmin({ labs }: { labs: Lab[] }) {
  const { run, msg, busy } = useAct();
  return (<section className="card"><h2 className="cv-h">Desafios do Trading Lab</h2><p className="src">Os gráficos e gabaritos são gerados pelo script <code>scripts/academy/build-seed.ts</code> (gabarito fica numa tabela sem acesso do cliente). Aqui você publica ou arquiva.</p>
    <div className="tw"><table><thead><tr><th>Desafio</th><th>Categoria</th><th>Nível</th><th>Status</th><th /></tr></thead><tbody>{labs.map((l) => <tr key={l.id}><td>{l.title}</td><td>{l.category}</td><td>{l.difficulty}</td><td>{ST[l.status]}</td><td><button className="lk" disabled={busy} onClick={() => run({ action: "set_status", kind: "lab", id: l.id, status: l.status === "published" ? "archived" : "published" })}>{l.status === "published" ? "Arquivar" : "Publicar"}</button></td></tr>)}</tbody></table></div>{msg && <p className="src">{msg}</p>}</section>);
}

function Students() {
  const [q, setQ] = useState(""); const [rows, setRows] = useState<Student[] | null>(null); const [err, setErr] = useState("");
  async function load() { setErr(""); const r = await api({ action: "students", search: q || null, offset: 0 }); if (!r.ok) { setErr("Não foi possível carregar."); return; } setRows(r.data.data as Student[]); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, []);
  return (<section className="card"><div className="row"><input placeholder="Buscar por e-mail ou nome" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn s" onClick={load}>Buscar</button></div>
    {err && <p className="err">{err}</p>}
    <div className="tw"><table><thead><tr><th>Aluno</th><th>Aulas</th><th>Módulos</th><th>Final</th><th>Lab</th><th>Horas</th><th>Último acesso</th><th>Certificado</th></tr></thead><tbody>
      {(rows ?? []).map((s) => <tr key={s.user_id}><td>{s.name ?? "—"}<br /><small className="src">{s.email}</small></td><td>{s.lessons_done}</td><td>{s.modules_passed}</td><td>{s.final_passed ? "✓" : "—"}</td><td>{s.lab_done}</td><td>{s.hours}</td><td>{new Date(s.last_active).toLocaleDateString("pt-BR")}</td><td>{s.certificate ? `${s.certificate} (${s.cert_status})` : "—"}</td></tr>)}
    </tbody></table></div>{rows && !rows.length && <p className="mt">Nenhum aluno ainda.</p>}</section>);
}

function Certs({ certificates }: { certificates: Cert[] }) {
  const { run, msg, busy } = useAct(); const [m, setM] = useState({ user: "", name: "", hours: "" });
  return (<>
    <section className="card"><h2 className="cv-h">Certificados emitidos</h2><div className="tw"><table><thead><tr><th>Código</th><th>Titular</th><th>Horas</th><th>Emissão</th><th>Status</th><th /></tr></thead><tbody>
      {certificates.map((c) => <tr key={c.code}><td><a href={`/certificado/${c.code}`} target="_blank" rel="noreferrer">{c.code}</a>{c.issued_by_admin && <small className="src"> manual</small>}</td><td>{c.full_name}</td><td>{c.hours}</td><td>{new Date(c.issued_at).toLocaleDateString("pt-BR")}</td><td>{c.status === "valid" ? "Válido" : `Revogado${c.revoked_reason ? ` — ${c.revoked_reason}` : ""}`}</td>
        <td>{c.status === "valid" && <button className="lk dn" disabled={busy} onClick={() => { const reason = prompt("Motivo da revogação (fica registrado na auditoria):"); if (reason) void run({ action: "revoke_certificate", code: c.code, reason }, "Certificado revogado."); }}>Revogar</button>}</td></tr>)}
    </tbody></table></div>{!certificates.length && <p className="mt">Nenhum certificado emitido.</p>}</section>
    <section className="card"><h2 className="cv-h">Emissão manual (casos excepcionais)</h2><p className="src">Use só para correções (ex.: nome errado após revogação). Fica marcada como emissão manual e auditada.</p>
      <div className="ac-row wrap"><label className="field"><span>ID do usuário</span><input value={m.user} onChange={(e) => setM({ ...m, user: e.target.value })} /></label><label className="field"><span>Nome completo</span><input value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} /></label><label className="field"><span>Carga horária</span><input value={m.hours} onChange={(e) => setM({ ...m, hours: e.target.value })} /></label></div>
      <button className="btn s" disabled={busy} onClick={() => run({ action: "issue_certificate", user: m.user, full_name: m.name, hours: Number(m.hours.replace(",", ".")) }, "Certificado emitido.")}>Emitir</button>{msg && <p className="src">{msg}</p>}</section>
  </>);
}

function ImportDefault({ empty }: { empty: boolean }) {
  const { run, msg, busy } = useAct();
  return (<section className={`card ${empty ? "ac-import-empty" : ""}`} style={{ marginBottom: 14 }}>
    <h2 className="cv-h">Conteúdo padrão</h2>
    <p className="src">{empty ? "A Academy ainda não tem conteúdo. Importe a trilha padrão (9 módulos, aulas, questões e desafios do Lab)." : "Reimporta a trilha padrão do código. Aulas, questões e desafios com o mesmo identificador são sobrescritos pela versão do código (rascunhos e conteúdo criado no painel com outros slugs são mantidos)."}</p>
    <button className="btn" disabled={busy} onClick={() => (empty || confirm("Sobrescrever o conteúdo padrão com a versão do código?")) && run({ action: "import_default" }, "Conteúdo importado.")}>{busy ? "Importando…" : empty ? "Importar conteúdo padrão" : "Reimportar conteúdo padrão"}</button>
    {msg && <p className="src" role="status">{msg}</p>}
  </section>);
}
