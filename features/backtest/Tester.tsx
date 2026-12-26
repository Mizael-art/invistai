"use client";
import { useState } from "react";
import { LineChart } from "@/components/ui/LineChart";
import data from "@/lib/backtest/data.json";
import { combine, fit, lastMonths, range, runPeriod, sameLength, toDay, toIso, type Track } from "@/lib/backtest/period";
import { parseMoney } from "@/lib/calc/compound";

export type Method = "bot" | "ia24" | "claude";
const D = data as unknown as Record<Method, Track>;
const INFO: Record<Method, { name: string; text: string }> = {
  bot: { name: "Bot", text: "Opera cripto no 4h, com até 3 trades abertos. Para no mês ao ganhar 10% ou perder 10%." },
  ia24: { name: "IA 24h", text: "Opera as 40 criptos mais negociadas no 4h, arriscando 0,4% da conta por trade. Para no mês ao perder 5%." },
  claude: { name: "Claude", text: "Só as regras que ela segue, em 30 criptos no 4h, arriscando 1% por trade. Para no mês ao perder 10%. As decisões dela não podem ser refeitas no passado, então ao vivo o resultado será diferente." },
};
const KEYS = Object.keys(INFO) as Method[];
const PRE: [number, string][] = [[3, "3 meses"], [6, "6 meses"], [12, "1 ano"], [24, "2 anos"], [36, "3 anos"], [0, "Tudo"]];
const usd = (v: number) => `${v < 0 ? "−" : ""}US$ ${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pc = (v: number, c = 1) => `${v < -0.05 ? "−" : v > 0.05 ? "+" : ""}${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c })}%`;
const tone = (v: number) => (v < -0.05 ? "dn" : v > 0.05 ? "up" : "");
const br = (iso: string) => iso.split("-").reverse().join("/"), mon = (k: string) => new Date(`${k}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

