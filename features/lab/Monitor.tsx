"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { ivOf, type Iv } from "@/lib/chart/intervals";
import { cleanStrategy, DEF_EXIT, explain, type Strategy } from "@/lib/chart/strategy";
import { DEF_CFG, type Cfg } from "@/lib/lab/backtest";
import { read, write } from "@/features/chart/market";
import { cls, f, sg, when } from "@/features/pc/viz";
import { watchNow, type Live } from "@/lib/lab/live";
import { loadCandles } from "./run";
import { send, type OpenChart } from "./open";
import { dropDoc, putDoc, useDocs } from "./store";
export interface Mon { s: Strategy; symbol: string; iv: Iv; from: number; cfg: Partial<Cfg>; paused?: number; base?: { pf: number | null; maxDd: number; avgR: number; perMonth: number } }
const ST = { wait: "Aguardando entrada", sig: "Sinal agora", pos: "Em operação", off: "Pausada", err: "Sem dados" } as const;
/** Simulação ao vivo: refaz o mesmo cálculo do backtest com as velas reais desde o dia em que a pessoa ligou. Nenhuma ordem é enviada. */
export function Monitor({ compact, onOpen }: { compact?: boolean; onOpen?: (x: OpenChart) => void }) {
  const l = useDocs<Mon>("monitor"), [r, setR] = useState<Record<string, Live | null>>({}), router = useRouter(), ref = useRef(l), said = useRef<Record<string, number>>({}); ref.current = l; const key = l.map((d) => `${d.id}${d.at}`).join();
  useEffect(() => { let off = false; said.current = read("tdc:monsaid", {}); const go = async () => { for (const d of ref.current) { if (off) return; const m = d.data, s = cleanStrategy(m.s); if (!s) continue; try { const c = await loadCandles(m.symbol, m.iv, Math.min(5000, Math.ceil((Date.now() - m.from) / ivOf(m.iv).ms) + 800)); if (off) return; const x = watchNow(c, { ...s, exit: s.exit ?? DEF_EXIT }, m.from, { ...DEF_CFG, ...m.cfg }, m.paused, m.base); setR((v) => ({ ...v, [d.id]: x })); if (x.state === "sig" && x.last && (said.current[d.id] ?? 0) < x.last.t) { said.current[d.id] = x.last.t; write("tdc:monsaid", said.current); if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(`${s.name}: ${x.last.dir === "long" ? "compra" : "venda"} em ${m.symbol.replace("USDT", "")}`, { body: `Simulação no ${ivOf(m.iv).label}. A condição apareceu na vela que fechou.` }); } } catch { if (!off) setR((v) => ({ ...v, [d.id]: null })); } } }; void go(); const i = setInterval(() => void go(), 60_000); return () => { off = true; clearInterval(i); }; }, [key]);
  const view = (d: (typeof l)[number]) => { const m = d.data, x = r[d.id], o: OpenChart = { symbol: m.symbol, iv: m.iv, strat: m.s, trades: x ? [...x.r.trades, ...(x.r.open ? [x.r.open] : [])].map((t) => ({ t: t.t, to: t.to, e: t.e, x: t.x, up: t.dir === "long", r: t.r, open: t === x.r.open })) : null }; if (onOpen) onOpen(o); else router.push(send("chart", o)); };
  return <div className="mo" data-testid="monitor">{!l.length && <p className="lb-n">Nada em acompanhamento. No Backtest, clique em “Acompanhar ao vivo” para ver a estratégia rodar em simulação com preços reais.</p>}{l.map((d) => { const m = d.data, x = r[d.id], st = m.paused ? "off" : x === null ? "err" : x?.state ?? null, dir = m.s.dir === "short" ? "short" : "long"; return <article key={d.id} className={`mo-c ${st ?? ""}`}><header><b>{m.s.name}</b><span>{m.symbol.replace("USDT", "")} · {ivOf(m.iv).label}</span><em>{st ? ST[st] : "Calculando…"}</em></header>
    <div className="mo-k"><span>Desde {when(m.from)}</span><span>{x?.r.m.trades ?? 0} trades</span><span>Resultado <b className={`num ${cls(x?.net)}`}>{sg(x?.net, 2, "%")}</b></span><span>Queda <b className="num">{f(x?.r.m.maxDd, 1)}%</b></span>{x?.r.open && <span>Aberto <b className={`num ${cls(x.r.open.r)}`}>{sg(x.r.open.r, 2)}R</b></span>}</div>
    {x?.worse && x.worse.length > 0 && <p className="mo-w" role="status">Fora do que o teste mostrou: {x.worse.join("; ")}. Nada foi desligado.</p>}
    {!compact && x && !x.r.open && <ul className="mo-r">{explain(x.d, m.s, dir).map((e, i) => <li key={i} data-ok={e.ok}>{e.text}</li>)}</ul>}
    <footer><button type="button" className="gx-b" onClick={() => view(d)}>Ver no gráfico</button><button type="button" className="gx-b" onClick={() => putDoc("monitor", d.id, { ...m, paused: m.paused ? undefined : Date.now() })}>{m.paused ? "Continuar" : "Pausar"}</button><button type="button" className="gx-i" aria-label="Encerrar" title="Encerrar" onClick={() => dropDoc("monitor", d.id)}><Icon name="trash" size={15} /></button></footer></article>; })}{l.length > 0 && <p className="lb-n">Simulação com preços reais, taxa e escorregão. Nenhuma ordem é enviada. Os avisos daqui precisam do app aberto; para avisar com ele fechado, crie um alerta da estratégia.</p>}</div>;
}
