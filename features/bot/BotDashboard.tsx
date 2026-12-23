"use client";
import { Coin } from "@/components/ui/Coin";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RULE, eta, summary, type FStat } from "@/lib/bot/validate";
import swing from "@/lib/bot/research-swing.json";

interface Acc { id: string; name: string; description: string; validated: boolean; start_equity: number; equity: number; peak: number; paused: boolean; pause_reason: string | null; config: { strategies?: { id: string }[] } }
interface Pos { trail_atr?: number | null; max_until?: string | null; fees?: number | null; funding?: number | null; id: string; account_id: string; strategy_id: string; symbol: string; side: "long" | "short"; status: string; entry: number; qty: number; stop: number; initial_stop: number; target: number | null; risk_usd: number; opened_at: string; closed_at: string | null; exit: number | null; pnl: number | null; r: number | null; reason: string | null; why: string | null }
interface Ev { id: number; at: string; account_id: string | null; kind: string; message: string }
interface View { accounts: Acc[]; positions: Pos[]; events: Ev[]; equity: [string, string, number][]; state: Record<string, unknown> }
interface Row { id: string; name: string; style: string; tf: string; params: Record<string, number>; is: { trades: number; pfR: number; expR: number } | null; oos: { trades: number; pfR: number; expR: number; winRate: number } | null; assetsPositive: string; medianDD: number; valid: boolean }
export interface Research { generatedAt: string; cut: string; from: string; to: string; symbols: string[]; costs: string; risk: string; report: Row[] }

