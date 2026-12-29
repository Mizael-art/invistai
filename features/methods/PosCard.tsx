import type { ReactNode } from "react";
import { openPnl, posHref, type Closed, type Pos } from "@/features/claude/desk";
import { ago, TradeCard } from "./TradeCard";

const WHY: Record<string, string> = { stop: "Stop", "stop movel": "Stop móvel", alvo: "Alvo", tempo: "Prazo", "meta do mes": "Meta do mês", "stop do mes": "Stop do mês" };
/** Trade da Claude ou do Bot, como o motor grava, no cartão padrão. */
export function PosCard({ p, now, m, children }: { m: "claude" | "bot"; p: Pos & Partial<Closed> & { margem?: number; alav?: number }; now: number; children?: ReactNode }) {
  const cl = p.saiuEm != null && p.saida != null, stop0 = p.stop0 || p.stop || NaN, why = WHY[p.motivo ?? ""] ?? p.motivo ?? "Encerrado";
  return <TradeCard testid={cl ? "pos-closed" : "pos-open"} t={{ symbol: p.moeda, side: p.lado > 0 ? "long" : "short", closed: cl, time: cl ? `${why.charAt(0).toUpperCase()}${why.slice(1)} · ${ago(p.saiuEm!, now)}` : ago(p.em, now), badge: { text: "Conta simulada" }, entry: p.entrada, mark: cl ? p.saida! : p.agora, stop0, stop: p.stop || stop0, target: p.alvo, money: cl ? p.pnl ?? null : openPnl(p), unit: "US$", margin: p.margem, lev: p.alav, risk: p.risco, chart: posHref(p, m) }}>{children}</TradeCard>;
}
