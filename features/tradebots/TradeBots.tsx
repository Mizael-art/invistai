"use client";
import { Coin } from "@/components/ui/Coin";
import { secureFetch } from "@/features/security/secureFetch";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

/** Robôs de trade (estilo Bybit Trading Bots): vitrine de robôs públicos para copiar, criação e "Meus robôs".
 *  Tudo aqui envia ordens REAIS na corretora conectada — por isso há confirmação digitada, stop obrigatório e "Parar todos". */
type BType = "grid" | "dca" | "combo";
type Leg = { symbol: string; side: "long" | "short"; weight: number };
interface PubBot { id: string; type: BType; symbol: string; symbols: string[]; params: Record<string, unknown>; leverage: number; title: string | null; owner: string; status: string; copies: number; started_at: string | null; stopped_at: string | null; roi: number | null; pnl: number; min_investment: number; maxdd?: number; pnl_source?: string; curve?: { v: number }[] }
interface MyBot { bot: { id: string; type: BType; symbol: string; symbols: string[]; params: Record<string, unknown>; investment: number; leverage: number; status: string; realized: number; unrealized: number; error: string | null; stop_reason: string | null; public: boolean; title: string | null; copies: number; started_at: string | null; stopped_at: string | null; created_at: string; summary?: Record<string, unknown> | null }; events: { at: string; kind: string; message: string }[] }
interface Conn { id: string; exchange: string; label: string; env: string; status: string; trading_enabled: boolean; max_leverage: number; futures_trade: boolean }
interface Preview { items: { symbol: string; mark: number | null; rules: { qtyStep: number; minQty: number; minNotional: number; tickSize: number; maxLeverage: number } | null }[]; available: number | null; maxLeverage: number; tradingEnabled: boolean; exchange: string; env: string }

