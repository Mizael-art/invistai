import type { Metadata } from "next";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { LineChart } from "@/components/ui/LineChart";
import { AutoRefresh } from "@/features/claude/AutoRefresh";
import { ScalpAuto } from "@/features/scalp/ScalpAuto";
import { scalpStats, type RobotRow, type ScalpRow } from "@/lib/scalp";
import { clock } from "@/lib/format";

export const metadata: Metadata = { title: "Scalp — TRADEON" };
export const dynamic = "force-dynamic";
const NAME = { nasdaq: "Nasdaq", ouro: "Ouro" } as const, WHY: Record<string, string> = { stop: "Stop", "zero a zero": "Zero a zero", fechamento: "Fim do dia", tempo: "Tempo" };
const usd = (n: number) => `${n < 0 ? "−" : ""}US$ ${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, pc = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`, px = (n: number) => n.toLocaleString("pt-BR", { maximumSignificantDigits: 6 }), tone = (n: number) => (n < 0 ? "dn" : n > 0 ? "up" : "");

/** Robô de scalp do Nasdaq: resultado ao vivo (simulado), histórico completo e cópia na conta demo. */
export default async function Scalp() {
  const sb = await getSupabase(), me = await getSessionUser(); const [a, b] = sb ? await Promise.all([sb.from("scalp_robots").select("robot,since,low,fee").eq("robot", "nasdaq"), sb.from("scalp_signals").select("id,robot,symbol,side,entry,stop,status,opened_at,closed_at,exit_price,reason,pnl_low,pnl_fee").eq("robot", "nasdaq").order("opened_at", { ascending: false }).limit(1000)]) : [null, null];
  const robots = (a?.data ?? []) as RobotRow[], rows = (b?.data ?? []) as ScalpRow[], bad = !a || !!a.error || !b || !!b.error, s = scalpStats(robots, rows), open = rows.filter((r) => r.status === "active"), hist = rows.filter((r) => r.status === "closed").slice(0, 40);
  let demo = null, log: { id: string; symbol: string; side: string; status: string; reason: string | null; when: string }[] = [];
  if (sb && me) { const [c, t] = await Promise.all([sb.from("broker_connections").select("id,scalp_auto,scalp_risk,trading_enabled").eq("exchange", "demo").limit(1), sb.from("vip_auto_trades").select("id,symbol,side,status,reason,created_at").not("signal_id", "is", null).order("created_at", { ascending: false }).limit(10)]); const d = c.data?.[0]; if (d) demo = { id: d.id as string, on: !!d.scalp_auto && !!d.trading_enabled, risk: Number(d.scalp_risk) }; log = (t.data ?? []).map((x) => ({ id: x.id, symbol: x.symbol, side: x.side, status: x.status, reason: x.reason, when: clock(x.created_at, "pt") })); }
  return (<div className="cld" data-testid="scalp"><AutoRefresh />
    <div className="page-h"><h1>Scalp</h1></div>
    <p className="mt" style={{ margin: 0 }}>Um robô que opera o Nasdaq (QQQUSDT) sozinho na manhã de Nova York, de segunda a sexta. Só entra quando várias condições favoráveis aparecem juntas, cerca de 4 vezes por mês. Está em teste, com preços reais e dinheiro simulado. <Link href="/testar?m=scalp">Teste em um período do passado</Link>.</p>
    {bad ? <p className="note" role="alert">Não foi possível carregar o robô agora. Tente de novo em um minuto.</p> : <>
      <div className="cv-kpis">
        <div className="card cv-kpi"><span className="src">Saldo com a taxa da Bybit</span><b className="num" data-testid="sc-fee">{usd(s.fee)}</b><small className={`src ${tone(s.feePct)}`}>{pc(s.feePct)} sobre {usd(s.base)}</small></div>
        <div className="card cv-kpi"><span className="src">Saldo com custo baixo (0,025%)</span><b className="num">{usd(s.low)}</b><small className={`src ${tone(s.lowPct)}`}>{pc(s.lowPct)}</small></div>
        <div className="card cv-kpi"><span className="src">Trades fechados</span><b className="num">{s.trades}</b><small className="src">{s.rate === null ? "O histórico começa agora" : `${s.won} com lucro (${Math.round(s.rate)}%)`}</small></div>
        <div className="card cv-kpi"><span className="src">Abertos agora</span><b className="num">{open.length}</b><small className="src">Entradas das 9h30 às 11h30 de Nova York</small></div></div>
      {me ? <ScalpAuto demo={demo} log={log} /> : <section className="card"><p className="mt" style={{ margin: 0 }}>Entre na sua conta para copiar o robô na conta demo.</p><Link className="btn" href="/login?next=%2Fscalp" style={{ marginTop: 12 }}>Entrar</Link></section>}
      {s.curve.length > 2 && <section className="card"><h2 className="cv-h">Saldo ao longo do tempo, com custo baixo</h2><LineChart values={s.curve} height={180} label={`Saldo de ${usd(s.curve[0])} a ${usd(s.curve[s.curve.length - 1])}`} labels={{ max: usd(Math.max(...s.curve)), min: usd(Math.min(...s.curve)), start: "início", end: "agora" }} /></section>}
      <section className="card"><h2 className="cv-h">Abertos agora</h2>{!open.length ? <p className="mt">Nenhum trade aberto.</p> : open.map((r) => <div key={r.id} className="lrow"><div style={{ flex: 1 }}><b>{NAME[r.robot]}</b> {r.side === "long" ? "Long" : "Short"}<div className="src">{clock(r.opened_at, "pt")}</div></div><div className="num">entrada {px(Number(r.entry))}{r.stop ? <div className="src">stop {px(Number(r.stop))}</div> : null}</div></div>)}</section>
      {s.months.length > 0 && <section className="card"><h2 className="cv-h">Mês a mês</h2><div className="tw"><table><thead><tr><th>Mês</th><th>Trades</th><th>No lucro</th><th>Custo baixo</th><th>Taxa Bybit</th></tr></thead><tbody>{s.months.map(([k, m]) => <tr key={k}><td>{k.slice(5)}/{k.slice(0, 4)}</td><td className="num">{m.n}</td><td className="num">{m.won}</td><td className={`num ${tone(m.low)}`}>{usd(m.low)}</td><td className={`num ${tone(m.fee)}`}>{usd(m.fee)}</td></tr>)}</tbody></table></div></section>}
      <section className="card"><h2 className="cv-h">Histórico</h2>{!hist.length ? <p className="mt">Ainda não há trades fechados. O robô opera nos dias úteis e pode passar semanas sem entrar.</p> : <div className="tw"><table data-testid="sc-hist"><thead><tr><th>Quando</th><th>Robô</th><th>Entrada</th><th>Saída</th><th>Custo baixo</th><th>Taxa Bybit</th></tr></thead><tbody>{hist.map((r) => <tr key={r.id}><td>{clock(r.opened_at, "pt")}</td><td>{NAME[r.robot]} <span className="src">{r.side === "long" ? "Long" : "Short"}</span></td><td className="num">{px(Number(r.entry))}</td><td className="num">{r.exit_price ? px(Number(r.exit_price)) : "—"} <span className="src">{WHY[r.reason ?? ""] ?? r.reason}</span></td><td className={`num ${tone(Number(r.pnl_low))}`}>{usd(Number(r.pnl_low))}</td><td className={`num ${tone(Number(r.pnl_fee))}`}>{usd(Number(r.pnl_fee))}</td></tr>)}</tbody></table></div>}</section></>}
    <p className="src">Começou com US$ 100 simulados e arrisca 1% por trade. A maioria dos trades termina no stop ou no zero a zero, e poucos ganhos maiores pagam o resto. Nos testes do passado, a taxa dos contratos futuros consumiu quase todo o ganho; por isso a conta real está travada. Resultado simulado ou passado não garante resultado futuro.</p>
  </div>);
}
