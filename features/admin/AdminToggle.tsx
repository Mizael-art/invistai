"use client";
import { secureFetch } from "@/features/security/secureFetch";
import { useState } from "react";

export function AdminToggle({ id, admin, self }: { id: string; admin: boolean; self: boolean }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(false);
  async function go() {
    if (!window.confirm(admin ? "Remover a permissão de administrador desta conta?" : "Tornar esta conta administradora? Ela poderá publicar calls e ver dados de todos os usuários.")) return;
    setBusy(true); setErr(false);
    const r = await secureFetch(`/api/admin/users/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ admin: !admin }) });
    setBusy(false); if (r.ok) window.location.reload(); else setErr(true);
  }
  return (<><button type="button" className={`btn s sm ${admin ? "d" : ""}`} disabled={busy || (self && admin)} onClick={go} data-testid="adm-toggle">{admin ? "Remover admin" : "Tornar admin"}</button>{err && <small className="af-err"> erro</small>}</>);
}
