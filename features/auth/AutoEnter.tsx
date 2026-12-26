"use client";
import { useCallback, useEffect, useRef, useState } from "react";

const GAP = 10_000;   // no máximo uma tentativa automática a cada 10 s (o login aceita 8 por minuto)
/** Depois do cadastro: quando a pessoa volta para esta tela, tenta entrar com os dados que acabou de criar.
 *  E-mail e senha ficam só na memória desta tela; quem decide se a conta já foi confirmada é o servidor. */
export function AutoEnter({ email, password, labels }: { email: string; password: string; labels: Record<string, string> }) {
  const [msg, setMsg] = useState<string | null>(null), [busy, setBusy] = useState(false), lock = useRef(false), last = useRef(0);
  const enter = useCallback(async (manual: boolean) => {
    if (lock.current || (!manual && Date.now() - last.current < GAP)) return;
    lock.current = true; last.current = Date.now(); if (manual) { setBusy(true); setMsg(null); }
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
      if (r.ok) { window.location.assign("/?email_confirmed=1"); return; }
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (manual) setMsg(j.error === "email_not_confirmed" ? labels["rg.ok.notYet"] : labels[`au.err.${j.error}`] ?? labels["au.err.unavailable"]);
    } catch { if (manual) setMsg(labels["au.err.network"]); }
    lock.current = false; setBusy(false);
  }, [email, password, labels]);
  useEffect(() => {
    last.current = Date.now() - GAP + 3_000;
    const back = () => { if (document.visibilityState === "visible") void enter(false); };
    window.addEventListener("focus", back); document.addEventListener("visibilitychange", back);
    return () => { window.removeEventListener("focus", back); document.removeEventListener("visibilitychange", back); };
  }, [enter]);
  return (<div style={{ margin: "14px 0" }}>
    <button type="button" className="btn" style={{ width: "100%" }} disabled={busy} onClick={() => void enter(true)} data-testid="auto-enter">{busy ? labels["rg.ok.entering"] : labels["rg.ok.enter"]}</button>
    {msg && <p role="alert" className="err" style={{ marginTop: 8 }}>{msg}</p>}
  </div>);
}
