"use client";
import { Coin } from "@/components/ui/Coin";
import { useEffect, useMemo, useRef, useState } from "react";
import { fmtCompact, type Instrument, type Ticker } from "@/lib/futures/market";

const FAV_KEY = "tt:favs";
export const readFavs = (): string[] => { try { return JSON.parse(localStorage.getItem(FAV_KEY) ?? "[]"); } catch { return []; } };
const writeFavs = (f: string[]) => { try { localStorage.setItem(FAV_KEY, JSON.stringify(f)); } catch { /* sem armazenamento */ } };
type Filter = "all" | "fav" | "gainers" | "losers" | "new";
/** Seletor de contratos: catálogo completo de perpétuos USDT da Bybit, carregado da corretora (nada fixo no código). */
export function MarketPicker({ instruments, tickers, current, onPick, onClose, onFavs }: { instruments: Instrument[]; tickers: Map<string, Ticker>; current: string; onPick: (s: string) => void; onClose: () => void; onFavs?: (f: string[]) => void }) {
  const [q, setQ] = useState(""); const [flt, setFlt] = useState<Filter>("all"); const [favs, setFavs] = useState<string[]>([]); const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { setFavs(readFavs()); inp.current?.focus(); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const toggle = (s: string) => { const n = favs.includes(s) ? favs.filter((x) => x !== s) : [...favs, s]; setFavs(n); writeFavs(n); onFavs?.(n); };
  const list = useMemo(() => {
    const term = q.trim().toUpperCase(); const recent = Date.now() - 30 * 864e5;
    let l = instruments.filter((i) => i.status === "Trading" && (!term || i.symbol.includes(term) || i.base.includes(term)));
    if (flt === "fav") l = l.filter((i) => favs.includes(i.symbol));
    if (flt === "new") l = l.filter((i) => (i.launchTime ?? 0) > recent);
    const t = (s: string) => tickers.get(s);
    if (flt === "gainers") l = [...l].sort((a, b) => (t(b.symbol)?.change24hPct ?? -1e9) - (t(a.symbol)?.change24hPct ?? -1e9));
    else if (flt === "losers") l = [...l].sort((a, b) => (t(a.symbol)?.change24hPct ?? 1e9) - (t(b.symbol)?.change24hPct ?? 1e9));
    else l = [...l].sort((a, b) => (t(b.symbol)?.turnover24h ?? 0) - (t(a.symbol)?.turnover24h ?? 0));
    return l.slice(0, 200);
  }, [instruments, tickers, q, flt, favs]);
  return (
    <div className="tt-pick" role="dialog" aria-label="Escolher contrato">
      <div className="tt-pick-h"><input ref={inp} className="in" placeholder="Buscar contrato (ex.: SOL, PEPE)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar contrato" />
        <button type="button" className="ic" aria-label="Fechar" onClick={onClose}>✕</button></div>
      <div className="tt-pick-f" role="tablist">{([["all", "Volume"], ["fav", "Favoritos"], ["gainers", "Maiores altas"], ["losers", "Maiores quedas"], ["new", "Novos"]] as [Filter, string][]).map(([k, l]) =>
        <button key={k} role="tab" type="button" className="chip" aria-selected={flt === k} aria-pressed={flt === k} onClick={() => setFlt(k)}>{l}</button>)}</div>
      <div className="tt-pick-l"><div className="tt-prow tt-bhead"><span>Contrato · Perpétuo USDT</span><span>Último</span><span>24h</span><span>Volume</span></div>
        {!instruments.length && <div className="tt-empty">Carregando catálogo da Bybit…</div>}
        {instruments.length > 0 && !list.length && <div className="tt-empty">{flt === "fav" ? "Nenhum favorito ainda — toque na estrela de um contrato." : "Nenhum contrato encontrado."}</div>}
        {list.map((i) => { const t = tickers.get(i.symbol); const ch = t?.change24hPct ?? null; return (
          <div key={i.symbol} className="tt-prow" aria-current={i.symbol === current}>
            <button type="button" className="tt-star" aria-pressed={favs.includes(i.symbol)} aria-label={favs.includes(i.symbol) ? `Remover ${i.symbol} dos favoritos` : `Favoritar ${i.symbol}`} onClick={() => toggle(i.symbol)}>★</button>
            <button type="button" className="tt-pbtn" onClick={() => onPick(i.symbol)}><span><Coin symbol={i.base} size={26} /><b>{i.base}</b><span className="mt">USDT</span> <span className="bd">{i.maxLeverage}x</span></span>
              <span className="mono">{t?.last != null ? t.last.toLocaleString("pt-BR", { maximumFractionDigits: t.last >= 1000 ? 2 : t.last >= 1 ? 4 : 8 }) : "—"}</span>
              <span className={`mono ${ch === null ? "" : ch >= 0 ? "up" : "dn"}`}>{ch === null ? "—" : `${ch >= 0 ? "+" : ""}${ch.toFixed(2)}%`}</span>
              <span className="mono mt">{fmtCompact(t?.turnover24h)}</span></button>
          </div>); })}
      </div>
      <p className="tt-src mt">Fonte: Bybit v5 · {instruments.filter((i) => i.status === "Trading").length} contratos negociáveis</p>
    </div>
  );
}
