"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/Icon";

/** Troca de conta como nas corretoras: Conta real (Bybit/Binance) ↔ Conta demo (saldo que você escolhe, preços reais).
 *  Tudo no app (terminal, IA, robôs, Ativos, Início) passa a usar a conta escolhida. */
export interface AcctInfo { mode: "real" | "demo"; realLabel: string | null; realAllowed: boolean; demo: { exists: boolean; equity: number | null; start: number | null; /** quantas o plano permite */ max?: number; list?: { id: string; label: string; equity: number | null; on: boolean; locked: boolean }[] } }
const usd = (v: number | null) => (v == null ? "—" : `${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`);
const setCookie = (m: "real" | "demo") => { document.cookie = `iv_acct=${m}; path=/; max-age=31536000; samesite=lax`; };

export function AccountSwitch({ info, compact = false, seg = false }: { info: AcctInfo; compact?: boolean; seg?: boolean }) {
  const [open, setOpen] = useState(false); const [bal, setBal] = useState(String(info.demo.start ?? 10000)); const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null); const [confirmReset, setConfirmReset] = useState(false), [add, setAdd] = useState(false), [name, setName] = useState(""), list = info.demo.list ?? [], max = info.demo.max ?? 1, room = info.demo.exists && list.length < max, cur = list.find((d) => d.on);
  const go = (m: "real" | "demo") => { setCookie(m); setOpen(false); window.location.reload(); };
  const pick = (id: string) => { document.cookie = `iv_demo=${id}; path=/; max-age=31536000; samesite=lax`; go("demo"); };
  async function createDemo() {
    const v = Number(bal.replace(/\./g, "").replace(",", ".")); if (!(v >= 10 && v <= 10_000_000)) { setMsg("Saldo entre 10 e 10.000.000 USDT."); return; }
    setBusy(true); setMsg(null); const r = await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ balance: v, ...(add ? { create: true, label: name.trim() } : cur ? { id: cur.id } : {}) }) }).catch(() => null); setBusy(false); if (!r) { setMsg("Sem conexão agora."); return; }
    if (!r.ok) { const j = await r.json().catch(() => ({})); setMsg(j.message ?? "Não foi possível agora."); return; }
    setConfirmReset(false); setCookie("demo"); setOpen(false); window.location.reload();
  }
  const label = compact ? (info.mode === "demo" ? "Demo" : "Real") : info.mode === "demo" ? cur?.label ?? "Conta demo" : info.realLabel ?? "Conta real";
  const shut = () => { setOpen(false); setAdd(false); setConfirmReset(false); setMsg(null); }, more = max === 1 ? "O Pro permite 3 contas e o Max, 5." : max === 3 ? "O Max permite 5 contas." : "Você já usa todas as contas do seu plano.", creating = add || !info.demo.exists;
  const money = <div className="acs-bal"><label className="acs-l">Saldo em USDT<input inputMode="decimal" value={bal} onChange={(e) => setBal(e.target.value)} aria-label="Saldo da demo (USDT)" data-testid="demo-balance" /></label><div className="acs-quick">{[100, 1000, 10000, 100000].map((v) => <button key={v} type="button" className="pill" aria-pressed={bal === String(v)} onClick={() => setBal(String(v))}>{v.toLocaleString("pt-BR")}</button>)}</div></div>;
  const sheet = (<div className="modal-bg tbs-bg" onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>
    <div className="tbs acs" role="dialog" aria-modal="true" aria-labelledby="acs-h" data-testid="acct-sheet">
      <header><h2 id="acs-h">{add ? "Nova conta demo" : "Trocar de conta"}</h2><button type="button" className="ic" aria-label="Fechar" onClick={shut}><Icon name="close" size={18} /></button></header>
      {add ? <form className="acs-new" onSubmit={(e) => { e.preventDefault(); void createDemo(); }}>
        <p className="mt">Cada conta tem o próprio saldo, posições e histórico. As outras continuam como estão.</p>
        <label className="acs-l">Nome<input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Por exemplo: Nasdaq" data-testid="demo-name" /></label>{money}
        {msg && <p className="note warn" role="alert">{msg}</p>}
        <button type="submit" className="btn" disabled={busy} data-testid="demo-create">{busy ? "Criando…" : "Criar conta"}</button><button type="button" className="btn s" disabled={busy} onClick={() => { setAdd(false); setMsg(null); }}>Voltar</button></form>
      : <><button type="button" className={`acs-item${info.mode === "real" ? " on" : ""}`} onClick={() => go("real")} data-testid="acct-real">
        <i className="acs-ic real"><Icon name="wallet" size={18} /></i><span><b>Conta real</b><small>{info.realAllowed ? info.realLabel ?? "Conecte a Bybit ou Binance" : "Corretora conectada · planos Pro e Max"}</small></span>{info.mode === "real" && <em>Em uso</em>}</button>
      {(list.length ? list : info.demo.exists ? [{ id: "", label: "Conta demo", equity: info.demo.equity, on: true, locked: false }] : []).map((d, i) => { const on = info.mode === "demo" && d.on; return <button type="button" key={d.id || i} className={`acs-item${on ? " on" : ""}`} disabled={d.locked} onClick={() => (d.id ? pick(d.id) : go("demo"))} data-testid={i ? `acct-demo-${i + 1}` : "acct-demo"}>
        <i className="acs-ic demo"><Icon name="candles" size={18} /></i><span><b>{d.label}</b><small>{d.locked ? "Guardada. Volta com o plano que permite mais contas" : `Patrimônio ${usd(d.equity)} · preços reais`}</small></span>{on && <em>Em uso</em>}</button>; })}
      {info.demo.exists && <button type="button" className="acs-item acs-add" disabled={!room} onClick={() => { setAdd(true); setBal("1000"); setName(""); setConfirmReset(false); setMsg(null); }} data-testid="demo-add"><i className="acs-ic"><Icon name="plus" size={18} /></i><span><b>Nova conta demo</b><small>{list.length} de {max} {max === 1 ? "conta usada" : "contas usadas"}. {room ? "" : more}</small></span></button>}
      <div className="acs-demo">{info.demo.exists && !confirmReset ? <button type="button" className="btn s" onClick={() => { setConfirmReset(true); setMsg(null); }} data-testid="demo-reset">Reiniciar {cur?.label ?? "conta demo"}</button> : <>
        <b>{creating ? "Criar conta demo" : `Reiniciar ${cur?.label ?? "conta demo"}`}</b>
        <p className="mt">{creating ? "Saldo fictício para operar igual à conta real, com os preços reais do mercado." : "Volta ao saldo abaixo e apaga as posições, as ordens e o histórico desta conta. Os robôs dela param."}</p>{money}
        <button type="button" className="btn" disabled={busy} onClick={() => void createDemo()} data-testid="demo-create">{creating ? "Criar e usar a conta demo" : "Confirmar: reiniciar a demo"}</button>{!creating && <button type="button" className="btn s" onClick={() => setConfirmReset(false)}>Cancelar</button>}
        {msg && <p className="note warn" role="alert">{msg}</p>}</>}
      </div></>}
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
