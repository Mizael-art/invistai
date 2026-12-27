"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Coin } from "@/components/ui/Coin";
import { Side } from "@/components/ui/Side";
import type { Opportunity } from "./types";

export const TRADE_KEY = "iv:trade";
const nb = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 2 : v >= 1 ? 4 : 8 }), us = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Trade sugerido no chat: moeda, lado, entrada, stop e alvo em uma olhada. "Copiar" abre a ordem preenchida; nada é enviado sem a confirmação lá. */
export function TradeCard({ op }: { op: Opportunity }) {
  const router = useRouter(), [open, setOpen] = useState(false), d = op.side === "long" ? 1 : -1, alvo = op.targets[op.targets.length - 1], pc = (v: number) => { const x = ((v - op.entry) / op.entry) * 100; return `${x < 0 ? "−" : "+"}${Math.abs(x).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`; }, venceu = Date.parse(op.validUntil) < Date.now(), id = `tc-${op.id}`;
  const copy = () => { try { sessionStorage.setItem(TRADE_KEY, JSON.stringify(op)); } catch { /* sem armazenamento: abre a tela normal */ } router.push("/oportunidades?copiar=1"); };
  return (<article className="bi-i" data-testid="tc">
    <header><span className="bi-c"><Coin symbol={op.symbol} size={38} /></span><div><b>{op.symbol.replace(/USDT$/, "")}</b><span>{op.modeLabel}</span></div><Side side={op.side} lev={op.sizing.leverage} /></header>
    <dl className="tc-p"><div><dt>Entrada</dt><dd className="num">{nb(op.entry)}</dd><small>{op.entryType === "mercado" ? "agora" : "ordem limitada"}</small></div><div><dt>Stop</dt><dd className="num dn">{nb(op.stop)}</dd><small>{pc(op.stop)}</small></div><div><dt>Alvo</dt><dd className="num up">{nb(alvo)}</dd><small>{pc(alvo)}</small></div></dl>
    <p className="tc-l">Se bater no stop, perde cerca de <b className="num dn">US$ {us(op.sizing.lossAtStop)}</b>. No alvo final, ganha cerca de <b className="num up">US$ {us(Math.max(0, d * (alvo - op.entry) * op.sizing.qty - op.sizing.feesEst))}</b>.</p>
    {open && <div className="bi-d" id={id} data-testid="tc-d"><dl><div><dt>Motivo</dt><dd>{op.setup}</dd></div><div><dt>Retorno para cada 1 de risco</dt><dd className="num">{nb(op.rr)}</dd></div><div><dt>Alvos</dt><dd className="num">{op.targets.map(nb).join(" · ")}</dd></div><div><dt>Tamanho</dt><dd className="num">{nb(op.sizing.qty)} {op.symbol.replace(/USDT$/, "")}</dd></div><div><dt>Dinheiro reservado</dt><dd className="num">US$ {us(op.sizing.margin)}</dd></div><div><dt>Nota</dt><dd className="num">{op.score} de 100</dd></div></dl>
      {op.evidence.length > 0 && <div><h4>A favor</h4><ul>{op.evidence.slice(0, 4).map((x) => <li key={x}>{x}</li>)}</ul></div>}{op.risks.length > 0 && <div><h4>Riscos</h4><ul>{op.risks.slice(0, 4).map((x) => <li key={x}>{x}</li>)}</ul></div>}</div>}
    {venceu && <p className="mt">Este trade venceu. Peça outro para uma leitura nova.</p>}
    <div className="row"><button type="button" className="btn s" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} data-testid="tc-det">{open ? "Fechar detalhes" : "Detalhes"}</button><button type="button" className="btn" disabled={venceu} onClick={copy} data-testid="tc-copy">Copiar trade</button></div>
  </article>);
}
