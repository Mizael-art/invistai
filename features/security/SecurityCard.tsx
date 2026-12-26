"use client";
import { useEffect, useState } from "react";

/** Perfil → Segurança: ligar/desligar a verificação em duas etapas e ver o histórico de ações da conta. */
interface Log { id: number; at: string; kind: string; ok: boolean; account: string | null; symbol: string | null; detail: string | null; device: string | null }
const KIND: Record<string, string> = { order: "Ordem enviada", close: "Posição fechada", tpsl: "TP/SL alterado", trailing: "Trailing stop", cancel: "Ordem cancelada", trading_on: "Envio de ordens ligado", trading_off: "Envio de ordens desligado",
  bot_create: "Robô criado", bot_stop: "Robô parado", bot_stop_all: "Todos os robôs parados", demo_reset: "Conta demo criada/reiniciada", "2fa_enable": "2FA ligada", "2fa_disable": "2FA desligada", "2fa_verify": "Aparelho verificado (2FA)" };
const ACC: Record<string, string> = { real: "Conta real", demo: "Demo", testnet: "Testnet" };
export function SecurityCard() {
  const [st, setSt] = useState<{ enabled: boolean; device: boolean } | null>(null);
  const [setup, setSetup] = useState<{ secret: string; url: string; qr: string } | null>(null);
  const [code, setCode] = useState(""); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null); const [busy, setBusy] = useState(false);
  const [off, setOff] = useState(false); const [logs, setLogs] = useState<Log[] | null>(null);
  const load = async () => { const r = await fetch("/api/security/2fa", { cache: "no-store" }); if (r.ok) setSt(await r.json()); const l = await fetch("/api/security/log", { cache: "no-store" }); setLogs(l.ok ? (await l.json()).items : []); };
  useEffect(() => { void load(); }, []);
  const post = async (body: object) => { setBusy(true); setMsg(null); const r = await fetch("/api/security/2fa", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); setBusy(false); return { r, j }; };
  async function start() { const { r, j } = await post({ action: "setup" }); if (r.ok) setSetup(j); else setMsg({ ok: false, t: j.message ?? "Indisponível agora." }); }
  async function confirm(action: "enable" | "disable") { const { r, j } = await post({ action, code }); setCode("");
    if (!r.ok) { setMsg({ ok: false, t: j.message ?? "Código incorreto." }); return; }
    setSetup(null); setOff(false); setMsg({ ok: true, t: action === "enable" ? "Pronto: verificação em duas etapas ligada. Este aparelho fica liberado por 30 dias." : "Verificação em duas etapas desligada. A conta real fica bloqueada para ordens até você ligar de novo." }); void load(); }
  const codeInput = (<input className="su-code mono" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} aria-label="Código de 6 números" data-testid="tfa-code" />);
  return (<section className="card sec" id="seguranca" aria-labelledby="sec-h" data-testid="security">
    <h2 id="sec-h" className="cv-h">Segurança</h2>
    <div className="sec-row"><div><b>Verificação em duas etapas</b><p className="mt">Além da senha, um código de 6 números do app autenticador (Google Authenticator, Microsoft Authenticator ou Authy). Obrigatória para operar na conta real.</p></div>
      <span className={`bd ${st?.enabled ? "up" : ""}`} data-testid="tfa-status">{st == null ? "…" : st.enabled ? "Ligada" : "Desligada"}</span></div>
    {st && !st.enabled && !setup && <button className="btn" onClick={start} disabled={busy} data-testid="tfa-start">Ativar verificação em duas etapas</button>}
    {setup && (<ol className="sec-steps">
      <li><b>Instale um app autenticador</b> no celular (Google Authenticator, Microsoft Authenticator ou Authy — grátis).</li>
      <li><b>Adicione a conta TRADEON:</b> leia o QR code com o app {" "}<span className="mt">(no celular, toque em <a href={setup.url}>abrir no app</a> ou copie a chave)</span>.
        <div className="sec-qr" aria-label="QR code" dangerouslySetInnerHTML={{ __html: setup.qr }} />
        <code className="sec-key" data-testid="tfa-secret">{setup.secret.replace(/(.{4})/g, "$1 ").trim()}</code></li>
      <li><b>Digite o código de 6 números</b> que aparece no app:{codeInput}
        <button className="btn" disabled={busy || code.length !== 6} onClick={() => confirm("enable")} data-testid="tfa-enable">Confirmar e ligar</button></li>
    </ol>)}
    {st?.enabled && (off ? (<div className="sec-off"><p className="mt">Para desligar, digite o código atual do app:</p>{codeInput}<div className="row"><button className="btn s" onClick={() => setOff(false)}>Cancelar</button><button className="btn d" disabled={busy || code.length !== 6} onClick={() => confirm("disable")}>Desligar</button></div></div>)
      : <div className="row"><span className="mt">{st.device ? "Este aparelho está verificado." : "Este aparelho vai pedir o código na próxima ação da conta real."}</span><button className="btn s" onClick={() => setOff(true)}>Desligar</button></div>)}
    {msg && <p className={`note ${msg.ok ? "" : "warn"}`} role="status">{msg.t}</p>}
    <h3 className="sec-h3">Histórico de ações</h3>
    {logs === null ? <div className="sk" style={{ height: 60 }} /> : logs.length === 0 ? <p className="mt">Nenhuma ação registrada ainda.</p> : (
      <ul className="sec-log" data-testid="action-log">{logs.map((l) => (<li key={l.id} className={l.ok ? "" : "bad"}>
        <span className="mono mt">{new Date(l.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
        <span><b>{KIND[l.kind] ?? l.kind}</b>{l.symbol ? ` · ${l.symbol}` : ""}{l.account ? <span className="mt"> · {ACC[l.account]}</span> : null}{l.detail ? <span className="mt"> · {l.detail}</span> : null}{!l.ok ? <span className="dn"> · falhou</span> : null}</span>
        <span className="mt">{l.device}</span></li>))}</ul>)}
  </section>);
}
