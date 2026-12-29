import type { ReactNode } from "react";
import { openPnl, posHref, type Closed, type Pos } from "@/features/claude/desk";
import { callHref } from "@/lib/tradeBox";
import { ago, price, signed, TradeCard } from "./TradeCard";

const WHY: Record<string, string> = { stop: "Stop", "stop movel": "Stop móvel", alvo: "Alvo", tempo: "Prazo", "meta do mes": "Meta do mês", "stop do mes": "Stop do mês" };
const usd = (v: number) => `US$ ${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, when = (t: number) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(t);
/** Trade da Claude ou do Bot, como o motor grava, no mesmo cartão da IA 24h: motivo, "Ver a análise", gráfico e, para o administrador, postar como call. */
export function PosCard({ p, now, m, admin = false, open = false, children }: { m: "claude" | "bot"; admin?: boolean; open?: boolean; p: Pos & Partial<Closed> & { margem?: number; alav?: number; nota?: number; melhor?: number; valor?: number }; now: number; children?: ReactNode }) {
  const cl = p.saiuEm != null && p.saida != null, stop0 = p.stop0 || p.stop || NaN, stop = p.stop || stop0, why = WHY[p.motivo ?? ""] ?? p.motivo ?? "Encerrado", L = p.lado > 0, d = p.lado, side = L ? "long" as const : "short" as const, risk = Math.abs(p.entrada - stop0), r = (v: number) => (d * (v - p.entrada)) / risk, best = p.melhor && risk > 0 ? r(p.melhor) : null, moved = Math.abs(stop - stop0) > p.entrada * 1e-7;
  const head = m === "bot" ? [p.setup || "Tendência", "no 4h", ...(p.nota ? [`· contexto ${p.nota} de 5`] : [])] : ["Análise da Claude", "confirmada duas vezes"];
  return <TradeCard open={open} testid={cl ? "pos-closed" : "pos-open"} actions={admin && !cl ? <a className="btn s" href={callHref(p.moeda, { stop, target: p.alvo, lev: p.alav, from: { m, ref: p.em } })} data-testid="pos-call">Postar como call</a> : null}
    t={{ symbol: p.moeda, side, closed: cl, time: cl ? `${why.charAt(0).toUpperCase()}${why.slice(1)} · ${ago(p.saiuEm!, now)}` : ago(p.em, now), method: m, entry: p.entrada, mark: cl ? p.saida! : p.agora, stop0, stop, target: p.alvo, money: cl ? p.pnl ?? null : openPnl(p), unit: "US$", margin: p.margem, lev: p.alav, risk: p.risco, chart: posHref(p, m) }}>
    <p className="a24-set"><b>{head[0]}</b> {head.slice(1).join(" ")}</p>
    <div className="a24-c">{children ?? <p style={{ margin: 0 }}>{cl ? `${L ? "Comprou" : "Vendeu"} em ${price(p.entrada)} e saiu em ${price(p.saida!)}.` : `${L ? "Comprou" : "Vendeu"} em ${price(p.entrada)}. ${moved ? `O stop já andou para ${price(stop)}` : `Se errar, sai em ${price(stop)}`}; se o preço andar a favor, o stop acompanha.`}</p>}</div>
    <details className="a24-d" data-testid="pos-more"><summary>Ver a análise</summary>
      <p><b>Entrada:</b> {when(p.em)}, {L ? "compra (ganha se o preço subir)" : "venda (ganha se o preço cair)"}.</p>{cl && <p><b>Saída:</b> {when(p.saiuEm!)}, {why.toLowerCase()}.</p>}
      {stop0 > 0 && <p><b>Stop inicial:</b> {price(stop0)}, a {Math.abs(((stop0 - p.entrada) / p.entrada) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% da entrada{p.risco ? `, perda de cerca de ${usd(p.risco)}` : ""}.</p>}
      <p><b>Alvo:</b> {p.alvo ? price(p.alvo) : "sem alvo fixo. O lucro corre e o stop móvel fecha o trade"}.</p>{!!p.valor && <p><b>Tamanho:</b> {usd(p.valor)}{p.margem ? `, com ${usd(p.margem)} de margem` : ""}.</p>}
      {best !== null && best > 0.05 && <p className="mt">No melhor momento o ganho foi de {signed(best, 1)} vez o risco.</p>}</details>
  </TradeCard>;
}
