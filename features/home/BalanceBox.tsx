"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { AccountSwitch, type AcctInfo } from "@/features/broker/AccountSwitch";

const K = "iv:hide-values";
const ACTS: [string, string, string][] = [["/trade", "candles", "Operar"], ["/automatico", "bolt", "Automático"], ["/robos", "bot", "Robôs"], ["/desempenho", "chart", "Desempenho"]];
/** Curva do patrimônio nos últimos 7 dias, refeita a partir dos trades fechados (dados reais). */
function Curve({ v }: { v: number[] }) {
  const W = 320, H = 72, lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1;
  const pt = v.map((y, i) => [(i / (v.length - 1)) * (W - 6), H - 8 - ((y - lo) / r) * (H - 20)] as const);
  const d = pt.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(""), lx = pt[pt.length - 1][0];
  return (<svg preserveAspectRatio="none" className={`wl-curve ${v[v.length - 1] >= v[0] ? "up" : "dn"}`} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" data-testid="bal-curve">
    <defs><linearGradient id="balc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".38" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
    <path d={`${d}L${lx.toFixed(1)} ${H}L0 ${H}Z`} fill="url(#balc)" /><path d={d} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" /></svg>);
}
/** Saldo do Início e da Carteira: valor grande, quanto está livre e quanto está em trade, resultado e atalhos. Tem botão de ocultar
 *  valores (lembrado neste aparelho). Valores vêm da corretora; nada é inventado. */
export function BalanceBox(p: { connected: boolean; exchange?: string; exId?: "bybit" | "binance" | "demo"; env?: string; label?: string; keyHint?: string; holder?: string | null; tradingEnabled?: boolean;
  equity: number | null; available: number | null; upnl: number | null; realized7d: number | null; updated?: string; error?: string | null; href?: string; acct?: AcctInfo | null; curve?: number[]; positions?: number; orders?: number; page?: boolean; seg?: boolean }) {
  const [hide, setHide] = useState(false);
  useEffect(() => { try { setHide(localStorage.getItem(K) === "1"); } catch { /* */ } }, []);
  const toggle = () => setHide((h) => { try { localStorage.setItem(K, h ? "0" : "1"); } catch { /* */ } return !h; });
  const m = (v: number | null, sign = false) => (hide ? "••••" : v === null ? "—" : `${sign && v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  const tone = (v: number | null) => (hide || v === null ? "" : v > 0 ? "up" : v < 0 ? "dn" : "");
  const eye = <button type="button" className="bal-eye" onClick={toggle} aria-pressed={hide} aria-label={hide ? "Mostrar valores" : "Ocultar valores"} data-testid="bal-eye"><Icon name={hide ? "eyeOff" : "eye"} size={18} /></button>;
  const acts = <nav className="wl-acts" aria-label="Atalhos da carteira">{ACTS.map(([h, i, t], k) => <Link key={h} href={h} className={k ? "" : "on"}><i><Icon name={i} size={22} /></i><span>{t}</span></Link>)}</nav>;
  if (!p.connected) return (
    <section className="bal-wrap" aria-label="Seu saldo" data-testid="bal">
      {p.acct && !p.seg && <div className="acct-bar"><AccountSwitch info={p.acct} /></div>}
      <div className="wl">{p.acct && p.seg && <AccountSwitch info={p.acct} seg />}<span className="wl-k">Saldo total</span><p className="wl-v off"><b>Conecte sua corretora</b></p>
        <p className="wl-t">Veja saldo, resultado e posições da sua Bybit ou Binance aqui. A chave nunca tem permissão de saque.</p>
        <div className="bal-act"><Link href="/corretora?c=new" className="btn">Conectar corretora</Link><Link href="/trade" className="btn s">Ver o gráfico</Link></div></div>
      {p.acct && !p.acct.demo.exists && <p className="src">Ou toque em <b>Conta real</b> acima e crie uma <b>conta demo</b> para operar com saldo fictício.</p>}
    </section>);
  // livre e em trade somam o patrimônio; se a corretora não informou o livre, a barra não aparece
  const eq = p.equity, free = p.available === null || eq === null || eq <= 0 ? null : Math.min(100, Math.max(0, (p.available / eq) * 100)), used = free === null ? null : 100 - free, [int, dec] = eq === null ? ["—", ""] : m(eq).split(",");
  const pc = (v: number) => (hide ? "••" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: v > 0 && v < 10 ? 1 : 0 })}%`), T = p.page ? "bk" : "bal";
  return (
    <section className="bal-wrap" aria-label="Seu saldo" data-testid="bal">
      {p.acct && !p.seg && <div className="acct-bar"><AccountSwitch info={p.acct} /></div>}
      <div className="wl" data-testid={p.page ? "bk-kpis" : undefined}>
        {p.acct && p.seg && <AccountSwitch info={p.acct} seg />}
        <div className="wl-top"><span className="wl-k">Saldo total{eye}</span><span className={`wl-b ${p.exId === "demo" ? "demo" : p.env === "testnet" ? "demo" : ""}`}><i className={p.error ? "off" : ""} />{p.error ? "Sem leitura agora" : p.exId === "demo" ? "DEMO" : p.env === "testnet" ? "TESTNET" : p.exchange}</span></div>
        <p className="wl-v num" data-testid={`${T}-equity`}><small>US$</small> <b>{hide ? "••••" : int}</b>{!hide && dec !== undefined && dec !== "" && <span>,{dec}</span>}</p>
        <div className="wl-r"><span>Em aberto <b className={`num ${tone(p.upnl)}`} data-testid={`${T}-upnl`}>{m(p.upnl, true)}</b></span><span>Últimos 7 dias <b className={`num ${tone(p.realized7d)}`} data-testid={`${T}-rpnl`}>{m(p.realized7d, true)}</b></span></div>
        {!hide && p.curve && <Curve v={p.curve} />}
        {free !== null && used !== null && <div className="wl-al"><div className="wl-bar" aria-hidden="true"><i style={{ width: `${free}%` }} /><i style={{ width: `${used}%` }} /></div>
          <span><i />Disponível <b className="num">{m(p.available)}</b><em>{pc(free)}</em></span><span><i />Em trades <b className="num">{m(Math.max(0, (eq ?? 0) - (p.available ?? 0)))}</b><em>{pc(used)}</em></span></div>}
        {(p.positions !== undefined || p.orders !== undefined) && <p className="wl-t">{p.positions ? `${p.positions} ${p.positions === 1 ? "posição aberta" : "posições abertas"}` : "Nenhuma posição aberta"}{p.orders ? ` e ${p.orders} ${p.orders === 1 ? "ordem esperando" : "ordens esperando"}` : ""}.</p>}
        {acts}
      </div>
      {p.error && <p className="src" role="alert">Não foi possível ler a conta agora. Valores podem estar desatualizados.</p>}
      {p.updated && !p.error && <p className="src">Atualizado {p.updated} · fonte: {p.exchange}{!p.page && <> · <Link href={p.href ?? "/corretora"} className="lnk">Ver carteira</Link></>}</p>}
    </section>);
}
