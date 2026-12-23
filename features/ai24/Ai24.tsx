"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Coin } from "@/components/ui/Coin";
import { Markdown } from "@/features/ai/Markdown";
import { ACCOUNT, type Odds, type Overview, type Plan } from "@/lib/ai24/engine";
import { SETUP_LABEL, TF_LABEL, type Section, type Setup, type Side } from "@/lib/trading/chartRead";

type Tf = "60" | "240";
interface Trade { id: string; symbol: string; tf: Tf; side: Side; setup: Setup; entry: number; stop: number; target: number; rr: number; approved: boolean; blocks: string[]; confidence: string; comment: string | null; comment_by: string | null; opened_at: string; max_until: string; status: "open" | "target" | "stop" | "expired"; last_price: number | null; best_r: number; worst_r: number; exit: number | null; r: number | null; closed_at: string | null; qty: number; risk_usd: number; margin_usd: number; pnl: number | null; trail: number | null;
  analysis: { exit?: "trail"; goal?: string; favor?: string[]; against?: string[]; odds?: Odds; hist?: { text: string; tone: string } | null; sections?: Section[] } }
interface Watch { symbol: string; tf: Tf; side: Side; setup: Setup; low: number; high: number; stop: number; target: number; rr: number; confidence: string; counter: boolean; at: number }
interface CoinR { symbol: string; tf: Tf; trend: string; regime: string; why: string; at: number }
interface Run { id: number; ran_at: string; scanned: number; read: number; failed: number; waiting: number; opened: number; closed: number; ms: number; error: string | null }
interface View { open: Trade[]; closed: Trade[]; runs: Run[]; market: { ov: Overview; plan?: Plan; at: number; summary: { text: string; by: string; at: number } | null } | null; watch: Watch[]; coins: CoinR[] }

const n2 = (v: number, d = 2) => (+v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }), sg = (v: number, d = 2) => `${v >= 0 ? "+" : "−"}${n2(Math.abs(v), d)}`;
const px = (v: number) => (v >= 100 ? n2(v) : v >= 1 ? n2(v, 4) : (+v).toLocaleString("pt-BR", { maximumSignificantDigits: 5 }));
const ago = (t: string | number) => { const m = Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60e3)); return m < 1 ? "agora" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
const END: Record<Trade["status"], string> = { open: "Aberta", target: "Alvo", stop: "Stop", expired: "Prazo" }, TREND: Record<string, string> = { up: "alta", down: "baixa", range: "lateral", "—": "—" };
const stats = (t: Trade[]) => { const r = t.map((x) => +x.r!), w = r.filter((x) => x > 0), g = w.reduce((a, b) => a + b, 0), l = -r.filter((x) => x <= 0).reduce((a, b) => a + b, 0); return { n: t.length, win: t.length ? (w.length / t.length) * 100 : null, pf: l > 0 ? g / l : null, avg: t.length ? (g - l) / t.length : null }; };

/** Como terminou: pelo stop móvel com lucro não é "stop" no sentido de perda. */
const endOf = (t: Trade) => (t.status === "stop" && t.r !== null && +t.r > 0 ? "Stop móvel" : END[t.status]);

