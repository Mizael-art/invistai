"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMarket, autoDp, pctTxt, price } from "@/features/chart/market";
import { useSaved } from "@/features/lab/store";
import { useTasks } from "./tasks";
const SAVE = { local: "Salvo neste aparelho", sync: "Salvo na conta", saving: "Salvando…", full: "Aparelho sem espaço" };
/** Barra de estado: conexão real com a corretora, preços, tarefas em andamento, salvamento e relógio. */
export function PcStatus({ version }: { version: string | null }) {
  const { tk, err } = useMarket(), saved = useSaved(), tasks = useTasks(), [now, setNow] = useState<Date | null>(null), [ms, setMs] = useState<number | null>(null), [on, setOn] = useState(true);
  useEffect(() => { setNow(new Date()); const i = setInterval(() => setNow(new Date()), 1000), ping = async () => { if (document.visibilityState !== "visible") return; const t = performance.now(); try { const r = await fetch("/api/futures/orderbook?symbol=BTCUSDT", { cache: "no-store" }); setMs(r.ok ? Math.round(performance.now() - t) : null); setOn(r.ok); } catch { setOn(false); setMs(null); } }; void ping(); const j = setInterval(ping, 30_000); return () => { clearInterval(i); clearInterval(j); }; }, []);
  const hh = (utc: boolean) => now?.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit", ...(utc ? { timeZone: "UTC" } : {}) }) ?? "";
  return <footer className="pcx-s" data-testid="pc-status"><span title={ms !== null ? `Resposta em ${ms} ms, do app até a Bybit` : undefined}><i className={on && !err ? "ok" : "bad"} />{on && !err ? `Bybit${ms !== null ? ` ${ms} ms` : ""}` : "Sem conexão com a Bybit"}</span>{["BTCUSDT", "ETHUSDT", "SOLUSDT", "XAUUSDT"].map((s) => { const t = tk.get(s); return t?.last ? <Link key={s} href={`/grafico?s=${s}`}>{s.replace("USDT", "")} <b className="num">{price(t.last, autoDp(t.last))}</b> <em className={`num ${(t.change24hPct ?? 0) >= 0 ? "up" : "dn"}`}>{pctTxt(t.change24hPct ?? 0)}</em></Link> : null; })}<span className="sp" />{tasks.map((t) => <span key={t.id} className="task" title={t.name}><progress max={t.all || 1} value={t.done} />{t.name}<button type="button" onClick={t.cancel} aria-label={`Cancelar ${t.name}`}>✕</button></span>)}<span>{SAVE[saved]}</span><span className="num" title="Seu horário">{hh(false)}</span><span className="num" title="Horário do mercado">{hh(true)} UTC</span>{version && <span>v{version}</span>}</footer>;
}
