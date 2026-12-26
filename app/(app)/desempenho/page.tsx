import type { Metadata } from "next";
import Link from "next/link";
import { aiPerf } from "@/services/aicalls";
export const metadata: Metadata = { title: "Desempenho da IA — TRADEON" };
export const dynamic = "force-dynamic";
type ModeStat = { closed: number; wins: number; losses: number; avg_r: number | null; sum_r: number | null };
type Row = { symbol: string; side: "long" | "short"; mode: string; entry: number; entry_type: string; stop: number; target: number; rr: number | null; quality: number | null; fallback: boolean; created_at: string; status: string; exit: number | null; r: number | null };
const MODE_L: Record<string, string> = { scalp: "Scalp", day: "Day trade", swing: "Swing", hold: "Hold" };
const ST_L: Record<string, string> = { open: "Aguardando entrada", filled: "Em andamento", target: "Bateu o alvo", stop: "Bateu o stop", expired: "Encerrada no prazo", not_filled: "Entrada não executada" };
const n = (v: number, d = 2) => v.toLocaleString("pt-BR", { maximumFractionDigits: d });
const px = (v: number) => Number(v).toLocaleString("pt-BR", { maximumSignificantDigits: 6 });
const sg = (v: number) => (v > 0 ? "up" : v < 0 ? "dn" : "");
const dt = (s: string) => new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Histórico público e completo das análises da IA (inclusive as que deram errado), acompanhado com os candles reais. */
export default async function Desempenho() {
  const p = await aiPerf(); const by = (p?.by_mode ?? {}) as Record<string, ModeStat>; const recent = (p?.recent ?? []) as Row[];
  const all = Object.values(by).reduce((a, m) => ({ closed: a.closed + m.closed, wins: a.wins + m.wins, losses: a.losses + m.losses, sum_r: a.sum_r + Number(m.sum_r ?? 0) }), { closed: 0, wins: 0, losses: 0, sum_r: 0 });
  return (<article className="gd perf" data-testid="perf">
    <h1>Desempenho da IA</h1>
    <p className="mt">Toda análise que a IA entrega em <Link href="/oportunidades">Oportunidades</Link> entra aqui automaticamente — as boas e as ruins. O resultado é medido com os candles reais da corretora: se o preço bateu o alvo 1 ou o stop primeiro. Nada é escolhido a dedo nem apagado.</p>
    {!p ? <div className="card empty"><p>Histórico indisponível agora. Tente de novo em instantes.</p></div> : Number(p.total ?? 0) === 0 ? (
      <div className="card empty" data-testid="perf-empty"><p><b>O histórico começou agora.</b></p><p className="mt">Os números aparecem aqui conforme as análises forem encerrando. Volte em alguns dias.</p></div>
    ) : (<>
      <div className="perf-kpi card">
        <div><span className="mt">Análises encerradas</span><b className="mono" data-testid="perf-closed">{all.closed}</b></div>
        <div><span className="mt">Acerto (alvo)</span><b className="mono">{all.closed ? `${n((all.wins / all.closed) * 100, 1)}%` : "—"}</b></div>
        <div><span className="mt">Resultado somado</span><b className={`mono ${sg(all.sum_r)}`}>{all.sum_r > 0 ? "+" : ""}{n(all.sum_r)}R</b></div>
        <div><span className="mt">Em aberto</span><b className="mono">{Number(p.open ?? 0)}</b></div>
      </div>
      <p className="mt perf-r"><b>R</b> = quanto a análise ganhou ou perdeu medido no risco dela. −1R é bater o stop; +2R é ganhar o dobro do que arriscou. Assim dá para comparar análises de tamanhos diferentes. Taxas e funding não estão incluídos.</p>
      <div className="perf-modes">{Object.entries(by).map(([m, s]) => (<div key={m} className="card"><b>{MODE_L[m] ?? m}</b><span className="mt">{s.closed} encerradas · {s.wins} alvo · {s.losses} stop</span><span className={`mono ${sg(Number(s.sum_r ?? 0))}`}>{s.closed ? `${Number(s.sum_r) > 0 ? "+" : ""}${n(Number(s.sum_r))}R (média ${n(Number(s.avg_r ?? 0))}R)` : "—"}</span></div>))}</div>
      <h2>Últimas análises</h2>
      <div className="perf-list">{recent.map((r, i) => (<div key={i} className="perf-row" data-testid="perf-row">
        <div><b className="mono">{r.symbol.replace("USDT", "")}</b> <span className={r.side === "long" ? "up" : "dn"}>{r.side === "long" ? "Compra" : "Venda"}</span> <span className="mt">· {MODE_L[r.mode] ?? r.mode} · {dt(r.created_at)}{r.fallback ? " · sem setup forte" : ""}</span></div>
        <div className="mt mono">entrada {px(r.entry)} · stop {px(r.stop)} · alvo {px(r.target)}</div>
        <div><span className={`perf-st ${r.status}`}>{ST_L[r.status] ?? r.status}</span>{r.r != null && <b className={`mono ${sg(Number(r.r))}`}> {Number(r.r) > 0 ? "+" : ""}{n(Number(r.r))}R</b>}</div>
      </div>))}</div>
    </>)}
    <p className="mt perf-r">Resultado passado não garante resultado futuro. Isto não é recomendação de investimento. Veja os <Link href="/termos">termos e o aviso de risco</Link>.</p>
  </article>);
}
