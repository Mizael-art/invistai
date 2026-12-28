"use client";
import { useState, type FormEvent } from "react";
import { secureFetch } from "@/features/security/secureFetch";

const TO = [["all", "Todos"], ["free", "Free"], ["pro", "Pro"], ["max", "Max"]] as const;
/** Aviso da equipe: chega no sino do app. */
export function Broadcast() {
  const [to, setTo] = useState<(typeof TO)[number][0]>("all"), [title, setTitle] = useState(""), [message, setMessage] = useState(""), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [out, setOut] = useState<string | null>(null);
  async function go(e: FormEvent) { e.preventDefault(); if (!sure) { setSure(true); return; } setBusy(true); const r = await secureFetch("/api/admin/aviso", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ to, title, message }) }).catch(() => null), j = await r?.json().catch(() => ({})); setBusy(false); setSure(false); if (r?.ok) { setOut(`Enviado para ${j.n} ${j.n === 1 ? "pessoa" : "pessoas"}.`); setTitle(""); setMessage(""); } else setOut(j?.error === "too_many" ? "Você já mandou 5 avisos hoje." : "Não foi possível enviar."); }
  const edit = (f: () => void) => { f(); setSure(false); setOut(null); };
  return (<form className="ad-form" onSubmit={go} data-testid="ad-aviso"><div className="pf-seg" role="group" aria-label="Para quem">{TO.map(([k, t]) => <button key={k} type="button" aria-pressed={to === k} className={to === k ? "on" : ""} onClick={() => edit(() => setTo(k))}>{t}</button>)}</div>
    <label className="cm-f"><span>Título</span><input value={title} maxLength={80} required minLength={3} onChange={(e) => edit(() => setTitle(e.target.value))} /></label><label className="cm-f"><span>Mensagem</span><textarea rows={3} maxLength={400} required minLength={3} value={message} onChange={(e) => edit(() => setMessage(e.target.value))} /></label>
    <div className="row"><button className="btn" disabled={busy}>{busy ? "Enviando…" : sure ? `Confirmar envio para ${TO.find((x) => x[0] === to)![1]}` : "Enviar aviso"}</button>{sure && <button type="button" className="btn s" onClick={() => setSure(false)}>Voltar</button>}</div>{out && <p className="src" role="status">{out}</p>}</form>);
}
