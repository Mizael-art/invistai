"use client";
import { useMemo, useState } from "react";
import { ladder } from "@/lib/tradebots/ladder";

export type DcaForm = { side: string; baseUsd: string; safetyCount: string; stepPct: string; stepScale: string; volScale: string; tpPct: string; slPct: string; cycles: string };
const usd = (v: number) => `${v < 0 ? "−" : ""}US$ ${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const px = (v: number) => v.toLocaleString("pt-BR", { maximumSignificantDigits: 7 });
/** Pontos de partida. O segundo cresce cada reforço: recupera antes, mas perde muito mais se cair tudo. */
const START = [{ k: "avg", t: "Preço médio", s: "Todas as compras do mesmo tamanho", v: "1" }, { k: "mart", t: "Martingale", s: "Cada compra é maior que a anterior", v: "1.5" }] as const;
const F: { k: keyof DcaForm; label: string; aria: string; help: string; min: number; max: number; step: number; unit: string }[] = [
  { k: "baseUsd", label: "Primeira compra", aria: "Ordem inicial", help: "O valor da posição na primeira entrada, já com a alavancagem.", min: 5, max: 500, step: 5, unit: "US$" },
  { k: "safetyCount", label: "Reforços", aria: "Reforços", help: "Quantas compras extras o robô pode fazer se o preço for contra você.", min: 0, max: 12, step: 1, unit: "" },
  { k: "stepPct", label: "Distância do 1º reforço", aria: "Distância", help: "Quanto o preço precisa andar contra você para a próxima compra entrar.", min: 0.2, max: 10, step: 0.1, unit: "%" },
  { k: "stepScale", label: "Alargar a distância", aria: "Multiplicador da distância", help: "1x mantém a mesma distância. Acima disso, cada reforço fica mais longe que o anterior.", min: 1, max: 2, step: 0.05, unit: "x" },
  { k: "volScale", label: "Aumentar cada compra", aria: "Multiplicador do tamanho", help: "1x repete o mesmo valor. 1,5x faz cada reforço ser 50% maior que o anterior.", min: 1, max: 2.5, step: 0.1, unit: "x" },
  { k: "tpPct", label: "Lucro por ciclo", aria: "Alvo %", help: "Quando o preço anda isso a favor do seu preço médio, o robô vende tudo e recomeça.", min: 0.4, max: 10, step: 0.1, unit: "%" },
  { k: "slPct", label: "Stop", aria: "Stop %", help: "Medido da primeira entrada. Se o preço chegar lá, o robô fecha tudo com prejuízo. É obrigatório.", min: 2, max: 60, step: 0.5, unit: "%" },
];
/** Montagem do robô de preço médio: controles com explicação e a escada calculada na hora, com o pior caso em destaque. */
export function DcaBuilder({ d, onChange, lev, mark, locked }: { d: DcaForm; onChange: (v: DcaForm) => void; lev: number; mark: number | null; locked: boolean }) {
  const [help, setHelp] = useState<string | null>(null), num = (v: string) => Number(v.replace(",", "."));
  const l = useMemo(() => (mark ? ladder({ side: d.side as "long" | "short", baseUsd: num(d.baseUsd), safetyCount: Math.round(num(d.safetyCount)), stepPct: num(d.stepPct), stepScale: num(d.stepScale), volScale: num(d.volScale), tpPct: num(d.tpPct), slPct: num(d.slPct) }, mark, lev) : null), [d, lev, mark]);
  const kind = num(d.volScale) > 1 ? "mart" : "avg", top = l ? Math.max(...l.steps.map((s) => s.usd)) : 1, buy = d.side === "long" ? "Compra" : "Venda";
  return (<>
    <div className="dcb-start" role="group" aria-label="Tipo de robô">{START.map((s) => <button key={s.k} type="button" className={kind === s.k ? "on" : ""} aria-pressed={kind === s.k} onClick={() => onChange({ ...d, volScale: s.v })} data-testid={`dcb-${s.k}`}><b>{s.t}</b><small>{s.s}</small></button>)}</div>
    <div className="seg tbs-dir">{(["long", "short"] as const).map((x) => <button key={x} type="button" className={d.side === x ? "on" : ""} disabled={locked} onClick={() => onChange({ ...d, side: x })}>{x === "long" ? "Long, ganha na alta" : "Short, ganha na queda"}</button>)}</div>
    <div className="dcb-f">{F.map((f) => { const v = num(d[f.k]); return (<div key={f.k} className="dcb-i"><div className="dcb-l"><label htmlFor={`dcb-${f.k}`}>{f.label}</label><button type="button" className="dcb-q" aria-expanded={help === f.k} aria-controls={`dcb-h-${f.k}`} aria-label={`O que é ${f.label}?`} onClick={() => setHelp(help === f.k ? null : f.k)}>?</button></div>
      <div className="dcb-c"><input type="range" min={f.min} max={f.max} step={f.step} value={Number.isFinite(v) ? Math.min(f.max, Math.max(f.min, v)) : f.min} onChange={(e) => onChange({ ...d, [f.k]: e.target.value })} aria-label={`${f.label}, controle`} tabIndex={-1} /><span className="dcb-n"><input id={`dcb-${f.k}`} inputMode="decimal" value={d[f.k].replace(".", ",")} onChange={(e) => onChange({ ...d, [f.k]: e.target.value.replace(",", ".").replace(/[^\d.]/g, "") })} aria-label={f.aria} /><i>{f.unit}</i></span></div>
      {help === f.k && <p id={`dcb-h-${f.k}`} className="mt dcb-h">{f.help}</p>}</div>); })}
      <div className="dcb-i"><div className="dcb-l"><label htmlFor="dcb-cy">Quantos ciclos</label></div><select id="dcb-cy" value={d.cycles} onChange={(e) => onChange({ ...d, cycles: e.target.value })} aria-label="Ciclos">{[...new Set(["0", "1", "5", "10", "30", d.cycles])].map((x) => <option key={x} value={x}>{x === "0" ? "Até eu parar" : `Parar depois de ${x}`}</option>)}</select></div></div>
    {!l ? <p className="note">{mark ? "Confira os valores para ver a escada." : "Escolha a moeda para ver a escada com o preço de agora."}</p> : <section className="dcb-lad" aria-label="Escada do robô" data-testid="dcb-ladder"><h3>Como a escada funciona</h3>
      <ol>{l.steps.map((s) => <li key={s.n}><span className="dcb-bar" style={{ width: `${Math.max(6, (s.usd / top) * 100)}%` }} aria-hidden="true" /><div><b>{s.n === 1 ? `${buy} agora` : `Reforço ${s.n - 1}`}</b><small>{s.n === 1 ? "a mercado" : `se o preço ${d.side === "long" ? "cair" : "subir"} ${Math.abs(s.pct).toFixed(1).replace(".", ",")}%`}</small></div><div><span className="num">{px(s.price)}</span><small>{usd(s.usd)}</small></div><div><span className="num up">+{usd(s.profit)}</span><small>sai em {px(s.target)}</small></div></li>)}</ol>
      <div className="dcb-worst"><div><b>Se der tudo errado</b><small>preço chega ao stop, em {px(l.stop)}</small></div><b className="num dn" data-testid="dcb-loss">{usd(l.loss)}</b></div>
      {l.cyclesToRecover !== null && <p data-testid="dcb-rec">Um stop apaga o lucro de <b>{l.cyclesToRecover.toLocaleString("pt-BR")} {l.cyclesToRecover === 1 ? "ciclo" : "ciclos"}</b> fechados só com a primeira {buy.toLowerCase()}. {kind === "mart" ? "No martingale essa perda cresce rápido, porque as últimas compras são as maiores." : ""}</p>}
      {l.stopEarly && <p className="note warn">O stop vem antes do último reforço, então parte da escada nunca entra. Aumente o stop ou diminua os reforços.</p>}
      <p className="src">Conta com as taxas da Bybit (0,055% a mercado e 0,02% em ordem limitada), sem o funding. Reserva de {usd(l.margin)} para a escada inteira.</p></section>}
  </>);
}
