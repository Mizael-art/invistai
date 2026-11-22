"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** Admin: cria rascunho de Call VIP a partir do sinal e abre para revisão (publicar continua sendo manual). */
export function ToCallButton({ id }: { id: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [err, setErr] = useState(false);
  return (<><button type="button" className="btn sm" disabled={busy} data-testid="fd-tocall" onClick={async () => {
    setBusy(true); setErr(false); const r = await fetch(`/api/admin/signals/${id}`, { method: "POST" }); const j = await r.json().catch(() => ({}));
    if (r.ok && j.callId) router.push(`/admin/calls/${j.callId}`); else { setBusy(false); setErr(true); } }}>{busy ? "…" : "Criar Call VIP (rascunho)"}</button>
    {err && <small className="af-err">Não foi possível criar.</small>}</>);
}
