"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Coin } from "@/components/ui/Coin";
import { IDEA_PROOF, METHOD_NAME, type BotIdea, type IdeaResult } from "@/lib/tradebots/idea";

const nf = (v: number, d = 1) => Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: d }), pc = (v: number) => `${nf(v)}%`;
export const COPY_KEY = "iv:robo";
const rows = (i: BotIdea): [string, string][] => { const d = i.dca, g = i.grid, c = i.combo, buy = i.side === "long" ? "compras" : "vendas";
  return d ? [["Reforços", `${d.safetyCount} ${buy} extras`], ["Distância", `${pc(d.stepPct)}${d.stepScale > 1 ? ", aumentando" : ""}`], ["Tamanho", d.volScale > 1 ? `cresce ${d.volScale.toLocaleString("pt-BR")}x` : "sempre igual"], ["Lucro por ciclo", pc(d.tpPct)], ["Stop", `${pc(d.slPct)} da entrada`]]
    : g ? [["Faixa", `${pc(g.half)} para cada lado`], ["Linhas", String(g.grids)], ["Stop", `${pc(g.sl)} do preço de agora`]] : c ? [["Divisão", c.legs.map((l) => `${l.symbol.replace("USDT", "")} ${l.weight}%`).join(", ")], ["Alvo", `${pc(c.tpPct)} do capital`], ["Stop", `${pc(c.slPct)} do capital`]] : []; };
/** Robô sugerido pela IA: moeda, lado e método em destaque. "Copiar" leva à criação com tudo preenchido; falta só o capital. */
export function IdeaCard({ r, onCopy }: { r: IdeaResult; onCopy?: (i: BotIdea) => void }) {
  const router = useRouter(), [open, setOpen] = useState<string | null>(null), velho = Date.now() - Date.parse(r.asOf) > 3600e3;
  const copy = (i: BotIdea) => { if (onCopy) return onCopy(i); try { sessionStorage.setItem(COPY_KEY, JSON.stringify(i)); } catch { /* sem armazenamento: abre a tela normal */ } router.push("/robos?copiar=1"); };
  return (<div className="bi" data-testid="bi">{r.ideas.map((i, n) => { const key = `${i.symbols.join()}${i.method}`, on = open === key; return (<article key={key} className={n ? "bi-i" : "bi-i first"} data-testid={`bi-${n}`}>
    <header><span className="bi-c">{i.symbols.map((s) => <Coin key={s} symbol={s} size={38} />)}</span><div><b>{i.symbols.map((s) => s.replace("USDT", "")).join(" + ")}</b><span>{METHOD_NAME[i.method]}</span></div><em className={`bi-s ${i.side}`}>{i.side === "long" ? "Long" : i.side === "short" ? "Short" : "Neutro"} {i.leverage}x</em></header>
    <dl className="bi-k"><div><dt>Capital mínimo</dt><dd className="num" data-testid={`bi-min-${n}`}>US$ {nf(i.min, 0)}</dd></div><div><dt>Se bater no stop</dt><dd className="num dn">−{pc(i.lossPct)} do capital</dd></div></dl>
    {!i.passed && <p className="note warn">Esta configuração não deu lucro nas duas partes do teste.</p>}
    {on && <div className="bi-d" id={`bi-d-${n}`} data-testid={`bi-d-${n}`}><p>{i.why}</p><dl>{rows(i).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}<div><dt>Alavancagem</dt><dd>{i.leverage}x</dd></div></dl>
      <p>Nos últimos {i.test.days} dias teria fechado {i.test.cycles} {i.test.cycles === 1 ? "ciclo" : "ciclos"} e batido {i.test.stops} {i.test.stops === 1 ? "vez" : "vezes"} no stop: <b className={`num ${i.test.pct >= 0 ? "up" : "dn"}`}>{i.test.pct >= 0 ? "+" : "−"}{pc(i.test.pct)}</b> do capital, com taxas.</p></div>}
    <div className="row"><button type="button" className="btn s" aria-expanded={on} aria-controls={`bi-d-${n}`} onClick={() => setOpen(on ? null : key)} data-testid={`bi-det-${n}`}>{on ? "Fechar detalhes" : "Detalhes"}</button><button type="button" className="btn" onClick={() => copy(i)} data-testid={`bi-copy-${n}`}>Copiar robô</button></div>
  </article>); })}
    {velho && <p className="note">Esta sugestão tem mais de 1 hora e o mercado pode ter mudado. Peça outra se quiser uma leitura nova.</p>}<p className="src" data-testid="bi-proof">{IDEA_PROOF}</p></div>);
}