/** Testador: escolhe o método, o período e o valor. Tudo sai do backtest, nada é projetado. */
export function Tester({ initial = ["bot"] }: { initial?: Method[] }) {
  const [ms, setMs] = useState<Method[]>(initial), [cap, setCap] = useState("1.000"), [pre, setPre] = useState<number | null>(12), [dates, setDates] = useState<[string, string]>(["", ""]);
  const list = ms.map((k) => D[k]), t = list[0], [a, b] = range(t), capital = Math.min(1e8, parseMoney(cap)) || 1000;
  const [from, to] = pre === null ? fit(t, toDay(dates[0]), toDay(dates[1])) : pre === 0 ? [a, b] : lastMonths(t, pre), r = runPeriod(combine(list, from, to), from, to, capital), s = sameLength(list, r.days);
  const toggle = (k: Method) => setMs((v) => (v.includes(k) ? (v.length > 1 ? v.filter((x) => x !== k) : v) : KEYS.filter((x) => x === k || v.includes(x))));
  const pick = (i: 0 | 1, v: string) => { const n: [string, string] = pre === null ? [...dates] : [toIso(from), toIso(to)]; n[i] = v; setDates(n); setPre(null); };
  const step = Math.max(1, Math.floor(r.curve.length / 160)), adjusted = pre === null && ((dates[0] && dates[0] !== toIso(from)) || (dates[1] && dates[1] !== toIso(to)));
  return (<div className="cld" data-testid="tester">
    <div className="card">
      <div className="field"><span className="calc-l">O que você quer testar (pode juntar)</span><div className="seg" role="group" aria-label="Método">{KEYS.map((k) => <button key={k} type="button" className={ms.includes(k) ? "on" : ""} aria-pressed={ms.includes(k)} data-testid={`bt-${k}`} onClick={() => toggle(k)}>{INFO[k].name}</button>)}</div></div>
      {ms.map((k) => <p key={k} className="mt" style={{ margin: "0 0 12px" }}>{ms.length > 1 && <b>{INFO[k].name}: </b>}{INFO[k].text}</p>)}
      {ms.length > 1 && <p className="note" data-testid="bt-split" style={{ margin: "0 0 16px" }}>O valor é dividido em {ms.length} partes iguais no começo, uma para cada. Eles usam sinais parecidos e muitas vezes perdem juntos.</p>}
      <div className="field"><span className="calc-l">Período</span><div className="seg" role="group" aria-label="Período">{PRE.map(([n, l]) => <button key={n} type="button" className={pre === n ? "on" : ""} aria-pressed={pre === n} data-testid={`bt-p${n}`} onClick={() => setPre(n)}>{l}</button>)}</div></div>
      <div className="grid g2"><div className="field"><label htmlFor="bt-from">De</label><input id="bt-from" type="date" min={toIso(a)} max={toIso(b)} value={pre === null && dates[0] ? dates[0] : toIso(from)} onChange={(e) => pick(0, e.target.value)} /></div><div className="field"><label htmlFor="bt-to">Até</label><input id="bt-to" type="date" min={toIso(a)} max={toIso(b)} value={pre === null && dates[1] ? dates[1] : toIso(to)} onChange={(e) => pick(1, e.target.value)} /></div></div>
      {adjusted && <p className="mt" role="status" data-testid="bt-fit" style={{ margin: "0 0 12px" }}>Usamos de {br(toIso(from))} a {br(toIso(to))}: há dados de {br(toIso(a))} a {br(toIso(b))}, e o mínimo são 30 dias.</p>}
      <div className="field"><label htmlFor="bt-cap">Valor inicial (US$)</label><input id="bt-cap" inputMode="decimal" value={cap} onChange={(e) => setCap(e.target.value)} maxLength={14} /></div>
    </div>
    <p className="note"><b>Simulação com preços do passado, já com taxas.</b> Ninguém ganhou esse dinheiro. As regras foram escolhidas olhando estes mesmos anos, então ao vivo o resultado tende a ser menor. Você pode perder o que colocar.</p>
    <div className="cv-kpis" aria-live="polite" data-testid="bt-result">
      <div className="card cv-kpi"><span className="src">{usd(capital)} teriam virado</span><b className="num" data-testid="bt-final">{usd(r.final)}</b><small className={`src ${tone(r.pct)}`}>{pc(r.pct)} de {br(toIso(from))} a {br(toIso(to))}</small></div>
      <div className="card cv-kpi"><span className="src">Maior queda no caminho</span><b className="num dn">{r.drop.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%</b><small className="src">Do ponto mais alto ao mais baixo</small></div>
      <div className="card cv-kpi"><span className="src">Meses com ganho</span><b className="num">{r.good} de {r.months.length}</b><small className="src">{r.bad} com perda</small></div>
      <div className="card cv-kpi"><span className="src">Trades</span><b className="num">{r.trades}</b><small className="src">{r.trades ? `${Math.round((r.won / r.trades) * 100)}% ganharam` : "Nenhum no período"}</small></div>
    </div>
    <section className="card"><h2 className="cv-h">Saldo no período</h2><LineChart values={r.curve.filter((_, i) => i % step === 0 || i === r.curve.length - 1)} height={200} label={`Saldo de ${usd(capital)} a ${usd(r.final)}`} labels={{ max: usd(Math.max(...r.curve)), min: usd(Math.min(...r.curve)), start: br(toIso(from)), end: br(toIso(to)) }} /></section>
    {s && <section className="card" data-testid="bt-luck"><h2 className="cv-h">E se fosse em outra data?</h2><p className="mt" style={{ marginTop: 0 }}>Testamos {s.n} períodos deste mesmo tamanho, começando em datas diferentes. As regras foram montadas com estes mesmos anos, por isso o prejuízo aparece menos aqui do que pode aparecer ao vivo.</p>
      <div className="cv-kpis"><div className="cv-kpi"><span className="src">No pior</span><b className={`num ${tone(s.worst)}`}>{pc(s.worst)}</b></div><div className="cv-kpi"><span className="src">No mais comum</span><b className={`num ${tone(s.median)}`}>{pc(s.median)}</b></div><div className="cv-kpi"><span className="src">No melhor</span><b className={`num ${tone(s.best)}`}>{pc(s.best)}</b></div><div className="cv-kpi"><span className="src">Terminaram no prejuízo</span><b className="num">{Math.round(s.lossShare)} de 100</b></div></div></section>}
    <section className="card"><h2 className="cv-h">Mês a mês</h2><div className="tw"><table data-testid="bt-table"><thead><tr><th>Mês</th><th>Resultado</th><th>Trades</th><th>Saldo</th></tr></thead><tbody>{[...r.months].reverse().map((x) => <tr key={x.key}><td>{mon(x.key)}</td><td className={`num ${tone(x.pct)}`}>{pc(x.pct)}</td><td className="num">{x.trades}</td><td className="num"><b>{usd(x.end)}</b></td></tr>)}</tbody></table></div></section>
  </div>);
}
