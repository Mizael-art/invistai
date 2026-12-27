"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { registerStepUp, type StepUpKind } from "./secureFetch";

/** Janela global da verificação em duas etapas: pede o código do app autenticador quando uma ação da conta real exige. */
export function StepUpHost() {
  const [kind, setKind] = useState<StepUpKind | null>(null); const [code, setCode] = useState(""); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const done = useRef<((ok: boolean) => void) | null>(null); const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { registerStepUp((k) => new Promise<boolean>((res) => { done.current = res; setCode(""); setErr(null); setKind(k); })); return () => registerStepUp(null); }, []);
  useEffect(() => { if (kind === "2fa_required") setTimeout(() => inp.current?.focus(), 50); }, [kind]);
  const close = (ok: boolean) => { setKind(null); done.current?.(ok); done.current = null; };
  async function send(c: string) {
    setBusy(true); setErr(null);
    const r = await fetch("/api/security/2fa", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "verify", code: c }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (r.ok) close(true); else { setErr(j.message ?? "Código incorreto."); setCode(""); }
  }
  if (!kind) return null;
  return (<div className="modal-bg tbs-bg" onClick={(e) => { if (e.target === e.currentTarget) close(false); }}>
    <div className="tbs su" role="dialog" aria-modal="true" aria-labelledby="su-h" data-testid="stepup">
      <h2 id="su-h">{kind === "2fa_required" ? "Confirme que é você" : "Ative a verificação em duas etapas"}</h2>
      {kind === "2fa_required" ? (<>
        <p className="mt">Digite o código de 6 números do seu app autenticador. Este aparelho fica liberado por 30 dias.</p>
        <input ref={inp} className="su-code mono" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} aria-label="Código de 6 números" data-testid="stepup-code"
          onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(v); if (v.length === 6) void send(v); }} />
        {err && <p className="note warn" role="alert">{err}</p>}
        <div className="row"><button className="btn s" onClick={() => close(false)} disabled={busy}>Cancelar</button><button className="btn" disabled={busy || code.length !== 6} onClick={() => send(code)}>{busy ? "Conferindo…" : "Confirmar"}</button></div>
      </>) : (<>
        <p className="mt">Para operar na <b>conta real</b> ou usar o painel do administrador, o TRADEON exige a verificação em duas etapas: além da senha, um código do app autenticador no seu celular. Leva 1 minuto. A conta demo continua liberada.</p>
        <div className="row"><button className="btn s" onClick={() => close(false)}>Agora não</button><Link className="btn" href="/perfil#seguranca" onClick={() => close(false)}>Ativar agora</Link></div>
      </>)}
    </div></div>);
}