const TYPE_L: Record<BType, string> = { grid: "Grid de futuros", dca: "DCA (Martingale)", combo: "Combo de futuros" };
const n = (v: unknown, d = 2) => (typeof v === "number" && isFinite(v) ? v.toLocaleString("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: Math.min(d, 2) }) : "—");
const sgn = (v: number) => (v > 0 ? "up" : v < 0 ? "dn" : "");
const dur = (a: string | null, b?: string | null) => { if (!a) return "—"; const s = Math.max(0, ((b ? Date.parse(b) : Date.now()) - Date.parse(a)) / 1000); const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return d ? `${d}d ${h}h ${m}m` : h ? `${h}h ${m}m` : `${m}m`; };
const sideOf = (b: { type: BType; params: Record<string, unknown> }) => (b.type === "grid" ? String(b.params.direction) : b.type === "dca" ? String(b.params.side) : "combo");
const SIDE_L: Record<string, string> = { long: "Long", short: "Short", neutral: "Neutro", combo: "Multi" };
const STATUS_L: Record<string, string> = { starting: "Iniciando", running: "Em execução", stopping: "Encerrando", stopped: "Encerrado", error: "Erro" };
const jsonOrNull = async (r: Response) => { try { return await r.json(); } catch { return null; } };

export function TradeBots({ initialSymbol, plan, signedIn }: { initialSymbol: string; plan: string; signedIn: boolean }) {
  const [view, setView] = useState<"pub" | "mine">("pub");
  const [type, setType] = useState<BType>("grid");
  const [pub, setPub] = useState<PubBot[] | null>(null);
  const [mine, setMine] = useState<MyBot[] | null>(null);
  const [sheet, setSheet] = useState<{ type: BType; from?: PubBot } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const loadPub = useCallback(async () => { const r = await fetch(`/api/tradebots/public?type=${type}`, { cache: "no-store" }); const j = await jsonOrNull(r); setPub(r.ok && j ? j.bots : []); }, [type]);
  const loadMine = useCallback(async () => { if (!signedIn) { setMine([]); return; } const r = await secureFetch("/api/tradebots", { cache: "no-store" }); const j = await jsonOrNull(r); setMine(r.ok && j ? j.bots : []); }, [signedIn]);
  useEffect(() => { setPub(null); void loadPub(); }, [loadPub]);
  useEffect(() => { void loadMine(); const t = setInterval(() => { void loadMine(); }, 15000); return () => clearInterval(t); }, [loadMine]);
  const active = (mine ?? []).filter((m) => ["starting", "running", "stopping", "error"].includes(m.bot.status));

  return (<div className="tbz">
    <div className="tbz-top">
      <div className="seg tbz-view" role="tablist">
        <button role="tab" aria-selected={view === "pub"} className={view === "pub" ? "on" : ""} onClick={() => setView("pub")} data-testid="tb-tab-pub">Vitrine</button>
        <button role="tab" aria-selected={view === "mine"} className={view === "mine" ? "on" : ""} onClick={() => setView("mine")} data-testid="tb-tab-mine">Meus robôs{active.length ? ` (${active.length})` : ""}</button>
      </div>
      <button className="btn tbz-new" onClick={() => setSheet({ type })} data-testid="tb-create"><Icon name="bot" size={16} /> Criar robô</button>
    </div>
    {msg && <p className="note" role="status">{msg}</p>}

    {view === "pub" && (<>
      <div className="tbz-types" role="tablist">{(["grid", "dca", "combo"] as BType[]).map((t) => <button key={t} role="tab" aria-selected={type === t} className={type === t ? "on" : ""} onClick={() => setType(t)} data-testid={`tb-type-${t}`}>{TYPE_L[t]}</button>)}</div>
      <p className="mt tbz-hint">Robôs públicos rodando de verdade nas contas de quem criou. Só aparecem robôs com pelo menos 7 dias rodando. Resultado passado não garante resultado futuro. Ao copiar, os parâmetros vêm prontos e o robô roda na <b>sua</b> corretora, com o seu capital.</p>
      {pub === null ? <div className="sk" style={{ height: 160 }} /> : pub.length === 0 ? (
        <div className="card empty" data-testid="tb-pub-empty"><Icon name="bot" size={28} /><p><b>Nenhum robô público de {TYPE_L[type]} ainda.</b></p><p className="mt">Assinantes VIP e MAX podem publicar os próprios robôs para outros copiarem.</p><button className="btn s" onClick={() => setSheet({ type })}>Criar o primeiro</button></div>
      ) : (<div className="tbz-list">{pub.map((b) => (
        <article key={b.id} className="tbz-card" data-testid="tb-pub">
          <header><div className="coin-l">{b.symbols.slice(0, 3).map((c) => <Coin key={c} symbol={c} size={24} />)}<b className="mono">{b.symbols.length > 1 ? b.symbols.map((s) => s.replace("USDT", "")).join(" · ") : b.symbol}</b> <span className="mt">Perpétuo</span></div><span className="tbz-tag">{TYPE_L[b.type]}</span></header>
          <div className="tbz-side"><span className={sideOf(b) === "short" ? "dn" : "up"}>{SIDE_L[sideOf(b)]} {b.leverage}x</span>{b.title && <span className="mt"> · {b.title}</span>}</div>
          <div className="tbz-kpi"><div><span className="mt">ROI</span><b className={`mono ${sgn(b.roi ?? 0)}`}>{b.roi == null ? "—" : `${b.roi > 0 ? "+" : ""}${n(b.roi)}%`}</b></div><div><span className="mt">PnL (USDT)</span><b className={`mono ${sgn(b.pnl)}`}>{b.pnl > 0 ? "+" : ""}{n(b.pnl, 4)}</b></div></div>
          <Spark curve={b.curve} base={b.min_investment} />
          <div className="tbz-meta"><span><span className="mt">Pior queda</span> <span className="mono dn" data-testid="tb-maxdd">{n(Number(b.maxdd ?? 0))}%</span></span><span className="tbz-src mt" data-testid="tb-src">{b.pnl_source === "corretora" ? "P&L das execuções na corretora" : "P&L estimado"}</span></div>
          <div className="tbz-meta"><span><span className="mt">Copiado por</span> {b.copies}</span><span><span className="mt">{b.status === "running" ? "Em execução" : "Rodou"}</span> {dur(b.started_at, b.status === "running" ? null : b.stopped_at)}</span><span><span className="mt">Criador</span> {b.owner}</span></div>
          <button className="btn tbz-copy" onClick={() => setSheet({ type: b.type, from: b })} data-testid="tb-copy">Copiar</button>
        </article>))}</div>)}
    </>)}

    {view === "mine" && (<MyBots bots={mine} plan={plan} signedIn={signedIn} reload={loadMine} onMsg={setMsg} />)}

    {sheet && <CreateSheet type={sheet.type} from={sheet.from} initialSymbol={sheet.from?.symbol ?? initialSymbol} plan={plan} signedIn={signedIn} onClose={() => setSheet(null)} onDone={(t) => { setSheet(null); setMsg(t); setView("mine"); void loadMine(); void loadPub(); }} />}
  </div>);
}

/* ------------------------------------------------------------------ Meus robôs */
function MyBots({ bots, plan, signedIn, reload, onMsg }: { bots: MyBot[] | null; plan: string; signedIn: boolean; reload: () => Promise<void>; onMsg: (s: string) => void }) {
  const [ask, setAsk] = useState<string | "all" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!signedIn) return <div className="card empty"><p>Entre na sua conta para ver os seus robôs.</p><Link className="btn" href="/login?next=%2Frobos">Entrar</Link></div>;
  if (bots === null) return <div className="sk" style={{ height: 160 }} />;
  const live = bots.filter((m) => ["starting", "running", "error"].includes(m.bot.status));
  const stop = async (id: string | null) => {
    setBusy(true); const r = await fetch("/api/tradebots/stop", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, confirmed: true }) }); setBusy(false); setAsk(null);
    onMsg(r.ok ? "Pedido de parada enviado. Em até 1 minuto o robô cancela as ordens dele e fecha a posição dele na corretora." : "Não foi possível parar agora. Tente de novo."); void reload();
  };
  const publish = async (id: string, on: boolean, title?: string) => {
    const r = await fetch("/api/tradebots/publish", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, public: on, title }) }); const j = await jsonOrNull(r);
    onMsg(r.ok ? (on ? "Robô publicado na vitrine." : "Robô retirado da vitrine.") : j?.message ?? "Não foi possível agora."); void reload();
  };
  const vip = plan === "max";
  return (<div className="tbz-mine">
    {live.length > 0 && (<div className="tbz-kill">
      {ask === "all" ? (<><span>Parar <b>todos</b> os robôs? Cada um cancela as próprias ordens e fecha a própria posição a mercado.</span><div className="row"><button className="btn d" disabled={busy} onClick={() => stop(null)} data-testid="tb-stopall-yes">Sim, parar todos</button><button className="btn s" onClick={() => setAsk(null)}>Cancelar</button></div></>)
        : <button className="btn d" onClick={() => setAsk("all")} data-testid="tb-stopall"><Icon name="close" size={14} /> Parar todos os robôs</button>}
    </div>)}
    {bots.length === 0 ? <div className="card empty" data-testid="tb-mine-empty"><Icon name="bot" size={28} /><p>Você ainda não tem robôs.</p><p className="mt">Crie um ou copie um robô da vitrine.</p></div> : bots.map(({ bot: b, events }) => {
      const pnl = Number(b.realized) + Number(b.unrealized); const roi = (pnl / Number(b.investment)) * 100; const s = b.summary ?? {};
      return (<article key={b.id} className="tbz-card mine" data-testid="tb-mine">
        <header><div className="coin-l">{b.symbols.slice(0, 3).map((c) => <Coin key={c} symbol={c} size={24} />)}<b className="mono">{b.symbols.length > 1 ? b.symbols.map((x) => x.replace("USDT", "")).join(" · ") : b.symbol}</b> <span className="tbz-tag">{TYPE_L[b.type]}</span></div><span className={`tbz-st ${b.status}`} data-testid="tb-status">{STATUS_L[b.status] ?? b.status}</span></header>
        <div className="tbz-side"><span className={sideOf(b) === "short" ? "dn" : "up"}>{SIDE_L[sideOf(b)]} {b.leverage}x</span><span className="mt"> · capital {n(Number(b.investment))} USDT{b.public ? " · público" : ""}{b.copies ? ` · ${b.copies} cópia(s)` : ""}</span></div>
        <div className="tbz-kpi three"><div><span className="mt">ROI</span><b className={`mono ${sgn(roi)}`}>{roi > 0 ? "+" : ""}{n(roi)}%</b></div><div><span className="mt">Realizado</span><b className={`mono ${sgn(Number(b.realized))}`}>{n(Number(b.realized), 4)}</b></div><div><span className="mt">Em aberto</span><b className={`mono ${sgn(Number(b.unrealized))}`}>{n(Number(b.unrealized), 4)}</b></div></div>
        <p className="tbz-src mt" data-testid="tb-mine-src">{s.pnl_source === "corretora" ? "Resultado pelas execuções reais na corretora (com taxas)" : "Resultado estimado pelo preço (a corretora não informa as execuções do robô)"}{s.maxdd != null ? ` · pior queda ${n(Number(s.maxdd))}%` : ""}</p>
<div className="tbz-meta">
          {b.type === "grid" && <><span><span className="mt">Faixa</span> {n(b.params.lower as number, 6)} – {n(b.params.upper as number, 6)}</span><span><span className="mt">Grades</span> {String(b.params.grids)}</span><span><span className="mt">Ciclos completos</span> {String(s.pairs ?? 0)}</span><span><span className="mt">Stop</span> {n(b.params.stopLoss as number, 6)}</span></>}
          {b.type === "dca" && <><span><span className="mt">Ciclo</span> {String(s.cycle ?? 0)}{Number(b.params.cycles) ? `/${String(b.params.cycles)}` : ""}</span><span><span className="mt">Preço médio</span> {s.avg ? n(s.avg as number, 6) : "—"}</span><span><span className="mt">Alvo</span> +{String(b.params.tpPct)}%</span><span><span className="mt">Stop</span> {s.stop ? n(s.stop as number, 6) : `${String(b.params.slPct)}%`}</span></>}
          {b.type === "combo" && <><span><span className="mt">Pernas</span> {(b.params.legs as Leg[]).map((l) => `${l.side === "long" ? "L" : "S"} ${l.symbol.replace("USDT", "")} ${l.weight}%`).join(" · ")}</span><span><span className="mt">Perda máx.</span> {String(b.params.slPct)}%</span></>}
          <span><span className="mt">Tempo</span> {dur(b.started_at, ["stopped"].includes(b.status) ? b.stopped_at : null)}</span>
        </div>
        {b.error && <p className="note warn">{b.error}</p>}
        {b.stop_reason && b.status !== "running" && <p className="mt tbz-reason">{b.stop_reason}</p>}
        <div className="row tbz-act">
          {["starting", "running", "error"].includes(b.status) && (ask === b.id ? (<><button className="btn d" disabled={busy} onClick={() => stop(b.id)} data-testid="tb-stop-yes">Confirmar parada</button><button className="btn s" onClick={() => setAsk(null)}>Cancelar</button></>) : <button className="btn d" onClick={() => setAsk(b.id)} data-testid="tb-stop">Parar</button>)}
          {vip && b.status !== "stopped" && <button className="btn s" onClick={() => publish(b.id, !b.public)} data-testid="tb-publish">{b.public ? "Tirar da vitrine" : "Publicar"}</button>}
          <button className="btn s" onClick={() => setOpen(open === b.id ? null : b.id)} aria-expanded={open === b.id}>Registro</button>
        </div>
        {open === b.id && <ol className="tbz-log" data-testid="tb-log">{events.map((e, i) => <li key={i}><span className="mono mt">{new Date(e.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span> {e.message}</li>)}</ol>}
      </article>);
    })}
  </div>);
}

/* ------------------------------------------------------------------ Criar / copiar */
function CreateSheet({ type: t0, from, initialSymbol, plan, signedIn, onClose, onDone }: { type: BType; from?: PubBot; initialSymbol: string; plan: string; signedIn: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const [type, setType] = useState<BType>(t0);
  const [conns, setConns] = useState<Conn[] | null>(null);
  const [conn, setConn] = useState("");
  const [symbol, setSymbol] = useState(initialSymbol);
  const [pv, setPv] = useState<Preview | null>(null);
  const [lev, setLev] = useState(from?.leverage ?? 3);
  const [inv, setInv] = useState("");
  const fp = (from?.params ?? {}) as Record<string, unknown>;
  const [g, setG] = useState({ lower: String(fp.lower ?? ""), upper: String(fp.upper ?? ""), grids: String(fp.grids ?? 20), mode: String(fp.mode ?? "arith"), direction: String(fp.direction ?? "long"), stopLoss: String(fp.stopLoss ?? ""), stopLossUpper: String(fp.stopLossUpper ?? ""), takeProfit: String(fp.takeProfit ?? "") });
  const [d, setD] = useState({ side: String(fp.side ?? "long"), baseUsd: String(fp.baseUsd ?? 20), safetyCount: String(fp.safetyCount ?? 5), stepPct: String(fp.stepPct ?? 1.5), stepScale: String(fp.stepScale ?? 1.2), volScale: String(fp.volScale ?? 1.5), tpPct: String(fp.tpPct ?? 1.5), slPct: String(fp.slPct ?? 15), cycles: String(fp.cycles ?? 0) });
  const [legs, setLegs] = useState<Leg[]>((fp.legs as Leg[]) ?? [{ symbol: "BTCUSDT", side: "long", weight: 50 }, { symbol: "ETHUSDT", side: "long", weight: 50 }]);
  const [cb, setCb] = useState({ slPct: String(fp.slPct ?? 20), tpPct: String(fp.tpPct ?? ""), rebalancePct: String(fp.rebalancePct ?? 10) });
  const [pubOn, setPubOn] = useState(false); const [title, setTitle] = useState("");
  const [confirm, setConfirm] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (from) { setType(from.type); setSymbol(from.symbol); } }, [from]);
  useEffect(() => { if (!signedIn) { setConns([]); return; } void fetch("/api/broker", { cache: "no-store" }).then(async (r) => { const j = await jsonOrNull(r); const list = (r.ok && j?.connections ? j.connections : []) as Conn[]; setConns(list);
      const demoMode = /(?:^|; )iv_acct=demo/.test(document.cookie); const pref = list.filter((c) => (c.exchange === "demo") === demoMode);
      const ok = pref.find((c) => c.status === "active" && c.trading_enabled) ?? list.find((c) => c.status === "active" && c.trading_enabled) ?? list[0]; if (ok) setConn(ok.id); }); }, [signedIn]);
  const syms = type === "combo" ? legs.map((l) => l.symbol.toUpperCase()) : [symbol.toUpperCase()];
  const symKey = syms.join(",");
  useEffect(() => { if (!conn || !symKey.split(",").every((s) => /^[A-Z0-9]{2,20}USDT$/.test(s))) { setPv(null); return; } const ctl = new AbortController(); const tm = setTimeout(() => { void fetch(`/api/tradebots/preview?conn=${conn}&s=${symKey}`, { cache: "no-store", signal: ctl.signal }).then(async (r) => setPv(r.ok ? await jsonOrNull(r) : null)).catch(() => null); }, 350); return () => { clearTimeout(tm); ctl.abort(); }; }, [conn, symKey]);
  const it = pv?.items[0]; const mark = it?.mark ?? null; const rules = it?.rules ?? null;
  const maxLev = Math.max(1, Math.min(pv?.maxLeverage ?? 5, ...(pv?.items.map((x) => x.rules?.maxLeverage ?? 125) ?? [125])));
  useEffect(() => { if (lev > maxLev) setLev(maxLev); }, [maxLev, lev]);
  // sugestão de faixa a partir do preço atual (não é previsão)
  const suggest = () => { if (!mark) return; const L = g.direction === "short"; const lo = mark * 0.92, up = mark * 1.08; setG({ ...g, lower: lo.toPrecision(6), upper: up.toPrecision(6), stopLoss: (L ? up * 1.04 : lo * 0.96).toPrecision(6), stopLossUpper: g.direction === "neutral" ? (up * 1.04).toPrecision(6) : g.stopLossUpper }); };
  const gp = { lower: +g.lower, upper: +g.upper, grids: Math.round(+g.grids), mode: g.mode as "arith" | "geo", direction: g.direction as "long" | "short" | "neutral", stopLoss: +g.stopLoss, stopLossUpper: g.direction === "neutral" ? +g.stopLossUpper || null : null, takeProfit: +g.takeProfit || null };
  const dp = { side: d.side as "long" | "short", baseUsd: +d.baseUsd, safetyCount: Math.round(+d.safetyCount), stepPct: +d.stepPct, stepScale: +d.stepScale, volScale: +d.volScale, tpPct: +d.tpPct, slPct: +d.slPct, cycles: Math.round(+d.cycles) };
  const cp = { legs: legs.map((l) => ({ ...l, symbol: l.symbol.toUpperCase(), weight: +l.weight })), slPct: +cb.slPct, tpPct: +cb.tpPct || null, rebalancePct: +cb.rebalancePct };
  // contas da tela (as mesmas regras são checadas de novo no servidor)
  const calc = useMemo((): { profitGrid?: [number, number]; maxDev?: number; totalUsd?: number; margin?: number; weights?: number } | null => {
    if (type === "grid") { const ok = gp.lower > 0 && gp.upper > gp.lower && gp.grids >= 2; if (!ok) return null; const step = gp.mode === "geo" ? Math.pow(gp.upper / gp.lower, 1 / gp.grids) - 1 : (gp.upper - gp.lower) / gp.grids / gp.lower; return { profitGrid: [Math.max(0, (gp.mode === "geo" ? step : (gp.upper - gp.lower) / gp.grids / gp.upper) - 0.0011) * 100, Math.max(0, step - 0.0011) * 100] as [number, number] }; }
    if (type === "dca") { let dev = 0, tot = dp.baseUsd; for (let k = 0; k < dp.safetyCount; k++) { dev += (dp.stepPct / 100) * Math.pow(dp.stepScale, k); tot += dp.baseUsd * Math.pow(dp.volScale, k); } return { maxDev: dev * 100, totalUsd: tot, margin: tot / lev }; }
    return { weights: cp.legs.reduce((s, l) => s + (l.weight || 0), 0) };
  }, [type, gp.lower, gp.upper, gp.grids, gp.mode, dp.baseUsd, dp.safetyCount, dp.stepPct, dp.stepScale, dp.volScale, lev, cp.legs]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (type === "dca" && calc?.margin != null && isFinite(calc.margin)) setInv((Math.ceil(calc.margin * 100) / 100).toString()); }, [type, calc]);
  const invN = +inv;
  const liq = mark && lev > 1 && type !== "combo" ? (() => { const L = (type === "grid" ? g.direction : d.side) !== "short"; return mark * (L ? 1 - 1 / lev + 0.005 : 1 + 1 / lev - 0.005); })() : null;
  const sel = conns?.find((c) => c.id === conn);
  const vip = plan === "max";
  const problem = !signedIn ? "Entre na sua conta." : conns && conns.length === 0 ? "Conecte uma corretora ou crie a conta demo em Ativos para usar robôs." : sel && sel.exchange !== "demo" && plan !== "max" ? "Robôs na conta real são do plano Max. Escolha a conta demo para treinar." : sel && !sel.trading_enabled ? "Ligue o envio de ordens desta conexão em Ativos (corretora) antes." : sel && sel.status !== "active" ? "A conexão está inválida. Reconecte a chave." : !(invN >= 5) ? "Informe o capital (mín. 5 USDT)." : pv?.available != null && invN > pv.available ? "Capital acima do saldo disponível." : type === "combo" && calc?.weights != null && Math.abs(calc.weights - 100) > 0.5 ? "Os pesos precisam somar 100%." : null;
  const submit = async () => {
    setBusy(true); setErr(null);
    const body = { connection_id: conn, type, symbol: syms[0], params: type === "grid" ? gp : type === "dca" ? dp : cp, investment: invN, leverage: lev, title: title || undefined, public: vip && pubOn, copied_from: from?.id ?? null, confirm: confirm.trim().toUpperCase() };
    const r = await secureFetch("/api/tradebots", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const j = await jsonOrNull(r); setBusy(false);
    if (r.ok) onDone(`Robô ${TYPE_L[type]} criado em ${syms.join(", ")}. Ele começa no próximo minuto e envia ordens reais.`); else setErr(j?.message ?? "Não foi possível criar o robô.");
  };
  const set = <T extends Record<string, string>>(o: T, f: (v: T) => void, k: keyof T) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => f({ ...o, [k]: e.target.value });

  const ui = (<div className="modal-bg tbs-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="tbs" role="dialog" aria-modal="true" aria-labelledby="tbs-h" data-testid="tb-sheet">
      <header><h2 id="tbs-h">{from ? `Copiar ${TYPE_L[type]}` : `Criar ${TYPE_L[type]}`}</h2><button className="ic" aria-label="Fechar" onClick={onClose}><Icon name="close" size={18} /></button></header>
      <p className="note warn tbs-warn">{sel?.exchange === "demo" ? <>Este robô roda na <b>conta demo</b> (saldo fictício, preços reais). </> : null}Na conta real, o robô envia <b>ordens reais</b> na sua corretora, 24h, até você parar. Pode dar prejuízo, inclusive no stop. {from ? "Os parâmetros foram copiados; o resultado de quem criou não se repete necessariamente." : ""} Um robô por contrato: operar manualmente o mesmo contrato mistura as posições.</p>
      {!from && <div className="seg tbs-type">{(["grid", "dca", "combo"] as BType[]).map((x) => <button key={x} className={type === x ? "on" : ""} onClick={() => setType(x)}>{TYPE_L[x]}</button>)}</div>}
      <div className="tbs-grid">
        <label className="field"><span>Conexão</span>{conns === null ? <span className="sk" style={{ height: 38 }} /> : conns.length === 0 ? <Link href="/corretora" className="btn s">Conectar corretora</Link> : <select value={conn} onChange={(e) => setConn(e.target.value)} aria-label="Conexão">{conns.map((c) => <option key={c.id} value={c.id}>{c.exchange === "demo" ? "Conta demo" : `${c.label} · ${c.exchange}`}{c.env === "testnet" ? " (testnet)" : ""}{c.trading_enabled ? "" : " — envio desligado"}</option>)}</select>}</label>
        {type !== "combo" && <label className="field"><span>Contrato</span><input value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} disabled={!!from} aria-label="Contrato" /></label>}
      </div>
      {type !== "combo" && <p className="mt tbs-mark">Preço de marcação: <b className="mono" data-testid="tb-mark">{mark ? n(mark, 6) : "—"}</b>{pv && !rules ? " · contrato indisponível nesta corretora" : ""}</p>}

      {type === "grid" && (<>
        <div className="seg tbs-dir">{(["long", "short", "neutral"] as const).map((x) => <button key={x} className={g.direction === x ? "on" : ""} disabled={!!from} onClick={() => setG({ ...g, direction: x })}>{SIDE_L[x]}</button>)}</div>
        <div className="tbs-grid">
          <label className="field"><span>Preço mínimo</span><input inputMode="decimal" value={g.lower} onChange={set(g, setG, "lower")} aria-label="Preço mínimo" /></label>
          <label className="field"><span>Preço máximo</span><input inputMode="decimal" value={g.upper} onChange={set(g, setG, "upper")} aria-label="Preço máximo" /></label>
          <label className="field"><span>Grades (2–50)</span><input inputMode="numeric" value={g.grids} onChange={set(g, setG, "grids")} aria-label="Grades" /></label>
          <label className="field"><span>Tipo</span><select value={g.mode} onChange={set(g, setG, "mode")}><option value="arith">Aritmético</option><option value="geo">Geométrico</option></select></label>
          <label className="field"><span>Stop {g.direction === "short" ? "(acima da faixa)" : "(abaixo da faixa)"} *</span><input inputMode="decimal" value={g.stopLoss} onChange={set(g, setG, "stopLoss")} aria-label="Stop" /></label>
          {g.direction === "neutral" ? <label className="field"><span>Stop superior *</span><input inputMode="decimal" value={g.stopLossUpper} onChange={set(g, setG, "stopLossUpper")} aria-label="Stop superior" /></label>
            : <label className="field"><span>Alvo (opcional)</span><input inputMode="decimal" value={g.takeProfit} onChange={set(g, setG, "takeProfit")} aria-label="Alvo" /></label>}
        </div>
        {!from && <button className="btn s tbs-sug" onClick={suggest} disabled={!mark}>Preencher faixa ±8% do preço atual</button>}
        {calc?.profitGrid && <p className="mt">Lucro por grade (após taxas estimadas): <b className="mono">{n(calc.profitGrid[0])}% – {n(calc.profitGrid[1])}%</b></p>}
      </>)}

      {type === "dca" && (<>
        <div className="seg tbs-dir">{(["long", "short"] as const).map((x) => <button key={x} className={d.side === x ? "on" : ""} disabled={!!from} onClick={() => setD({ ...d, side: x })}>{SIDE_L[x]}</button>)}</div>
        <div className="tbs-grid">
          <label className="field"><span>Ordem inicial (USDT)</span><input inputMode="decimal" value={d.baseUsd} onChange={set(d, setD, "baseUsd")} aria-label="Ordem inicial" /></label>
          <label className="field"><span>Reforços (0–12)</span><input inputMode="numeric" value={d.safetyCount} onChange={set(d, setD, "safetyCount")} aria-label="Reforços" /></label>
          <label className="field"><span>Distância entre reforços (%)</span><input inputMode="decimal" value={d.stepPct} onChange={set(d, setD, "stepPct")} aria-label="Distância" /></label>
          <label className="field"><span>Multiplicador da distância</span><input inputMode="decimal" value={d.stepScale} onChange={set(d, setD, "stepScale")} aria-label="Multiplicador da distância" /></label>
          <label className="field"><span>Multiplicador do tamanho (martingale)</span><input inputMode="decimal" value={d.volScale} onChange={set(d, setD, "volScale")} aria-label="Multiplicador do tamanho" /></label>
          <label className="field"><span>Alvo sobre o preço médio (%)</span><input inputMode="decimal" value={d.tpPct} onChange={set(d, setD, "tpPct")} aria-label="Alvo %" /></label>
          <label className="field"><span>Stop do ciclo (%) *</span><input inputMode="decimal" value={d.slPct} onChange={set(d, setD, "slPct")} aria-label="Stop %" /></label>
          <label className="field"><span>Ciclos (0 = sem fim)</span><input inputMode="numeric" value={d.cycles} onChange={set(d, setD, "cycles")} aria-label="Ciclos" /></label>
        </div>
        {calc?.totalUsd != null && calc.maxDev != null && calc.margin != null && <p className="mt">Último reforço a <b className="mono">{n(calc.maxDev)}%</b> da entrada · posição máxima <b className="mono">{n(calc.totalUsd)} USDT</b> · margem do ciclo <b className="mono" data-testid="tb-dca-margin">{n(calc.margin)} USDT</b></p>}
      </>)}

      {type === "combo" && (<>
        {legs.map((l, i) => (<div className="tbs-leg" key={i}>
          <input value={l.symbol} onChange={(e) => setLegs(legs.map((x, k) => (k === i ? { ...x, symbol: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") } : x)))} aria-label={`Contrato ${i + 1}`} disabled={!!from} />
          <select value={l.side} onChange={(e) => setLegs(legs.map((x, k) => (k === i ? { ...x, side: e.target.value as "long" | "short" } : x)))} disabled={!!from} aria-label={`Lado ${i + 1}`}><option value="long">Long</option><option value="short">Short</option></select>
          <input inputMode="decimal" value={String(l.weight)} onChange={(e) => setLegs(legs.map((x, k) => (k === i ? { ...x, weight: Number(e.target.value) || 0 } : x)))} aria-label={`Peso ${i + 1}`} /><span className="mt">%</span>
          {!from && legs.length > 2 && <button className="ic" aria-label="Remover" onClick={() => setLegs(legs.filter((_, k) => k !== i))}><Icon name="close" size={14} /></button>}
        </div>))}
        {!from && legs.length < 5 && <button className="btn s tbs-sug" onClick={() => setLegs([...legs, { symbol: "SOLUSDT", side: "long", weight: 0 }])}>+ Contrato</button>}
        <div className="tbs-grid">
          <label className="field"><span>Perda máxima do capital (%) *</span><input inputMode="decimal" value={cb.slPct} onChange={set(cb, setCb, "slPct")} aria-label="Perda máxima" /></label>
          <label className="field"><span>Alvo de lucro do capital (%)</span><input inputMode="decimal" value={cb.tpPct} onChange={set(cb, setCb, "tpPct")} aria-label="Alvo combo" /></label>
          <label className="field"><span>Rebalancear se o peso desviar (%)</span><input inputMode="decimal" value={cb.rebalancePct} onChange={set(cb, setCb, "rebalancePct")} aria-label="Rebalanceamento" /></label>
        </div>
      </>)}

      <div className="tbs-grid">
        <label className="field"><span>Alavancagem (máx. {maxLev}x)</span><select value={lev} onChange={(e) => setLev(+e.target.value)} aria-label="Alavancagem">{Array.from({ length: maxLev }, (_, i) => i + 1).map((x) => <option key={x} value={x}>{x}x</option>)}</select></label>
        <label className="field"><span>Capital (USDT)</span><div className="tbs-inv"><input inputMode="decimal" value={inv} onChange={(e) => setInv(e.target.value.replace(",", "."))} aria-label="Capital" data-testid="tb-inv" />{pv?.available != null && <button className="tbs-max" onClick={() => setInv(String(Math.floor(pv.available! * 100) / 100))}>Máx</button>}</div></label>
      </div>
      <div className="tbs-box"><span>Disponível <b className="mono">{pv?.available != null ? `${n(pv.available)} USDT` : "—"}</b></span><span>Liquidação (est.) <b className="mono">{liq ? n(liq, 6) : "—"}</b></span><span>Exposição <b className="mono">{invN > 0 ? `${n(invN * lev)} USDT` : "—"}</b></span></div>
      {!from && <label className="tbs-pub"><input type="checkbox" checked={pubOn} disabled={!vip} onChange={(e) => setPubOn(e.target.checked)} /> Publicar na vitrine para outros copiarem {vip ? "" : <span className="mt">(plano Max)</span>}</label>}
      {!from && pubOn && <label className="field"><span>Nome do robô</span><input maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Nome do robô" /></label>}
      <label className="field tbs-conf"><span>Digite <b>ATIVAR</b> para confirmar ordens reais</span><input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" aria-label="Confirmação" data-testid="tb-confirm" /></label>
      {(err || problem) && <p className="note warn" role="alert" data-testid="tb-err">{err ?? problem}</p>}
      <p className="risk-line">Robôs não garantem lucro; o resultado de quem criou pode não se repetir. <a href="/termos" target="_blank">Aviso de risco</a></p>
      <button className="btn tbs-go" disabled={busy || !!problem || confirm.trim().toUpperCase() !== "ATIVAR"} aria-busy={busy} onClick={submit} data-testid="tb-go">{from ? "Copiar e ativar" : "Criar e ativar"}</button>
    </div>
  </div>);
  return typeof document === "undefined" ? null : createPortal(ui, document.body);
}

/** Curva do resultado (uma amostra a cada ~6 h). */
function Spark({ curve, base }: { curve?: { v: number }[]; base: number }) {
  const v = (curve ?? []).map((p) => Number((p as unknown as { v?: number }).v ?? p)).filter(Number.isFinite); if (v.length < 2) return null;
  const lo = Math.min(0, ...v), hi = Math.max(0, ...v), span = hi - lo || 1; const pts = v.map((x, i) => `${(i / (v.length - 1)) * 100},${36 - ((x - lo) / span) * 34 - 1}`).join(" ");
  const zero = 36 - ((0 - lo) / span) * 34 - 1; const up = v[v.length - 1] >= 0;
  return (<svg className="tbz-spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-label={`Curva de resultado sobre ${base} USDT`} data-testid="tb-curve"><line x1="0" x2="100" y1={zero} y2={zero} stroke="currentColor" strokeOpacity=".2" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" /><polyline points={pts} fill="none" stroke={up ? "var(--up,#20b26c)" : "var(--dn,#ef454a)"} strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>);
}
