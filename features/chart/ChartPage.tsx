"use client";
import "./chart.css";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Coin } from "@/components/ui/Coin";
import { Icon } from "@/components/ui/Icon";
import { MarketPicker, readFavs } from "@/features/terminal/MarketPicker";
import type { Iv } from "@/lib/chart/intervals";
import type { Strategy } from "@/lib/chart/strategy";
import type { Cmd } from "./ProChart";
import { Strategies } from "./Strategies";
import { autoDp, pctTxt, price, read, useMarket, write } from "./market";

const ProChart = dynamic(() => import("./ProChart"), { ssr: false, loading: () => <div className="gx-cover st" role="status">Abrindo o gráfico…</div> });
const BASE = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "XAUUSDT", "BNBUSDT", "XRPUSDT", "DOGEUSDT"];
interface St { symbol: string; iv: Iv; strat: Strategy | null }
/** Página do gráfico completo: 1, 2 ou 4 gráficos lado a lado, lista de moedas e estratégias. */
export function ChartPage({ symbol, iv }: { symbol?: string; iv?: Iv }) {
  const wrap = useRef<HTMLDivElement>(null), [ready, setReady] = useState(false), [n, setN] = useState(1), [cur, setCur] = useState(0), [tab, setTab] = useState<"list" | "strat" | null>(null), [full, setFull] = useState(false);
  const [cmds, setCmds] = useState<(Cmd | null)[]>([symbol || iv ? { n: 1, symbol, iv } : null, null, null, null]), [st, setSt] = useState<(St | null)[]>([null, null, null, null]); const c = useRef(1);
  useEffect(() => { const w = read<{ n?: number; tab?: string | null }>("tdc:page", {}); if (window.innerWidth > 900) { if (w.n === 2 || w.n === 4) setN(w.n); setTab(w.tab === null ? null : w.tab === "strat" ? "strat" : "list"); } setReady(true); }, []);
  useEffect(() => { if (ready && window.innerWidth > 900) write("tdc:page", { n, tab }); }, [n, tab, ready]);
  // ocupa exatamente o que sobra da tela abaixo do cabeçalho
  useEffect(() => { const el = wrap.current!; const f = () => { const nav = document.querySelector<HTMLElement>("#bn"), b = nav && getComputedStyle(nav).display !== "none" && getComputedStyle(nav).position === "fixed" ? nav.offsetHeight : 0; el.style.setProperty("--gx-off", `${Math.round(el.getBoundingClientRect().top + window.scrollY + b)}px`); el.style.setProperty("--gx-nav", `${b}px`); }; f(); const ro = new ResizeObserver(f); ro.observe(document.body); window.addEventListener("resize", f); return () => { ro.disconnect(); window.removeEventListener("resize", f); }; }, []);
  const send = useCallback((x: Omit<Cmd, "n">) => { c.current++; const k = c.current; setCmds((l) => l.map((v, i) => (i === cur ? { ...x, n: k } : v))); if (window.innerWidth <= 900) setTab(null); }, [cur]);
  const states = useRef([0, 1, 2, 3].map((i) => (s: St) => setSt((l) => (l[i]?.symbol === s.symbol && l[i]?.iv === s.iv && l[i]?.strat === s.strat ? l : l.map((v, k) => (k === i ? s : v)))))).current;
  const flip = useCallback(() => { setFull((v) => { const w = !v; if (w) void document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); return w; }); }, []);
  useEffect(() => { const f = () => { if (!document.fullscreenElement) setFull(false); }; document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);
  useEffect(() => { document.documentElement.classList.toggle("gx-lock", full); return () => document.documentElement.classList.remove("gx-lock"); }, [full]);
  const now = st[cur], set = (t: "list" | "strat") => setTab(tab === t ? null : t);
  useEffect(() => { if (now) window.history.replaceState(null, "", `/grafico?s=${now.symbol}&tf=${now.iv}`); }, [now?.symbol, now?.iv]); // eslint-disable-line react-hooks/exhaustive-deps
  const layouts = <span className="gx-lay hide-s" role="group" aria-label="Quantos gráficos">{[1, 2, 4].map((k) => <button key={k} type="button" className="gx-i" aria-pressed={n === k} aria-label={`${k} gráfico${k > 1 ? "s" : ""}`} title={`${k} gráfico${k > 1 ? "s" : ""}`} onClick={() => { setN(k); if (cur >= k) setCur(0); }} data-testid={`lay-${k}`}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={k === 1 ? "M4 5h16v14H4z" : k === 2 ? "M4 5h16v14H4zM12 5v14" : "M4 5h16v14H4zM12 5v14M4 12h16"} /></svg></button>)}</span>;
  return (<div ref={wrap} className={`gx-page${full ? " gx-full" : ""}`} data-tab={tab ?? "off"}>
    <h1 className="sr-only">Gráfico</h1>
    <div className={`gx-grid g${n}`}>{ready && Array.from({ length: n }, (_, i) => <ProChart key={i} store={`c${i}`} cmd={cmds[i]} active={i === cur} onActive={() => setCur(i)} onState={states[i]} full={full} onFull={i === 0 ? flip : undefined} extra={i === 0 ? layouts : undefined} />)}</div>
    {tab && <section className="gx-side" aria-label={tab === "list" ? "Lista de moedas" : "Estratégias"}><button type="button" className="gx-i gx-x" onClick={() => setTab(null)} aria-label="Fechar painel"><Icon name="close" size={18} /></button>{tab === "list" ? <Watch now={now?.symbol ?? ""} onPick={(s) => send({ symbol: s })} /> : <Strategies iv0={now?.iv ?? "60"} shown={now?.strat?.id ?? null} onShow={(s) => send({ strat: s })} onOpen={(s, v, g) => send({ symbol: s, iv: v, strat: g })} />}</section>}
    <nav className="gx-rail" aria-label="Painéis"><button type="button" aria-pressed={tab === "list"} onClick={() => set("list")} data-testid="rail-list"><Icon name="star" size={20} /><span>Lista</span></button><button type="button" aria-pressed={tab === "strat"} onClick={() => set("strat")} data-testid="rail-strat"><Icon name="target" size={20} /><span>Estratégias</span></button><Link href={`/trade?s=${now?.symbol ?? "BTCUSDT"}`}><Icon name="bolt" size={20} /><span>Operar</span></Link></nav>
  </div>);
}
function Watch({ now, onPick }: { now: string; onPick: (s: string) => void }) {
  const { inst, tk } = useMarket(), [favs, setFavs] = useState<string[]>([]), [pick, setPick] = useState(false); useEffect(() => { setFavs(readFavs()); }, []);
  const list = favs.length ? favs : BASE.filter((s) => !inst.length || inst.some((i) => i.symbol === s));
  return (<div className="gx-st"><div className="gx-st-h"><b>{favs.length ? "Suas favoritas" : "Principais"}</b><button type="button" className="gx-b" onClick={() => setPick(true)} data-testid="wl-add"><Icon name="plus" size={15} />Moedas</button></div>
    <div className="gx-wl">{list.map((s) => { const t = tk.get(s), ch = t?.change24hPct ?? null, b = s.replace(/USDT$/, ""); return <button key={s} type="button" aria-current={s === now} onClick={() => onPick(s)}><Coin symbol={b} size={24} /><b>{b}</b><span className="num">{t?.last != null ? price(t.last, autoDp(t.last)) : "—"}</span><span className={`num ${ch === null ? "" : ch >= 0 ? "up" : "dn"}`}>{ch === null ? "—" : pctTxt(ch)}</span></button>; })}</div>
    {!favs.length && <p className="gx-n">Toque em Moedas e marque a estrela para montar a sua lista.</p>}
    {pick && <><div className="tt-scrim" onClick={() => setPick(false)} /><MarketPicker instruments={inst} tickers={tk} current={now} onPick={(s) => { onPick(s); setPick(false); }} onClose={() => setPick(false)} onFavs={setFavs} /></>}</div>);
}
