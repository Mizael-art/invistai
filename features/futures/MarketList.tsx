"use client";
import { Coin } from "@/components/ui/Coin";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { fmtCompact, type Instrument, type Ticker } from "@/lib/futures/market";
import { readFavs } from "@/features/terminal/MarketPicker";

type Tab = "fav" | "hot" | "gain" | "lose" | "new" | "all";
type Sort = "vol" | "price" | "chg";
const TABS: [Tab, string][] = [["fav", "Favoritos"], ["hot", "Em alta"], ["gain", "Maiores altas"], ["lose", "Maiores quedas"], ["new", "Novos"], ["all", "Perpétuos USDT"]];
const px = (v: number | null) => (v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 1000 ? 2 : v >= 1 ? 4 : 8 }));

/** Lista de mercados de futuros no estilo de corretora: abas, busca, ordenação e variação colorida.
 *  Dados reais da Bybit (catálogo + tickers), atualizados a cada 10s. Tocar numa linha abre o terminal. */
export function MarketList({ compact = false, initialTab = "hot", limit }: { compact?: boolean; initialTab?: Tab; limit?: number }) {
  const [inst, setInst] = useState<Instrument[]>([]); const [tk, setTk] = useState<Map<string, Ticker>>(new Map()); const [err, setErr] = useState(false);
  const [tab, setTab] = useState<Tab>(initialTab); const [q, setQ] = useState(""); const [sort, setSort] = useState<{ k: Sort; d: 1 | -1 } | null>(null); const [favs, setFavs] = useState<string[]>([]);
  useEffect(() => {
    setFavs(readFavs());
    fetch("/api/futures/instruments").then((r) => (r.ok ? r.json() : Promise.reject())).then((j: { instruments: Instrument[] }) => setInst(j.instruments.filter((i) => i.quote === "USDT" && i.settle === "USDT" && i.contractType === "LinearPerpetual" && i.status === "Trading"))).catch(() => setErr(true));
    const lt = () => fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: Ticker[] }) => j.tickers && setTk(new Map(j.tickers.map((t) => [t.symbol, t])))).catch(() => setErr(true));
    lt(); const i = setInterval(() => document.visibilityState === "visible" && lt(), 10000); return () => clearInterval(i);
  }, []);
  useEffect(() => { if (tab === "fav" && !favs.length && inst.length && initialTab === "fav") setTab("hot"); }, [tab, favs, inst, initialTab]);
  const rows = useMemo(() => {
    const term = q.trim().toUpperCase(); const recent = Date.now() - 45 * 864e5; const t = (s: string) => tk.get(s);
    let l = inst.filter((i) => !term || i.symbol.includes(term) || i.base.includes(term));
    if (tab === "fav") l = l.filter((i) => favs.includes(i.symbol)); if (tab === "new") l = l.filter((i) => (i.launchTime ?? 0) > recent);
    const vol = (s: string) => t(s)?.turnover24h ?? 0, chg = (s: string) => t(s)?.change24hPct ?? 0;
    if (tab === "gain" || tab === "lose") l = l.filter((i) => vol(i.symbol) > 2e6);   // evita moedas sem liquidez no topo
    l = [...l].sort((a, b) => tab === "gain" ? chg(b.symbol) - chg(a.symbol) : tab === "lose" ? chg(a.symbol) - chg(b.symbol) : tab === "new" ? (b.launchTime ?? 0) - (a.launchTime ?? 0) : vol(b.symbol) - vol(a.symbol));
    if (sort) l = [...l].sort((a, b) => { const va = sort.k === "vol" ? vol(a.symbol) : sort.k === "chg" ? chg(a.symbol) : t(a.symbol)?.last ?? 0, vb = sort.k === "vol" ? vol(b.symbol) : sort.k === "chg" ? chg(b.symbol) : t(b.symbol)?.last ?? 0; return (va - vb) * sort.d; });
    return l.slice(0, limit ?? 300);
  }, [inst, tk, tab, q, sort, favs, limit]);
  const sortBtn = (k: Sort, label: string) => <button type="button" className="ml-sort" onClick={() => setSort((s) => (s?.k === k ? (s.d === -1 ? { k, d: 1 } : null) : { k, d: -1 }))} aria-label={`Ordenar por ${label}`}>{label}{sort?.k === k ? (sort.d === -1 ? " ↓" : " ↑") : ""}</button>;
  return (
    <section className={`ml ${compact ? "compact" : ""}`} aria-label="Mercados de futuros">
      {!compact && <div className="ml-search"><input className="in" placeholder="Buscar contrato (ex.: BTC, SOL, PEPE)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar contrato" /></div>}
      <div className="ml-tabs" role="tablist">{TABS.filter(([k]) => !compact || k !== "all").map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="ml-head">{sortBtn("vol", "Nome / Vol 24h")}{sortBtn("price", "Último preço")}{sortBtn("chg", "Var. 24h")}</div>
      {err && !inst.length && <div className="tt-empty">Não foi possível carregar os mercados da Bybit agora.</div>}
      {!err && !inst.length && Array.from({ length: compact ? 6 : 12 }, (_, i) => <div key={i} className="ml-row sk" style={{ height: 52 }} />)}
      {inst.length > 0 && !rows.length && <div className="tt-empty">{tab === "fav" ? "Sem favoritos ainda. No terminal, toque na ★ de um contrato." : "Nenhum contrato encontrado."}</div>}
      {rows.map((i) => { const t = tk.get(i.symbol); const c = t?.change24hPct ?? null; return (
        <Link key={i.symbol} href={`/trade?s=${i.symbol}`} className="ml-row" data-testid="ml-row">
          <span className="ml-id"><Coin symbol={i.base} /><span className="ml-name"><b>{i.base}</b><span className="mt">USDT</span> <span className="ml-perp">Perp</span><small className="mt">Vol {fmtCompact(t?.turnover24h)}</small></span></span>
          <span className="ml-px mono">{px(t?.last ?? null)}</span>
          <span className={`ml-chg mono ${c === null ? "" : c >= 0 ? "up" : "dn"}`}>{c === null ? "—" : `${c >= 0 ? "+" : ""}${c.toFixed(2)}%`}</span>
        </Link>); })}
      {compact && <Link href="/mercado" className="ml-more">Ver todos os mercados →</Link>}
    </section>
  );
}
