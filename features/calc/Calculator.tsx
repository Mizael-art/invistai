"use client";
import { useState } from "react";
import { compound, LIMITS, parseMoney } from "@/lib/calc/compound";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const sign = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${brl(Math.abs(v))}`;
const tempo = (m: number) => (m % 12 === 0 ? `${m / 12} ${m === 12 ? "ano" : "anos"}` : `${m} ${m === 1 ? "mês" : "meses"}`);
export function Calculator() {
  const [cap, setCap] = useState("1.000"), [dep, setDep] = useState("0"), [months, setMonths] = useState(12), [rate, setRate] = useState(3), [bad, setBad] = useState(3), [view, setView] = useState<"real" | "ideal">("real");
  const input = { capital: parseMoney(cap), monthly: parseMoney(dep), months, ratePct: rate };
  const ideal = compound({ ...input, badEvery: 0 }), real = compound({ ...input, badEvery: bad }), t = view === "ideal" ? ideal : real;
  const seg = <T extends number>(label: string, v: T, set: (x: T) => void, opts: [T, string][]) => (<div className="field"><span className="calc-l">{label}</span>
    <div className="seg" role="group" aria-label={label}>{opts.map(([x, s]) => <button key={x} type="button" className={v === x ? "on" : ""} aria-pressed={v === x} onClick={() => set(x)}>{s}</button>)}</div></div>);
  const box = (title: string, r: typeof ideal, id: string) => (<div className="card calc-r" data-testid={id}><span className="mt">{title}</span><b className="mono">{brl(r.final)}</b>
    <span className={`mono ${r.result >= 0 ? "up" : "dn"}`}>{sign(r.result)}</span><span className="src">sobre {brl(r.invested)} colocados</span></div>);
  return (<>
    <div className="card">
      <div className="grid g2">
        <div className="field"><label htmlFor="c-cap">Quanto você tem para começar (R$)</label><input id="c-cap" inputMode="decimal" value={cap} onChange={(e) => setCap(e.target.value)} maxLength={16} /></div>
        <div className="field"><label htmlFor="c-dep">Quanto vai colocar por mês (R$)</label><input id="c-dep" inputMode="decimal" value={dep} onChange={(e) => setDep(e.target.value)} maxLength={16} /></div>
      </div>
      {seg("Por quanto tempo", months, setMonths, [[3, "3 meses"], [6, "6 meses"], [12, "1 ano"], [24, "2 anos"], [36, "3 anos"]])}
      <div className="field"><label htmlFor="c-m">Ou digite os meses (até {LIMITS.months})</label><input id="c-m" type="number" min={1} max={LIMITS.months} value={months} onChange={(e) => setMonths(Math.max(1, Math.min(LIMITS.months, Math.round(+e.target.value) || 1)))} /></div>
      {seg("Rendimento num mês bom", rate, setRate, [[3, "3%"], [4, "4%"], [5, "5%"]])}
      {seg("Meses de perda", bad, setBad, [[6, "1 a cada 6"], [4, "1 a cada 4"], [3, "1 a cada 3"]])}
    </div>
    <div className="grid g2" aria-live="polite">{box(`Com 1 mês ruim a cada ${bad} (−${rate}%)`, real, "calc-real")}{box(`Se todos os meses dessem ${rate}%`, ideal, "calc-ideal")}</div>
    <p className="note"><b>É uma simulação, não uma previsão.</b> O percentual é uma hipótese que você escolheu: o VIP não tem rendimento garantido e o TRADEON não promete resultado. Na prática os meses variam, podem vir várias perdas seguidas e maiores que estas, e você pode perder o que colocou. Taxas, impostos e a assinatura não estão descontados.</p>
    <section className="card" aria-labelledby="calc-h"><div className="row sp"><h2 id="calc-h">Mês a mês, em {tempo(months)}</h2>
      <div className="seg" role="group" aria-label="Cenário da tabela" style={{ width: "auto" }}><button type="button" className={view === "real" ? "on" : ""} aria-pressed={view === "real"} onClick={() => setView("real")}>Com meses ruins</button><button type="button" className={view === "ideal" ? "on" : ""} aria-pressed={view === "ideal"} onClick={() => setView("ideal")}>Só meses bons</button></div></div>
      <div className="tw" tabIndex={0} role="region" aria-label="Tabela da simulação mês a mês"><table data-testid="calc-table"><thead><tr><th>Mês</th><th>Rendeu</th><th>Resultado</th><th>Aporte</th><th>Saldo</th></tr></thead><tbody>
        {t.rows.map((r) => <tr key={r.month}><td>{r.month}</td><td className={`num ${r.ratePct < 0 ? "dn" : "up"}`}>{r.ratePct < 0 ? "−" : "+"}{Math.abs(r.ratePct)}%</td><td className={`num ${r.result < 0 ? "dn" : "up"}`}>{sign(r.result)}</td><td className="num">{brl(r.deposit)}</td><td className="num"><b>{brl(r.end)}</b></td></tr>)}
      </tbody></table></div></section>
  </>);
}
