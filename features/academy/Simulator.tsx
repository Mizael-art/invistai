"use client";
import { useEffect, useMemo, useState } from "react";
import { generate } from "@/lib/academy/gen";
import { calcRisk, simulate } from "@/lib/academy/risk";
import { CandleChart, rangeOf, fmt, type UserMark } from "./CandleChart";
import { num } from "./client";

/** Simulador de operações (100% local, sem dinheiro real e sem corretora). Cenários gerados — identificados como simulação. */
const SCEN = [
  { id: "a", name: "Cenário A · tendência de alta com pullbacks", seed: 101, path: [[0, 0], [10, 5], [15, 3], [27, 10], [33, 7.5], [46, 15], [52, 12.5], [66, 20], [72, 18], [90, 24]] },
  { id: "b", name: "Cenário B · range e rompimento", seed: 202, path: [[0, 0], [8, 4.4], [14, 1.4], [22, 4.4], [28, 2], [36, 4.5], [40, 9], [48, 6], [60, 13], [90, 16]] },
  { id: "c", name: "Cenário C · topo e reversão", seed: 303, path: [[0, 0], [12, 8], [18, 4], [26, 8.1], [34, 2], [40, 4], [56, -4], [64, -1], [90, -9]] },
  { id: "d", name: "Cenário D · lateral com armadilhas", seed: 404, path: [[0, 0], [8, 3], [16, -3], [24, 3.2], [32, -3.1], [40, 3], [48, -2.8], [60, 3.4], [75, -3.2], [90, 0]] },
];
const N = 90, CUT = 50;

export function Simulator() {
  const [sc, setSc] = useState(SCEN[0].id); const [shown, setShown] = useState(CUT); const [running, setRunning] = useState(false);
  const [f, setF] = useState({ side: "long" as "long" | "short", entry: "", stop: "", tp: "", capital: "1000", risk: "1", lev: "3" });
  const s = SCEN.find((x) => x.id === sc)!;
  const all = useMemo(() => generate({ seed: s.seed, n: N, start: 100, path: s.path.map(([i, p]) => ({ i, p })), noise: 0.45, wick: 0.5 }), [s]);
  const range = useMemo(() => rangeOf(all), [all]);
  useEffect(() => { if (!running) return; if (shown >= N) { setRunning(false); return; } const t = setTimeout(() => setShown((v) => v + 1), 140); return () => clearTimeout(t); }, [running, shown]);
  const entry = num(f.entry), stop = num(f.stop), tp = num(f.tp);
  const valid = entry > 0 && stop > 0 && tp > 0 && (f.side === "long" ? stop < entry && tp > entry : stop > entry && tp < entry);
  const risk = valid ? calcRisk({ capital: num(f.capital), riskPct: num(f.risk), entry, stop, target: tp, leverage: num(f.lev) }) : null;
  const sim = valid && shown > CUT ? simulate(f.side, entry, stop, tp, all.slice(CUT, shown)) : null;
  const finished = sim && (sim.result === "alvo" || sim.result === "stop");
  useEffect(() => { if (finished) setRunning(false); }, [finished]);
  const marks: UserMark[] = []; if (entry > 0) marks.push({ kind: "level", price: entry, label: "Entrada", tone: "w" }); if (stop > 0) marks.push({ kind: "level", price: stop, label: "Stop", tone: "r" }); if (tp > 0) marks.push({ kind: "level", price: tp, label: "Alvo", tone: "g" });
  const reset = (id = sc) => { setSc(id); setShown(CUT); setRunning(false); };
  return (
    <section className="card ac-simu" data-testid="simulator">
      <div className="ac-calc-h"><b>Simulador de operações</b><span className="bd v">Operação simulada · sem dinheiro real</span></div>
      <label className="field"><span>Cenário (gerado para treino)</span><select value={sc} onChange={(e) => reset(e.target.value)}>{SCEN.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <CandleChart candles={all.slice(0, shown)} range={range} marks={marks} revealFrom={shown > CUT ? CUT : undefined} badge="Cenário simulado" title={s.name} />
      <div className="seg" role="group" aria-label="Lado">{(["long", "short"] as const).map((x) => <button key={x} className={f.side === x ? "on" : ""} onClick={() => setF({ ...f, side: x })} disabled={shown > CUT}>{x === "long" ? "LONG" : "SHORT"}</button>)}</div>
      <div className="ac-row wrap">
        {([["entry", "Entrada"], ["stop", "Stop"], ["tp", "Alvo"], ["capital", "Capital fictício"], ["risk", "Risco %"], ["lev", "Alavancagem ×"]] as const).map(([k, l]) => <label key={k} className="field"><span>{l}</span><input inputMode="decimal" value={f[k]} disabled={shown > CUT} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
      </div>
      {risk && <p className="src">Quantidade {risk.qty.toLocaleString("pt-BR", { maximumSignificantDigits: 5 })} · risco {fmt(risk.riskMoney, 2)} · margem {fmt(risk.margin, 2)} · R:R {risk.rr ? fmt(risk.rr, 2) : "—"} · liquidação ≈ {fmt(risk.liq, 2)}{risk.liqBeforeStop ? " ⚠ antes do stop" : ""}</p>}
      {!valid && (f.entry || f.stop || f.tp) && <p className="err">{f.side === "long" ? "LONG: stop abaixo e alvo acima da entrada." : "SHORT: stop acima e alvo abaixo da entrada."}</p>}
      <div className="row">
        <button className="btn" disabled={!valid || running || shown >= N || !!finished} onClick={() => setRunning(true)}>{shown > CUT ? "Continuar" : "Simular"}</button>
        <button className="btn s" onClick={() => setRunning(false)} disabled={!running}>Pausar</button>
        <button className="btn s" onClick={() => reset()}>Recomeçar</button>
      </div>
      {sim && risk && <div className="ac-sim-out" role="status"><b>{sim.result === "alvo" ? "Alvo atingido" : sim.result === "stop" ? "Stop atingido" : sim.result === "aberta" ? "Posição aberta" : "Aguardando o preço chegar à entrada"}</b>
        <p>{sim.result === "alvo" || sim.result === "stop" ? `${sim.r > 0 ? "+" : ""}${fmt(sim.r, 2)}R · ${sim.r * risk.riskMoney >= 0 ? "+" : ""}${fmt(sim.r * risk.riskMoney, 2)} USDT fictícios (sem taxas)` : "A simulação segue revelando candles."}</p>
        <p className="src">Resultado hipotético. Regra conservadora: se stop e alvo cabem no mesmo candle, conta o stop.</p></div>}
    </section>
  );
}