const NAMES: Record<string, string> = { swing_donchian_4h: "Rompimento 4h", swing_turtle_1d: "Tartaruga diária", day_donchian: "Rompimento 1h", day_supertrend_mtf: "Supertrend 1h", swing_ema_4h: "Cruzamento EMA 4h", swing_supertrend_4h: "Supertrend 4h", swing_pullback_4h: "Pullback 4h" };
const ST_L: Record<string, string> = { principal: "Validada · conta principal", promoted: "Promovida · conta principal", lab: "Em validação", demoted: "Rebaixada · laboratório" };
type SRow = { id: string; tf: string; oos: { trades: number; pfR: number; expR: number }; assetsPositive: string; valid: boolean };
const f2 = (v: number | null | undefined, d = 2) => (v == null || !Number.isFinite(+v) ? "—" : (+v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
const fp = (v: number) => (v >= 100 ? f2(v, 2) : v >= 1 ? f2(v, 4) : (+v).toPrecision(5));
const ago = (iso: string) => { const m = Math.round((Date.now() - Date.parse(iso)) / 60e3); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };

function Spark({ pts }: { pts: number[] }) {
  if (pts.length < 2) return <div className="bot-spark-empty mt">O gráfico aparece após algumas horas de operação.</div>;
  const W = 300, H = 64, lo = Math.min(...pts), hi = Math.max(...pts), r = hi - lo || 1;
  const d = pts.map((v, i) => `${i ? "L" : "M"}${(i / (pts.length - 1)) * W},${H - 4 - ((v - lo) / r) * (H - 8)}`).join(" ");
  return <svg className="bot-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden><path d={d} fill="none" stroke={pts.at(-1)! >= pts[0] ? "var(--pos)" : "var(--rd)"} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>;
}

/** Posição do bot como numa conta real: P&L ao vivo (USDT, % e R), tamanho, valor, entrada, marcação, stop, alvo e onde o preço está entre eles. */
function PosCard({ p, px, closed }: { p: Pos; px: number | null; closed?: boolean }) {
  const L = p.side === "long", dir = L ? 1 : -1, e = +p.entry, q = +p.qty, st = +p.stop, tg = p.target != null ? +p.target : null;
  const mark = closed ? (p.exit != null ? +p.exit : null) : px; const pnl = closed ? +(p.pnl ?? 0) : mark != null ? q * (mark - e) * dir : null;
  const value = q * e; const r = pnl != null ? pnl / +p.risk_usd : null; const pct = pnl != null ? (pnl / value) * 100 : null;
  const risk0 = Math.abs(e - +p.initial_stop); const goal = tg ?? (L ? e + 2 * risk0 : e - 2 * risk0);
  const lo = Math.min(st, goal), hi = Math.max(st, goal); const at = mark != null && hi > lo ? Math.max(0, Math.min(100, ((mark - lo) / (hi - lo)) * 100)) : null; const entAt = hi > lo ? ((e - lo) / (hi - lo)) * 100 : 50;
  const lockedProfit = (L && st > e) || (!L && st < e);
  const tone = pnl == null ? "" : pnl >= 0 ? "up" : "dn";
  const dist = (x: number) => (mark ? `${(((x - mark) / mark) * 100 * (L ? 1 : -1)).toFixed(2)}%` : "");
  return (
    <article className={`bp ${closed ? "closed" : ""}`} data-testid={closed ? "bot-closed" : "bot-pos"}>
      <header className="bp-h"><span className="bp-sym"><Coin symbol={p.symbol} size={26} /><b>{p.symbol}</b><span className={`bp-side ${L ? "l" : "s"}`}>{L ? "Long" : "Short"}</span><span className="bd">{p.account_id === "principal" ? "Validado" : "Lab"} · {NAMES[p.strategy_id] ?? p.strategy_id}</span></span>
        <span className="mt bp-t">{closed ? `fechada ${p.closed_at ? ago(p.closed_at) : ""}` : `aberta ${ago(p.opened_at)}`}</span></header>
      <div className="bp-pnl"><div><span className="mt">{closed ? "Resultado" : "P&L não realizado"}</span><b className={`mono ${tone}`}>{pnl == null ? "—" : `${pnl >= 0 ? "+" : ""}${f2(pnl)} USDT`}</b></div>
        <div className="bp-pr"><b className={`mono ${tone}`}>{pct == null ? "" : `${pct >= 0 ? "+" : ""}${f2(pct)}%`}</b><span className="mono mt">{r == null ? "" : `${r >= 0 ? "+" : ""}${f2(r)}R`}</span></div></div>
      <dl className="bp-kv">
        <div><dt>Tamanho</dt><dd className="mono">{q.toLocaleString("pt-BR", { maximumFractionDigits: 6 })} {p.symbol.replace("USDT", "")}</dd></div>
        <div><dt>Valor</dt><dd className="mono">{f2(value)} USDT</dd></div>
        <div><dt>Margem (5x)</dt><dd className="mono" data-testid="bot-margin">{f2(value / 5)} USDT</dd></div>
        <div><dt>Entrada</dt><dd className="mono">{fp(e)}</dd></div>
        <div><dt>{closed ? "Saída" : "Marcação"}</dt><dd className="mono">{mark != null ? fp(mark) : "—"}</dd></div>
        <div><dt>Stop{p.trail_atr ? " (móvel)" : ""}</dt><dd className="mono dn">{fp(st)} {!closed && <small>{dist(st)}</small>}</dd></div>
        <div><dt>Alvo</dt><dd className="mono up">{tg != null ? <>{fp(tg)} {!closed && <small>{dist(tg)}</small>}</> : "sem alvo fixo"}</dd></div>
        <div><dt>Risco</dt><dd className="mono">{f2(+p.risk_usd)} USDT</dd></div>
        <div><dt>{closed ? "Motivo" : "Prazo máx."}</dt><dd>{closed ? p.reason ?? "—" : p.max_until ? new Date(p.max_until).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"}</dd></div>
      </dl>
      {!closed && <div className="bp-bar" aria-label="Posição do preço entre stop e alvo">
        <div className={`bp-track ${L ? "" : "s"}`}><i className="bp-ent" style={{ left: `${entAt}%` }} />{at != null && <i className={`bp-now ${tone}`} style={{ left: `${at}%` }} />}</div>
        <div className="bp-lbl mono">{L ? <><span className="dn">Stop</span><span className="mt">entrada</span><span className="up">{tg != null ? "Alvo" : "2R"}</span></> : <><span className="up">{tg != null ? "Alvo" : "2R"}</span><span className="mt">entrada</span><span className="dn">Stop</span></>}</div>
        {lockedProfit && <p className="bp-lock">Stop já acima da entrada: lucro protegido.</p>}
      </div>}
      {p.why && <p className="mt bp-why">{p.why}</p>}
    </article>);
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
  const last = v.state["meta:last_tick"] as string | undefined; const val = (v.state["meta:validation"] ?? {}) as Record<string, FStat>;
  const strats = [...new Set(v.accounts.flatMap((a) => (a.config.strategies ?? []).map((s) => s.id)))];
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
    <Validation strats={strats} val={val} accs={v.accounts} />
    <div className="seg bot-tabs" role="tablist">{([["open", `Abertas (${open.length})`], ["closed", `Fechadas (${closed.length})`], ["log", "Registro"], ["research", "Pesquisa e backtest"]] as const).map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === "open" && (open.length ? <div className="bp-list">{open.map((p) => <PosCard key={p.id} p={p} px={px[p.symbol] ?? null} />)}</div>
      : <div className="card empty"><b>Nenhuma posição aberta.</b><span>As estratégias de swing esperam rompimentos no fechamento das velas de 4h e diárias; podem passar dias sem sinal.</span></div>)}
    {tab === "closed" && (closed.length ? <div className="bp-list">{closed.map((p) => <PosCard key={p.id} p={p} px={null} closed />)}</div>
      : <div className="card empty"><b>Nenhum trade fechado ainda.</b></div>)}
    {tab === "log" && <ul className="bot-log">{v.events.map((e) => <li key={e.id} data-kind={e.kind}><time className="mt">{new Date(e.at).toLocaleString("pt-BR")}</time> {e.message}</li>)}</ul>}
    {tab === "research" && <section className="bot-res">
      <p className="mt">Dados: velas de 1h da Bybit (perpétuos USDT) de {new Date(research.from).toLocaleDateString("pt-BR")} a {new Date(research.to).toLocaleDateString("pt-BR")} em {research.symbols.length} criptos ({research.symbols.map((s) => s.replace("USDT", "")).join(", ")}).
        Parâmetros escolhidos até {new Date(research.cut).toLocaleDateString("pt-BR")} (dentro da amostra) e testados depois disso (fora da amostra). Custos: {research.costs}. Risco: {research.risk}.</p>
      <p className="mt">Critério de aprovação (definido antes do teste): fator de lucro ≥ 1,2 e expectativa ≥ 0,08R fora da amostra, ≥ 40 trades, lucro na maioria dos ativos e drawdown mediano &lt; 20%.</p>
      <div className="bot-tbl"><div className="bot-tr bot-th bot-r"><span>Estratégia</span><span>Estilo · TF</span><span>Trades (fora)</span><span>Fator de lucro</span><span>Expectativa</span><span>Ativos no lucro</span><span>Resultado</span></div>
        {research.report.map((r) => <div key={r.id} className="bot-tr bot-r"><span>{r.name}</span><span className="mt">{r.style === "day" ? "Day" : "Swing"} · {r.tf === "60" ? "1h" : r.tf === "240" ? "4h" : "1D"}</span><span className="mono">{r.oos?.trades ?? "—"}</span>
          <span className={`mono ${(r.oos?.pfR ?? 0) >= 1 ? "up" : "dn"}`}>{f2(r.oos?.pfR)}</span><span className="mono">{f2(r.oos?.expR, 3)}R</span><span className="mono">{r.assetsPositive}</span><span className={`bd ${r.valid ? "" : "warnb"}`}>{r.valid ? "aprovada" : "reprovada"}</span></div>)}</div>
      <h3>Reteste ampliado: 30 criptos ({new Date(swing.from).toLocaleDateString("pt-BR")} a {new Date(swing.to).toLocaleDateString("pt-BR")}, velas de 4h)</h3>
      <p className="mt">Mesma regra de aprovação, agora também exigindo que o mínimo do intervalo de 90% da expectativa seja positivo. As 2 estratégias aprovadas antes foram testadas, com os parâmetros já fixados, em 18 moedas que nunca tinham visto: {swing.freshUniverse.map((f) => `${NAMES[f.id as string] ?? f.id} fator ${f2(f.pfR as number)} e ${f2(f.expR as number, 3)}R em ${f.trades} trades`).join("; ")}. Resultado: o Rompimento 4h se confirmou nas 30 moedas; a Tartaruga diária não se sustentou e voltou para o laboratório.</p>
      <div className="bot-tbl"><div className="bot-tr bot-th bot-r"><span>Estratégia</span><span>TF</span><span>Trades (fora)</span><span>Fator de lucro</span><span>Expectativa</span><span>Ativos no lucro</span><span>Resultado</span></div>
        {(swing.report as SRow[]).map((r) => <div key={r.id} className="bot-tr bot-r"><span>{NAMES[r.id] ?? r.id}</span><span className="mt">{r.tf === "240" ? "4h" : "1D"}</span><span className="mono">{r.oos.trades}</span><span className={`mono ${r.oos.pfR >= 1 ? "up" : "dn"}`}>{f2(r.oos.pfR)}</span><span className="mono">{f2(r.oos.expR, 3)}R</span><span className="mono">{r.assetsPositive}</span><span className={`bd ${r.valid ? "" : "warnb"}`}>{r.valid ? "aprovada" : "reprovada"}</span></div>)}</div>
      <p className="mt">Nenhuma estratégia de day trade em 1h passou: depois de taxas e slippage, todas perderam fora da amostra. Por isso a conta principal só opera swing; o day trade roda separado, como laboratório.</p>
    </section>}
  </div>);
}

/** Validação à frente: cada estratégia junta trades reais da simulação; com 40 trades em 20 dias e números bons ela é promovida sozinha. */
function Validation({ strats, val, accs }: { strats: string[]; val: Record<string, FStat>; accs: Acc[] }) {
  const where = (id: string) => accs.find((a) => (a.config.strategies ?? []).some((s) => s.id === id))?.id ?? "";
  const rows = strats.map((id) => { const f = val[id]; const x = f ? summary(f) : null; const st = f?.status ?? (where(id) === "principal" ? "principal" : "lab"); return { id, f, x, st, eta: f ? eta(f) : null }; })
    .sort((a, b) => (a.st === "lab" ? 1 : 0) - (b.st === "lab" ? 1 : 0) || (b.x?.n ?? 0) - (a.x?.n ?? 0));
  return (<section className="card bot-val" data-testid="bot-validation">
    <h2>Validação à frente</h2>
    <p className="mt">Backtest aprova, mas o que conta é o resultado daqui para frente. Todas as estratégias rodam em paralelo em 30 moedas. Com <b>{RULE.minTrades} trades em pelo menos {RULE.minDays} dias diferentes</b>, fator de lucro ≥ {f2(RULE.pf, 1)}, expectativa ≥ {f2(RULE.expR)}R e margem estatística positiva (intervalo de 90%), a candidata vai sozinha para a conta principal. Se uma validada ficar claramente negativa, ela sai.</p>
    <div className="bv-list">{rows.map((r) => { const n = r.x?.n ?? 0; const dn = r.x?.days ?? 0; const pct = Math.min(100, (n / RULE.minTrades) * 100, (dn / RULE.minDays) * 100);
      return (<div key={r.id} className="bv-row" data-testid="bv-row">
        <div className="bv-h"><b>{NAMES[r.id] ?? r.id}</b><span className={`bd ${r.st === "lab" || r.st === "demoted" ? "warnb" : ""}`}>{ST_L[r.st]}</span></div>
        <div className="bv-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}><i style={{ width: `${pct}%` }} /></div>
        <div className="bv-kpi mono"><span>{n}/{RULE.minTrades} trades</span><span>{r.x?.days ?? 0}/{RULE.minDays} dias</span><span>fator {r.x && n ? f2(r.x.pf) : "—"}</span><span className={r.x && r.x.expR >= 0 ? "up" : "dn"}>{r.x && n ? `${r.x.expR >= 0 ? "+" : ""}${f2(r.x.expR)}R` : "—"}</span><span className="mt">{n >= 2 && r.x && Number.isFinite(r.x.lo90) ? `IC90 ${f2(r.x.lo90)} a ${f2(r.x.hi90)}R` : ""}</span>
          <span className="mt">{n >= RULE.minTrades && dn >= RULE.minDays ? "amostra completa" : r.eta != null ? `~${r.eta} dia(s) para decidir` : "aguardando os primeiros trades"}</span></div>
      </div>); })}</div>
  </section>);
}
