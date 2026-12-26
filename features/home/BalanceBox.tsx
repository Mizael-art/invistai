"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { AccountSwitch, type AcctInfo } from "@/features/broker/AccountSwitch";

const K = "iv:hide-values";
/** Curva do patrimônio nos últimos 7 dias, refeita a partir dos trades fechados (dados reais). Só aparece no visual neon. */
function Curve({ v }: { v: number[] }) {
  const W = 200, H = 84, lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1;
  const pt = v.map((y, i) => [(i / (v.length - 1)) * (W - 8), H - 8 - ((y - lo) / r) * (H - 20)] as const);
  const d = pt.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(""); const [lx, ly] = pt[pt.length - 1];
  return (<svg className={`bal-curve ${v[v.length - 1] >= v[0] ? "up" : "dn"}`} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" data-testid="bal-curve">
    <defs><linearGradient id="balc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".38" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
    <path d={`${d}L${lx.toFixed(1)} ${H}L0 ${H}Z`} fill="url(#balc)" /><path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /><circle cx={lx} cy={ly} r="3.4" fill="currentColor" /></svg>);
}
/** Saldo do Início em forma de cartão (mesmo visual do cartão da corretora): patrimônio total, P&L em aberto e realizado 7d,
 *  final da chave e titular, com botão de ocultar valores (lembrado neste aparelho). Valores vêm da corretora; nada é inventado. */
export function BalanceBox(p: { connected: boolean; exchange?: string; exId?: "bybit" | "binance" | "demo"; env?: string; label?: string; keyHint?: string; holder?: string | null; tradingEnabled?: boolean;
  equity: number | null; available: number | null; upnl: number | null; realized7d: number | null; updated?: string; error?: string | null; href?: string; acct?: AcctInfo | null; curve?: number[] }) {
  const [hide, setHide] = useState(false);
  useEffect(() => { try { setHide(localStorage.getItem(K) === "1"); } catch { /* */ } }, []);
  const toggle = () => setHide((h) => { try { localStorage.setItem(K, h ? "0" : "1"); } catch { /* */ } return !h; });
  const m = (v: number | null, sign = false) => (hide ? "••••" : v === null ? "—" : `${sign && v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  const tone = (v: number | null) => (hide || v === null ? "" : v > 0 ? "up" : v < 0 ? "dn" : "");
  const last4 = (p.keyHint ?? "").replace(/[^A-Za-z0-9]/g, "").slice(-4).toUpperCase() || "••••";
  const eye = <button type="button" className="bal-eye" onClick={toggle} aria-pressed={hide} aria-label={hide ? "Mostrar valores" : "Ocultar valores"} data-testid="bal-eye"><Icon name={hide ? "eyeOff" : "eye"} size={18} /></button>;
  if (!p.connected) return (
    <section className="bal-wrap" aria-label="Seu saldo" data-testid="bal">
      {p.acct && <div className="acct-bar"><AccountSwitch info={p.acct} /></div>}
      <div className="bcard empty bal-card">
        <div className="bcard-top"><span className="bcard-ex">TRADEON</span><span className="bcard-env">BYBIT · BINANCE</span></div>
        <div className="bcard-mid"><span className="bcard-chip" aria-hidden="true"><i /><i /><i /></span></div>
        <div className="bcard-bal"><span className="bcard-k">Patrimônio total</span><b>Conecte sua corretora</b>
          <span className="bcard-sub bal-empty">Conecte sua Bybit ou Binance para ver saldo, P&L e posições aqui. A chave nunca tem permissão de saque.</span></div>
        <div className="bcard-num num">•••• •••• •••• ••••</div>
      </div>
      <div className="bal-act"><Link href="/trade" className="btn">Operar</Link><Link href="/corretora?c=new" className="btn s">Conectar corretora</Link></div>
      {p.acct && !p.acct.demo.exists && <p className="src">Ou toque em <b>Conta real</b> acima e crie uma <b>conta demo</b> para operar com saldo fictício.</p>}
    </section>);
  return (
    <section className="bal-wrap" aria-label="Seu saldo" data-testid="bal">
      {p.acct && <div className="acct-bar"><AccountSwitch info={p.acct} /></div>}
      <div className={`bcard bal-card ${p.exId ?? "bybit"}${p.env === "testnet" ? " test" : ""}`}>
        {!hide && p.curve && <Curve v={p.curve} />}
        <div className="bcard-top"><span className="bcard-ex">{p.exchange}{p.label ? <small> · {p.label}</small> : null}</span>
          <span className="row" style={{ gap: 6 }}><span className={`bcard-env ${p.exId === "demo" ? "demo" : p.env === "testnet" ? "testnet" : "live"}`}>{p.exId === "demo" ? "DEMO" : p.env === "testnet" ? "TESTNET" : "CONTA REAL"}</span>{eye}</span></div>
        <div className="bcard-mid"><span className="bcard-chip" aria-hidden="true"><i /><i /><i /></span>
          <svg className="bcard-nfc" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 7.5a6 6 0 0 1 0 9M12 5a9.5 9.5 0 0 1 0 14M15.5 2.5a13 13 0 0 1 0 19" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg></div>
        <div className="bcard-bal"><span className="bcard-k">Patrimônio total</span><b className="num" data-testid="bal-equity">{m(p.equity)} <small>USDT</small></b>
          <div className="bal-pnl">
            <span><i>P&L em aberto</i><b className={`num ${tone(p.upnl)}`}>{m(p.upnl, true)}</b></span>
            <span><i>Realizado 7d</i><b className={`num ${tone(p.realized7d)}`}>{m(p.realized7d, true)}</b></span>
            <span><i>Disponível</i><b className="num">{m(p.available)}</b></span>
          </div></div>
        <div className="bcard-num num" aria-label={`Chave terminada em ${last4}`}>•••• •••• •••• {last4}</div>
        <div className="bcard-bot"><div><span className="bcard-k">Titular</span><span className="bcard-h">{(p.holder ?? "—").toUpperCase()}</span></div>
          <div className="bcard-st"><span className={`bcard-dot ${p.error ? "off" : ""}`} />{p.error ? "Sem leitura agora" : p.tradingEnabled ? "Envio ligado" : "Só leitura"}</div></div>
      </div>
      {p.error && <p className="src" role="alert">Não foi possível ler a conta agora. Valores podem estar desatualizados.</p>}
      {p.updated && !p.error && <p className="src">Atualizado {p.updated} · fonte: {p.exchange}</p>}
      <div className="bal-act"><Link href="/trade" className="btn">Operar</Link><Link href={p.href ?? "/corretora"} className="btn s">Ativos</Link></div>
    </section>);
}
