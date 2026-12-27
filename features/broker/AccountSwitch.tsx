"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/Icon";

/** Troca de conta como nas corretoras: Conta real (Bybit/Binance) ↔ Conta demo (saldo que você escolhe, preços reais).
 *  Tudo no app (terminal, IA, robôs, Ativos, Início) passa a usar a conta escolhida. */
export interface AcctInfo { mode: "real" | "demo"; realLabel: string | null; realAllowed: boolean; demo: { exists: boolean; equity: number | null; start: number | null } }
const usd = (v: number | null) => (v == null ? "—" : `${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`);
const setCookie = (m: "real" | "demo") => { document.cookie = `iv_acct=${m}; path=/; max-age=31536000; samesite=lax`; };

export function AccountSwitch({ info, compact = false, seg = false }: { info: AcctInfo; compact?: boolean; seg?: boolean }) {
  const [open, setOpen] = useState(false); const [bal, setBal] = useState(String(info.demo.start ?? 10000)); const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null); const [confirmReset, setConfirmReset] = useState(false); 
  const go = (m: "real" | "demo") => { setCookie(m); setOpen(false); window.location.reload(); };
  async function createDemo() {
    const v = Number(bal.replace(/\./g, "").replace(",", ".")); if (!(v >= 10 && v <= 10_000_000)) { setMsg("Saldo entre 10 e 10.000.000 USDT."); return; }
    setBusy(true); setMsg(null); const r = await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ balance: v }) }); setBusy(false);
    if (!r.ok) { const j = await r.json().catch(() => ({})); setMsg(j.message ?? "Não foi possível agora."); return; }
    setConfirmReset(false); setCookie("demo"); setOpen(false); window.location.reload();
  }
  const label = compact ? (info.mode === "demo" ? "Demo" : "Real") : info.mode === "demo" ? "Conta demo" : info.realLabel ?? "Conta real";
  const sheet = (<div className="modal-bg tbs-bg" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
    <div className="tbs acs" role="dialog" aria-modal="true" aria-labelledby="acs-h" data-testid="acct-sheet">
      <header><h2 id="acs-h">Trocar de conta</h2><button className="ic" aria-label="Fechar" onClick={() => setOpen(false)}><Icon name="close" size={18} /></button></header>
      <button className={`acs-item${info.mode === "real" ? " on" : ""}`} onClick={() => go("real")} data-testid="acct-real">
        <i className="acs-ic real"><Icon name="wallet" size={18} /></i><span><b>Conta real</b><small>{info.realAllowed ? info.realLabel ?? "Conecte a Bybit ou Binance" : "Corretora conectada · planos Pro e Max"}</small></span>{info.mode === "real" && <em>Em uso</em>}</button>
      {info.demo.exists ? (<button className={`acs-item${info.mode === "demo" ? " on" : ""}`} onClick={() => go("demo")} data-testid="acct-demo">
        <i className="acs-ic demo"><Icon name="candles" size={18} /></i><span><b>Conta demo</b><small>Patrimônio {usd(info.demo.equity)} · preços reais</small></span>{info.mode === "demo" && <em>Em uso</em>}</button>) : null}
      <div className="acs-demo">
        <b>{info.demo.exists ? "Configurar conta demo" : "Criar conta demo"}</b>
        <p className="mt">Saldo fictício em USDT para operar igual à conta real: terminal, trades com IA, robôs e histórico — com os preços reais do mercado. {info.demo.exists ? "Definir um novo saldo reinicia a demo (zera posições, ordens e histórico e para os robôs dela)." : ""}</p>
        <div className="acs-bal"><input inputMode="decimal" aria-label="Saldo da demo (USDT)" value={bal} onChange={(e) => setBal(e.target.value)} data-testid="demo-balance" />
          <div className="acs-quick">{[1000, 10000, 100000].map((v) => <button key={v} className="pill" onClick={() => setBal(String(v))}>{v.toLocaleString("pt-BR")}</button>)}</div></div>
        {info.demo.exists && !confirmReset ? <button className="btn s" onClick={() => setConfirmReset(true)} data-testid="demo-reset">Reiniciar demo com este saldo</button>
          : <button className="btn" disabled={busy} onClick={createDemo} data-testid="demo-create">{info.demo.exists ? "Confirmar: reiniciar a demo" : "Criar e usar a conta demo"}</button>}
        {msg && <p className="note warn" role="alert">{msg}</p>}
      </div>
    </div></div>);
  // visual "Dia": dois botões lado a lado. Tocar na outra conta troca; tocar na que está em uso (ou criar a demo) abre a folha.
  if (seg) return (<>
    <div className="acct-seg" role="group" aria-label="Conta em uso" data-testid="acct-seg">{(["demo", "real"] as const).map((m) => <button key={m} type="button" aria-pressed={info.mode === m} onClick={() => (info.mode !== m && (m === "real" || info.demo.exists) ? go(m) : setOpen(true))} data-testid={`seg-${m}`}>{m === "demo" ? "Conta demo" : "Conta real"}{info.mode === m && <Icon name="chevronDown" size={14} />}</button>)}</div>
    {open && typeof document !== "undefined" && createPortal(sheet, document.body)}
  </>);
  return (<>
    <button className={`acct-chip ${info.mode}${compact ? " sm" : ""}`} onClick={() => setOpen(true)} aria-haspopup="dialog" data-testid="acct-switch">
      <span className="acct-dot" />{label}{compact && <span className="sr-only">{info.mode === "demo" ? " — conta demo" : " — conta real"}</span>}<Icon name="chevronDown" size={14} /></button>
    {open && typeof document !== "undefined" && createPortal(sheet, document.body)}
  </>);
}
