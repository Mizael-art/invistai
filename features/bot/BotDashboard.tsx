"use client";
import { useCallback, useEffect, useMemo, useState } from "react";

interface Acc { id: string; name: string; description: string; validated: boolean; start_equity: number; equity: number; peak: number; paused: boolean; pause_reason: string | null; config: { strategies?: { id: string }[] } }
interface Pos { id: string; account_id: string; strategy_id: string; symbol: string; side: "long" | "short"; status: string; entry: number; qty: number; stop: number; initial_stop: number; target: number | null; risk_usd: number; opened_at: string; closed_at: string | null; exit: number | null; pnl: number | null; r: number | null; reason: string | null; why: string | null }
interface Ev { id: number; at: string; account_id: string | null; kind: string; message: string }
interface View { accounts: Acc[]; positions: Pos[]; events: Ev[]; equity: [string, string, number][]; state: Record<string, string> }
interface Row { id: string; name: string; style: string; tf: string; params: Record<string, number>; is: { trades: number; pfR: number; expR: number } | null; oos: { trades: number; pfR: number; expR: number; winRate: number } | null; assetsPositive: string; medianDD: number; valid: boolean }
export interface Research { generatedAt: string; cut: string; from: string; to: string; symbols: string[]; costs: string; risk: string; report: Row[] }

