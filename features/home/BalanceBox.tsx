"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";

const K = "iv:hide-values";
/** Caixa de saldo no estilo de app de corretora: patrimônio total com botão de ocultar valores (lembrado neste aparelho),
 *  P&L em aberto e atalhos. Sem corretora: convite para conectar. Valores vêm da corretora (nunca inventados). */
export function BalanceBox(p: { connected: boolean; exchange?: string; env?: string; equity: number | null; available: number | null; upnl: number | null; realized7d: number | null; updated?: string; error?: string | null }) {
  const [hide, setHide] = useState(false);
  useEffect(() => { try { setHide(localStorage.getItem(K) === "1"); } catch { /* */ } }, []);
  const toggle = () => setHide((h) => { try { localStorage.setItem(K, h ? "0" : "1"); } catch { /* */ } return !h; });
  const m = (v: number | null, sign = false) => (hide ? "••••" : v === null ? "—" : `${sign && v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  return (
    <section className="bal" aria-label="Seu saldo" data-testid="bal">
      <div className="bal-h"><span>Patrimônio total{p.connected ? ` · ${p.exchange}${p.env === "testnet" ? " (testnet)" : ""}` : ""}</span>
        <button type="button" className="bal-eye" onClick={toggle} aria-pressed={hide} aria-label={hide ? "Mostrar valores" : "Ocultar valores"} data-testid="bal-eye"><Icon name={hide ? "eyeOff" : "eye"} size={18} /></button></div>
      {p.connected ? (<>
        <div className="bal-v"><b className="num" data-testid="bal-equity">{m(p.equity)}</b><span>USDT</span></div>
        <div className="bal-s"><span>P&L em aberto <b className={`num ${!hide && (p.upnl ?? 0) > 0 ? "up" : !hide && (p.upnl ?? 0) < 0 ? "dn" : ""}`}>{m(p.upnl, true)}</b></span>
          <span>Realizado 7d <b className={`num ${!hide && (p.realized7d ?? 0) > 0 ? "up" : !hide && (p.realized7d ?? 0) < 0 ? "dn" : ""}`}>{m(p.realized7d, true)}</b></span>
          <span>Disponível <b className="num">{m(p.available)}</b></span></div>
        {p.error && <p className="src" role="alert">Não foi possível ler a conta agora. Valores podem estar desatualizados.</p>}
        {p.updated && !p.error && <p className="src">Atualizado {p.updated}</p>}
      </>) : (<p className="bal-empty">Conecte sua Bybit ou Binance para ver saldo, P&L e posições aqui. A chave nunca tem permissão de saque.</p>)}
      <div className="bal-act">
        <Link href="/trade" className="btn">Operar</Link>
        <Link href={p.connected ? "/corretora" : "/corretora?c=new"} className="btn s">{p.connected ? "Ativos" : "Conectar corretora"}</Link>
      </div>
    </section>
  );
}
