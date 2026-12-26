"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { acPost, errMsg } from "./client";

export function IssueCert({ defaultName }: { defaultName: string }) {
  const router = useRouter(); const [name, setName] = useState(defaultName); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [ok, setOk] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setErr(""); if (!ok) { setErr("Confirme que o nome está correto."); return; }
    setBusy(true); const r = await acPost<{ ok: boolean; error?: string }>({ action: "certificate", full_name: name }); setBusy(false);
    if (!r.ok) { setErr(errMsg(r.error)); return; }
    if (!r.data.ok) { setErr(r.data.error === "invalid_name" ? "Informe nome e sobrenome, só com letras." : r.data.error === "not_eligible" ? "Ainda faltam requisitos." : errMsg(r.data.error ?? "")); return; }
    router.refresh();
  }
  return (<form className="card ac-issue" onSubmit={go}>
    <h2 className="cv-h">Emitir certificado</h2>
    <label className="field"><span>Nome completo (como deve aparecer no certificado)</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required /></label>
    <label className="ac-check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Confirmo que o nome está correto. Depois de emitido, o certificado não pode ser alterado pelo aluno.</label>
    <button className="btn" disabled={busy}>{busy ? "Emitindo…" : "Emitir certificado"}</button>
    {err && <p className="err" role="alert">{err}</p>}
  </form>);
}
export function PrintButton() { return <button className="btn s" onClick={() => window.print()}>Imprimir / salvar em PDF</button>; }
