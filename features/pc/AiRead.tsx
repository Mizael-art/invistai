"use client";
import { Markdown } from "@/features/ai/Markdown";
import { ivOf, type Iv } from "@/lib/chart/intervals";
import type { IntervalKey } from "@/lib/futures/market";
import { SETUP_LABEL, type ChartRead } from "@/lib/trading/chartRead";
/** Tempo da análise mais perto do tempo aberto no gráfico. */
export const near = (iv: Iv): IntervalKey => { const m = ivOf(iv).ms; return m < 3e5 ? "1" : m < 9e5 ? "5" : m < 36e5 ? "15" : m < 144e5 ? "60" : m < 864e5 ? "240" : "D"; };
const f = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 2 : v >= 1 ? 4 : 8 });
/** Resultado da análise: ideia com entrada, stop e referência, e os motivos. */
export function Read({ r }: { r: ChartRead }) { const i = r.idea; return <div className="px-ai-r">{i && <><p><b className={i.side === "long" ? "up" : "dn"}>{i.side === "long" ? "Compra" : "Venda"}</b> · {SETUP_LABEL[i.setup]} · ganho/risco {f(i.rr)}</p><dl><div><dt>{i.confirmed ? "Entrada" : `Só se fechar ${i.side === "long" ? "acima" : "abaixo"} de`}</dt><dd className="num">{f(i.entry)}</dd></div><div><dt>Stop (invalida)</dt><dd className="num dn">{f(i.stop)}</dd></div><div><dt>Referência</dt><dd className="num up">{f(i.target)}</dd></div></dl>{!i.confirmed && <p className="lb-n">Hipótese ainda sem confirmação. Pavio não vale: espere a vela fechar.</p>}</>}<details><summary>Por que</summary>{r.favor.length > 0 && <><b>A favor</b><ul>{r.favor.map((x) => <li key={x}>{x}</li>)}</ul></>}{r.against.length > 0 && <><b>Contra</b><ul>{r.against.map((x) => <li key={x}>{x}</li>)}</ul></>}{r.sections.map((s) => <section key={s.title}><b>{s.title}</b><Markdown text={s.text} /></section>)}</details><p className="lb-n">Leitura técnica, não recomendação. Nada é enviado à corretora.</p></div>; }
