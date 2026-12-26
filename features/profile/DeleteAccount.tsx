"use client";
import { useState } from "react";
import { secureFetch } from "@/features/security/secureFetch";

type L = Record<string, string>;
const ERR = ["wrong_password", "admin_account", "subscription_active", "bots_running", "rate_limited"];
export function DeleteAccount({ labels: l }: { labels: L }) {
  const [open, setOpen] = useState(false); const [password, setPassword] = useState(""); const [word, setWord] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const close = () => { setOpen(false); setPassword(""); setWord(""); setErr(null); };
  async function go(e: React.FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true); setErr(null);
    try {
      const r = await secureFetch("/api/account/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password, confirm: word }) });
      if (r.ok) { window.location.replace("/"); return; }
      const j = await r.json().catch(() => ({})); setErr(ERR.includes(j.error) ? l[`pf.del.${j.error}`] : j.message ?? l["pf.del.fail"]);
    } catch { setErr(l["pf.del.fail"]); }
    setBusy(false);
  }
  return (<section aria-label={l["pf.delete"]}><h2>{l["pf.delete"]}</h2><p>{l["pf.deleteText"]}</p>
    {!open ? <button type="button" className="btn s" onClick={() => setOpen(true)}>{l["pf.del.open"]}</button> : (
      <form onSubmit={go}>
        <p className="note warn">{l["pf.del.warn"]}</p>
        <div className="field"><label htmlFor="del-pass">{l["pf.del.pass"]}</label>
        <input id="del-pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <div className="field"><label htmlFor="del-word">{l["pf.del.word"]}</label>
        <input id="del-word" autoComplete="off" autoCapitalize="characters" required value={word} onChange={(e) => setWord(e.target.value.trim().toUpperCase())} /></div>
        {err && <p className="err" role="alert" data-testid="delete-err">{err}</p>}
        <div className="row" style={{ marginTop: 12 }}><button type="submit" className="btn d" disabled={busy || !password || word !== "EXCLUIR"} aria-busy={busy}>{busy ? l["pf.del.busy"] : l["pf.del.go"]}</button>
          <button type="button" className="btn s" onClick={close} disabled={busy}>{l["pf.cancel"]}</button></div>
      </form>)}
  </section>);
}
