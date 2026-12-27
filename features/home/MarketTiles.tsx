"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Ticker } from "@/lib/futures/market";
import { readFavs } from "@/features/terminal/MarketPicker";

const BASE = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "DOGEUSDT"];
const px = (v: number | null) => (v == null ? "—" : `US$ ${v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 1000 ? 0 : v >= 1 ? 2 : 6 })}`);
/** Seis mercados em blocos: os favoritos primeiro. Preços da Bybit, a cada 10 s. */
export function MarketTiles() {
  const [tk, setTk] = useState<Map<string, Ticker> | null>(null), [bad, setBad] = useState(false), [fav, setFav] = useState<string[]>([]);
  useEffect(() => { setFav(readFavs()); const l = () => fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: Ticker[] }) => { if (j.tickers) { setTk(new Map(j.tickers.map((t) => [t.symbol, t]))); setBad(false); } else setBad(true); }).catch(() => setBad(true)); void l(); const i = setInterval(() => document.visibilityState === "visible" && l(), 10000); return () => clearInterval(i); }, []);
  const l = [...new Set([...fav.filter((s) => !tk || tk.has(s)), ...BASE])].slice(0, 6);
  return (<section aria-labelledby="mt-h" data-testid="market-tiles"><div className="hd-h"><h2 id="mt-h">Mercado agora</h2><Link href="/mercado" className="lnk">Ver tudo</Link></div>
    {bad && !tk && <p className="note" role="status">Não foi possível ler os preços agora.</p>}
    <div className="mt-g">{l.map((s) => { const t = tk?.get(s), c = t?.change24hPct ?? null; return (<Link key={s} href={`/trade?s=${s}`}><span><b>{s.replace(/USDT$/, "")}</b><em className={`num ${c === null ? "" : c >= 0 ? "up" : "dn"}`}>{c === null ? "—" : `${c > 0 ? "+" : ""}${c.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`}</em></span><small className="num">{px(t?.last ?? null)}</small></Link>); })}</div></section>);
}