function Card({ t, live, open, admin }: { t: Trade; live: number | null; open: boolean; admin: boolean }) {
  const L = t.side === "long", d = L ? 1 : -1, e = +t.entry, cl = t.status !== "open", mark = cl ? +t.exit! : live ?? (t.last_price ? +t.last_price : null), r = cl ? +t.r! : mark ? ((mark - e) * d) / Math.abs(e - +t.stop) : null, money = t.approved && r !== null ? (cl ? +t.pnl! : r * +t.risk_usd) : null, tone = r === null ? "" : r >= 0 ? "up" : "dn";
  const lo = Math.min(+t.stop, +t.target), hi = Math.max(+t.stop, +t.target), at = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))}%`, a = t.analysis, o = a.odds, mv = a.exit === "trail";
  return <article className={`bp ${cl ? "closed" : ""}`} id={`t-${t.id}`} data-testid={cl ? "a24-closed" : "a24-open"}>
    <header className="bp-h"><span className="bp-sym"><Coin symbol={t.symbol} size={26} /><b>{t.symbol}</b><span className={`bp-side ${L ? "l" : "s"}`}>{L ? "Long" : "Short"}</span><span className={`bd ${t.approved ? "" : "warnb"}`}>{t.approved ? "Na conta" : "Só observação"}</span></span><span className="mt bp-t">{cl ? `${endOf(t)} · ${ago(t.closed_at!)}` : ago(t.opened_at)}</span></header>
    <div className="bp-pnl"><div><span className="mt">{cl ? "Resultado" : "Agora"}</span><b className={`mono ${tone}`}>{r === null ? "—" : money !== null ? `${sg(money)} USDT` : `${sg(r)}R`}</b></div>{money !== null && <div className="bp-pr"><b className={`mono ${tone}`}>{sg(r!)}R</b></div>}</div>
    <dl className="bp-kv"><div><dt>Entrada</dt><dd className="mono">{px(e)}</dd></div><div><dt>{cl ? "Saída" : "Preço"}</dt><dd className="mono">{mark ? px(mark) : "—"}</dd></div><div><dt>{mv && t.trail && +t.trail !== +t.stop ? "Stop móvel" : "Stop"}</dt><dd className={`mono ${mv && t.trail && d * (+t.trail - e) > 0 ? "up" : "dn"}`}>{px(mv && t.trail ? +t.trail : +t.stop)}</dd></div><div><dt>{mv ? "Referência" : "Alvo"}</dt><dd className="mono up">{px(+t.target)}</dd></div>
      {t.approved && <><div><dt>Risco</dt><dd className="mono">{n2(+t.risk_usd)} USDT</dd></div><div><dt>Margem ({ACCOUNT.leverage}x)</dt><dd className="mono">{n2(+t.margin_usd)} USDT</dd></div></>}</dl>
    {!cl && mark && <div className="bp-bar"><div className={`bp-track ${L ? "" : "s"}`}><i className="bp-ent" style={{ left: at(e) }} /><i className={`bp-now ${tone}`} style={{ left: at(mark) }} /></div></div>}
    <p className="a24-set"><b>{SETUP_LABEL[t.setup]}</b> no {TF_LABEL[t.tf]} · confiança {t.confidence} · R:R {n2(+t.rr)}</p>
    {!t.approved && <p className="a24-blk">Fora da conta: {t.blocks.join("; ")}.</p>}
    {t.comment ? <div className="a24-c"><Markdown text={t.comment} /><small className="mt">Escrito por {t.comment_by}</small></div> : null}
    <details className="a24-d" open={open || undefined}><summary>Ver a análise</summary>
      {o && <p><b>Simulação de {o.replays.toLocaleString("pt-BR")} cenários:</b> alvo primeiro em {n2(o.target * 100, 0)}%, stop primeiro em {n2(o.stop * 100, 0)}%, nenhum em {n2(o.neither * 100, 0)}%. {o.verdict.charAt(0).toUpperCase() + o.verdict.slice(1)}.</p>}
      {a.hist && <div><b>Teste no histórico:</b> <Markdown text={a.hist.text} /></div>}{!!a.favor?.length && <p><b>A favor:</b> {a.favor.join("; ")}.</p>}{!!a.against?.length && <p><b>Contra:</b> {a.against.join("; ")}.</p>}
      <p className="mt">Melhor momento {sg(+t.best_r)}R, pior {sg(+t.worst_r)}R. {cl ? "" : `Prazo até ${new Date(t.max_until).toLocaleDateString("pt-BR")}.`}</p></details>
    <div className="row a24-act"><a className="btn s sm" href={`/trade?s=${t.symbol}&tf=${t.tf}&v=chart`}>Ver no gráfico</a>{admin && !cl && <a className="btn s sm" href={`/admin/calls/nova?s=${t.symbol}`}>Postar como call</a>}</div>
  </article>;
}

/** Painel da IA 24h: a conta demo com meta, o mercado, o que ela está esperando e tudo que registrou. */
export function Ai24({ admin, sel }: { admin: boolean; sel: string | null }) {
  const [v, setV] = useState<View | null>(null), [err, setErr] = useState<string | null>(null), [live, setLive] = useState<Record<string, number>>({}), [tab, setTab] = useState<"open" | "wait" | "closed" | "coins" | "runs">("open"), [only, setOnly] = useState(false);
  const load = useCallback(async () => { try { const r = await fetch("/api/ai24/view", { cache: "no-store" }), j = await r.json(); if (r.ok) { setV(j); setErr(null); } else setErr(j.error); } catch { setErr("net"); }
    try { const t = await fetch("/api/futures/tickers").then((r) => r.json()); setLive(Object.fromEntries((t.tickers ?? []).map((x: { symbol: string; last: number }) => [x.symbol, x.last]))); } catch { /* fica o último preço do ciclo */ } }, []);
  useEffect(() => { load(); const i = setInterval(() => document.visibilityState === "visible" && load(), 30_000); return () => clearInterval(i); }, [load]);
  const closedSel = !!sel && !!v?.closed.some((t) => t.id === sel); useEffect(() => { if (closedSel) setTab("closed"); }, [closedSel]);
  useEffect(() => { if (sel && v) document.getElementById(`t-${sel}`)?.scrollIntoView({ block: "center" }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [sel, !!v, tab]);
  const S = useMemo(() => ({ a: stats((v?.closed ?? []).filter((t) => t.approved)), o: stats((v?.closed ?? []).filter((t) => !t.approved)) }), [v]);
  if (err && !v) return <p className="note warn" role="alert">Não foi possível carregar a IA 24h agora.</p>; if (!v) return <div className="sk" style={{ height: 220 }} aria-label="Carregando" />;
  const m = v.market, plan = m?.plan, run = v.runs[0], late = !run || Date.now() - Date.parse(run.ran_at) > 16 * 60e3, eq0 = plan?.equity ?? ACCOUNT.start, float = v.open.filter((t) => t.approved).reduce((s, t) => { const p = live[t.symbol] ?? t.last_price; return p ? s + (+t.qty) * (p - +t.entry) * (t.side === "long" ? 1 : -1) : s; }, 0), eq = eq0 + float, mp = plan?.monthPct ?? 0;
  const list = (x: Trade[]) => { const f = only ? x.filter((t) => t.approved) : x; return f.length ? <div className="bp-list">{f.map((t) => <Card key={t.id} t={t} live={live[t.symbol] ?? null} open={t.id === sel} admin={admin} />)}</div> : <div className="card empty"><b>{tab === "open" ? "Nenhuma operação aberta agora." : "Nada encerrado ainda."}</b><span>{tab === "open" ? "Ela só entra quando a vela confirma. Veja em “Esperando” o que está perto." : "Cada operação aparece aqui quando o stop móvel, o alvo ou o prazo encerrar."}</span></div>; };
  return <div className="a24">
    <p className={`note ${late ? "warn" : ""}`} role="status" data-testid="a24-status">{run ? <>{late ? "Leitura atrasada. " : ""}Última passada {ago(run.ran_at)}: {run.scanned} moedas no radar{run.failed ? `, ${run.failed} sem resposta` : ""}. Ela volta a cada 5 minutos, mesmo com o app fechado.</> : "A primeira passada ainda não rodou."}</p>
    <div className="a24-top">
      <section className="card a24-acc" data-testid="a24-account"><div className="row sp"><h2>Conta da IA</h2><span className="bd">Demo</span></div>
        <b className="a24-eq mono">{n2(eq)} <small>USDT</small></b><p className="mt">Começou com {n2(ACCOUNT.start, 0)} USDT. {float ? `${sg(float)} em aberto.` : ""}</p>
        <div className="a24-goal" role="img" aria-label={`Mês em ${sg(mp)}%, meta de 3% a 5%`}><div className="row sp"><span>Este mês <b className={mp >= 0 ? "up" : "dn"}>{sg(mp)}%</b></span><span className="mt">Meta: 3% a 5%</span></div><div className="a24-gb"><i className="z" /><i className={`f ${mp < 0 ? "neg" : ""}`} style={{ width: `${Math.min(100, (Math.abs(mp) / 6) * 100)}%` }} /></div></div>
        {plan && <p className="a24-note">{plan.note}</p>}
        <dl className="bot-kpi"><div><dt>Trades</dt><dd>{S.a.n}</dd></div><div><dt>Acerto</dt><dd>{S.a.win === null ? "—" : `${n2(S.a.win, 0)}%`}</dd></div><div><dt>Fator de lucro</dt><dd>{S.a.pf === null ? "—" : n2(S.a.pf)}</dd></div><div><dt>Média</dt><dd>{S.a.avg === null ? "—" : `${sg(S.a.avg)}R`}</dd></div></dl>
        <p className="mt a24-obs">Em observação, fora da conta: {S.o.n} {S.o.n === 1 ? "trade" : "trades"}{S.o.avg !== null ? `, média de ${sg(S.o.avg)}R` : ""}.</p></section>
      <section className="card a24-mk" data-testid="a24-market"><h2>O mercado agora</h2>
        {m?.summary ? <><Markdown text={m.summary.text} /><small className="mt">Escrito por {m.summary.by} {ago(m.summary.at)}</small></> : <p className="mt">O resumo escrito aparece depois da próxima passada.</p>}
        {m && <dl className="a24-kv"><div><dt>Moedas subindo</dt><dd>{m.ov.up} de {m.ov.total}</dd></div><div><dt>BTC 24h</dt><dd className={(m.ov.btc24 ?? 0) >= 0 ? "up" : "dn"}>{m.ov.btc24 === null ? "—" : `${sg(m.ov.btc24)}%`}</dd></div><div><dt>ETH 24h</dt><dd className={(m.ov.eth24 ?? 0) >= 0 ? "up" : "dn"}>{m.ov.eth24 === null ? "—" : `${sg(m.ov.eth24)}%`}</dd></div><div><dt>BTC no 4h</dt><dd>{m.ov.btc ?? "—"}</dd></div><div><dt>Mais fortes</dt><dd>{m.ov.hot.map((x) => x.replace("USDT", "")).join(", ")}</dd></div><div><dt>Mais fracas</dt><dd>{m.ov.cold.map((x) => x.replace("USDT", "")).join(", ")}</dd></div></dl>}</section>
    </div>
    <div className="row sp a24-bar"><div className="seg bot-tabs" role="tablist">{([["open", `Abertas (${v.open.length})`], ["wait", `Esperando (${v.watch.length})`], ["closed", `Encerradas (${v.closed.length})`], ["coins", "Moedas"], ["runs", "Passadas"]] as const).map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
      {(tab === "open" || tab === "closed") && <label className="a24-only"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> Só as da conta</label>}</div>
    {tab === "open" && list([...v.open].sort((a, b) => Number(b.approved) - Number(a.approved)))}{tab === "closed" && list(v.closed)}
    {tab === "wait" && (v.watch.length ? <ul className="a24-w" data-testid="a24-wait">{[...v.watch].sort((a, b) => Number(b.tf) - Number(a.tf) || b.rr - a.rr).map((w) => { const p = live[w.symbol], L = w.side === "long", inz = p && (L ? p >= w.high : p <= w.low), dist = p ? ((L ? w.high : w.low) - p) / p * 100 : null; return <li key={`${w.symbol}${w.tf}`} className="card"><a href={`/trade?s=${w.symbol}&tf=${w.tf}&v=chart`}><Coin symbol={w.symbol} size={26} /><span className="a24-wn"><b>{w.symbol.replace("USDT", "")}</b> <span className={`bp-side ${L ? "l" : "s"}`}>{L ? "Long" : "Short"}</span> <small className="mt">{TF_LABEL[w.tf]}</small><small>{SETUP_LABEL[w.setup]}{w.counter ? " (contra-tendência)" : ""}</small></span><span className="a24-wr"><b>{inz ? "Passou do gatilho, falta fechar" : dist === null ? "—" : `a ${n2(Math.abs(dist))}% do gatilho`}</b><small className="mt">Entra se fechar {L ? "acima de" : "abaixo de"} {px(L ? w.high : w.low)}</small></span></a></li>; })}</ul> : <div className="card empty"><b>Nenhum setup se formando agora.</b><span>Ela relê cada moeda quando fecha a vela de 1h e a de 4h.</span></div>)}
    {tab === "coins" && <div className="card tw"><table className="a24-t" data-testid="a24-coins"><thead><tr><th>Moeda</th><th>Tempo</th><th>Tendência</th><th>Leitura</th></tr></thead><tbody>{[...v.coins].sort((a, b) => a.symbol.localeCompare(b.symbol) || Number(b.tf) - Number(a.tf)).map((c) => <tr key={c.symbol + c.tf}><td><b>{c.symbol.replace("USDT", "")}</b></td><td>{TF_LABEL[c.tf]}</td><td className={c.trend === "up" ? "up" : c.trend === "down" ? "dn" : ""}>{TREND[c.trend] ?? c.trend}</td><td>{c.why}</td></tr>)}</tbody></table></div>}
    {tab === "runs" && <ul className="bot-log">{v.runs.map((r) => <li key={r.id}><time className="mt">{new Date(r.ran_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</time> {r.error ? `Falhou (${r.error}). Tenta de novo na próxima.` : <>{r.read ? `Releu ${r.read} gráficos` : "Acompanhou preços e operações"}, {r.waiting} setups esperando, {r.opened} {r.opened === 1 ? "registrada" : "registradas"}, {r.closed} {r.closed === 1 ? "encerrada" : "encerradas"}.</>}</li>)}</ul>}
  </div>;
}