const NAMES: Record<string, string> = { swing_donchian_4h: "Rompimento 4h", swing_turtle_1d: "Tartaruga diária", day_donchian: "Rompimento 1h", day_supertrend_mtf: "Supertrend 1h" };
const f2 = (v: number | null | undefined, d = 2) => (v == null || !Number.isFinite(+v) ? "—" : (+v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
const fp = (v: number) => (v >= 100 ? f2(v, 2) : v >= 1 ? f2(v, 4) : (+v).toPrecision(5));
const ago = (iso: string) => { const m = Math.round((Date.now() - Date.parse(iso)) / 60e3); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };

function Spark({ pts }: { pts: number[] }) {
  if (pts.length < 2) return <div className="bot-spark-empty mt">O gráfico aparece após algumas horas de operação.</div>;
  const W = 300, H = 64, lo = Math.min(...pts), hi = Math.max(...pts), r = hi - lo || 1;
  const d = pts.map((v, i) => `${i ? "L" : "M"}${(i / (pts.length - 1)) * W},${H - 4 - ((v - lo) / r) * (H - 8)}`).join(" ");
  return <svg className="bot-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden><path d={d} fill="none" stroke={pts.at(-1)! >= pts[0] ? "var(--pos)" : "var(--rd)"} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>;
}

/** Painel do bot simulado: contas, patrimônio, posições abertas (com P&L ao preço atual da Bybit), histórico, registro e a pesquisa que originou as regras. */
export function BotDashboard({ research }: { research: Research }) {
  const [v, setV] = useState<View | null>(null); const [err, setErr] = useState<string | null>(null); const [px, setPx] = useState<Record<string, number>>({}); const [tab, setTab] = useState<"open" | "closed" | "log" | "research">("open");
  const load = useCallback(async () => {
    try { const r = await fetch("/api/bot/view", { cache: "no-store" }); const j = await r.json(); if (!r.ok) { setErr(j.error ?? "unavailable"); return; } setV(j); setErr(null); } catch { setErr("unavailable"); }
    try { const t = await fetch("/api/futures/tickers").then((r) => r.json()); setPx(Object.fromEntries((t.tickers ?? []).map((x: { symbol: string; last: number }) => [x.symbol, x.last]))); } catch { /* sem preço ao vivo */ }
  }, []);
  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, [load]);
  const closed = useMemo(() => (v?.positions ?? []).filter((p) => p.status === "closed"), [v]); const open = useMemo(() => (v?.positions ?? []).filter((p) => p.status === "open"), [v]);
  const unreal = (p: Pos) => (px[p.symbol] ? +p.qty * (px[p.symbol] - +p.entry) * (p.side === "long" ? 1 : -1) : null);
  if (err) return <p className="note warn" role="alert">{err === "forbidden" ? "Somente o administrador vê o bot." : "Não foi possível carregar o bot agora."}</p>;
  if (!v) return <div className="sk" style={{ height: 160 }} aria-label="Carregando" />;
  const last = v.state["meta:last_tick"];
  return (<div className="bot">
    <p className="note bot-sim" role="note"><b>SIMULAÇÃO.</b> Resultados com taxas, slippage e funding estimados; nenhuma ordem é enviada. {last ? <>Último ciclo: {ago(last)}.</> : <>O bot ainda não rodou.</>}</p>
    <div className="bot-accs">{v.accounts.map((a) => {
      const mine = closed.filter((p) => p.account_id === a.id); const wins = mine.filter((p) => +(p.pnl ?? 0) > 0); const gw = wins.reduce((s, p) => s + +(p.pnl ?? 0), 0), gl = -mine.filter((p) => +(p.pnl ?? 0) <= 0).reduce((s, p) => s + +(p.pnl ?? 0), 0);
      const op = open.filter((p) => p.account_id === a.id); const u = op.reduce((s, p) => s + (unreal(p) ?? 0), 0); const eq = +a.equity + u; const ret = (eq / +a.start_equity - 1) * 100;
      const pts = v.equity.filter((e) => e[0] === a.id).map((e) => +e[2]);
      return (<section key={a.id} className="card bot-acc" data-testid={`bot-acc-${a.id}`}>
        <div className="bot-acc-h"><div><b>{a.name}</b> <span className={`bd ${a.validated ? "" : "warnb"}`}>{a.validated ? "validado no backtest" : "não validado"}</span>{a.paused && <span className="bd warnb">pausado</span>}</div>
          <span className={`bot-ret ${ret >= 0 ? "up" : "dn"}`}>{ret >= 0 ? "+" : ""}{f2(ret)}%</span></div>
        <div className="bot-eq"><span className="mono">{f2(eq)} USDT</span><span className="mt">início {f2(+a.start_equity, 0)} · realizado {f2(+a.equity - +a.start_equity)} · aberto {f2(u)}</span></div>
        <Spark pts={pts} />
        <dl className="bot-kpi"><div><dt>Trades</dt><dd>{mine.length}</dd></div><div><dt>Acerto</dt><dd>{mine.length ? `${f2((wins.length / mine.length) * 100, 0)}%` : "—"}</dd></div><div><dt>Fator de lucro</dt><dd>{gl > 0 ? f2(gw / gl) : mine.length ? "∞" : "—"}</dd></div><div><dt>Abertas</dt><dd>{op.length}</dd></div></dl>
        <p className="mt bot-desc">{a.description}</p>{a.pause_reason && <p className="note warn">{a.pause_reason}</p>}
      </section>);
    })}</div>
    <div className="seg bot-tabs" role="tablist">{([["open", `Abertas (${open.length})`], ["closed", `Fechadas (${closed.length})`], ["log", "Registro"], ["research", "Pesquisa e backtest"]] as const).map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === "open" && (open.length ? <div className="bot-tbl"><div className="bot-tr bot-th"><span>Ativo</span><span>Conta · estratégia</span><span>Entrada</span><span>Stop</span><span>Alvo</span><span>P&L agora</span><span>Aberta</span></div>
      {open.map((p) => { const u = unreal(p); return <div key={p.id} className="bot-tr"><span><b>{p.symbol.replace("USDT", "")}</b> <span className={`bd ${p.side === "long" ? "up" : "dn"}`}>{p.side === "long" ? "Long" : "Short"}</span></span><span className="mt">{p.account_id === "principal" ? "Validado" : "Lab"} · {NAMES[p.strategy_id] ?? p.strategy_id}</span>
        <span className="mono">{fp(+p.entry)}</span><span className="mono">{fp(+p.stop)}</span><span className="mono">{p.target ? fp(+p.target) : "móvel"}</span><span className={`mono ${(u ?? 0) >= 0 ? "up" : "dn"}`}>{u === null ? "—" : `${f2(u)} (${f2(u / +p.risk_usd)}R)`}</span><span className="mt">{ago(p.opened_at)}</span></div>; })}</div>
      : <div className="card empty"><b>Nenhuma posição aberta.</b><span>As estratégias de swing esperam rompimentos no fechamento das velas de 4h e diárias; podem passar dias sem sinal.</span></div>)}
    {tab === "closed" && (closed.length ? <div className="bot-tbl"><div className="bot-tr bot-th"><span>Ativo</span><span>Conta · estratégia</span><span>Entrada</span><span>Saída</span><span>Motivo</span><span>Resultado</span><span>Fechada</span></div>
      {closed.map((p) => <div key={p.id} className="bot-tr"><span><b>{p.symbol.replace("USDT", "")}</b> <span className={`bd ${p.side === "long" ? "up" : "dn"}`}>{p.side === "long" ? "Long" : "Short"}</span></span><span className="mt">{p.account_id === "principal" ? "Validado" : "Lab"} · {NAMES[p.strategy_id] ?? p.strategy_id}</span>
        <span className="mono">{fp(+p.entry)}</span><span className="mono">{p.exit ? fp(+p.exit) : "—"}</span><span>{p.reason}</span><span className={`mono ${+(p.pnl ?? 0) >= 0 ? "up" : "dn"}`}>{f2(+(p.pnl ?? 0))} ({f2(+(p.r ?? 0))}R)</span><span className="mt">{p.closed_at ? ago(p.closed_at) : ""}</span></div>)}</div>
      : <div className="card empty"><b>Nenhum trade fechado ainda.</b></div>)}
    {tab === "log" && <ul className="bot-log">{v.events.map((e) => <li key={e.id} data-kind={e.kind}><time className="mt">{new Date(e.at).toLocaleString("pt-BR")}</time> {e.message}</li>)}</ul>}
    {tab === "research" && <section className="bot-res">
      <p className="mt">Dados: velas de 1h da Bybit (perpétuos USDT) de {new Date(research.from).toLocaleDateString("pt-BR")} a {new Date(research.to).toLocaleDateString("pt-BR")} em {research.symbols.length} criptos ({research.symbols.map((s) => s.replace("USDT", "")).join(", ")}).
        Parâmetros escolhidos até {new Date(research.cut).toLocaleDateString("pt-BR")} (dentro da amostra) e testados depois disso (fora da amostra). Custos: {research.costs}. Risco: {research.risk}.</p>
      <p className="mt">Critério de aprovação (definido antes do teste): fator de lucro ≥ 1,2 e expectativa ≥ 0,08R fora da amostra, ≥ 40 trades, lucro na maioria dos ativos e drawdown mediano &lt; 20%.</p>
      <div className="bot-tbl"><div className="bot-tr bot-th bot-r"><span>Estratégia</span><span>Estilo · TF</span><span>Trades (fora)</span><span>Fator de lucro</span><span>Expectativa</span><span>Ativos no lucro</span><span>Resultado</span></div>
        {research.report.map((r) => <div key={r.id} className="bot-tr bot-r"><span>{r.name}</span><span className="mt">{r.style === "day" ? "Day" : "Swing"} · {r.tf === "60" ? "1h" : r.tf === "240" ? "4h" : "1D"}</span><span className="mono">{r.oos?.trades ?? "—"}</span>
          <span className={`mono ${(r.oos?.pfR ?? 0) >= 1 ? "up" : "dn"}`}>{f2(r.oos?.pfR)}</span><span className="mono">{f2(r.oos?.expR, 3)}R</span><span className="mono">{r.assetsPositive}</span><span className={`bd ${r.valid ? "" : "warnb"}`}>{r.valid ? "aprovada" : "reprovada"}</span></div>)}</div>
      <p className="mt">Nenhuma estratégia de day trade em 1h passou: depois de taxas e slippage, todas perderam fora da amostra. Por isso a conta principal só opera swing; o day trade roda separado, como laboratório.</p>
    </section>}
  </div>);
}
