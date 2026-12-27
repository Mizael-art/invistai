import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cache, Suspense } from "react";
import { Coin } from "@/components/ui/Coin";
import { AccountSwitch } from "@/features/broker/AccountSwitch";
import { clock } from "@/lib/format";
import { PnlCalendar } from "@/features/performance/PnlCalendar";
import { PnlChart } from "@/features/performance/PnlChart";
import { daily, months, performance } from "@/lib/performance";
import { acctInfo, activeAccount, EX_NAME, loadClosed, loadSnapshot, type Conn } from "@/services/broker";
import { isAdmin } from "@/services/calls";
import { getEntitlements } from "@/services/subscription";

export const metadata: Metadata = { title: "Desempenho — TRADEON" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const snapOf = cache(loadSnapshot), closedOf = cache(loadClosed);   // o resumo e o calendário dividem a mesma leitura da corretora
const DAYS = [7, 30, 60, 90] as const, num = (v: number, d = 2) => Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const usd = (v: number) => `${v < 0 ? "−" : v > 0 ? "+" : ""}US$ ${num(v)}`, pc = (v: number) => `${v < 0 ? "−" : v > 0 ? "+" : ""}${num(v)}%`, tone = (v: number) => (v > 0 ? "up" : v < 0 ? "dn" : "");
const px = (v: number) => v.toLocaleString("pt-BR", { maximumSignificantDigits: 7 }), coin = (s: string) => s.replace(/USDT$/, "");

/** Desempenho da conta em uso (real ou demo): P&L e histórico dos trades fechados, direto da corretora. O histórico das análises da IA fica em /desempenho/ia. */
export default async function Desempenho({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ent = await getEntitlements(); if (!ent) redirect("/login?next=%2Fdesempenho"); const sp = await searchParams, days = DAYS.find((d) => String(d) === sp.d) ?? 30;
  const acct = await activeAccount(ent.plan, await isAdmin()), info = await acctInfo(ent.user.id, acct), conn = acct.conns.find((c) => c.id === sp.c) ?? acct.conns.find((c) => c.status === "active") ?? acct.conns[0];
  return (<div className="pfm" data-testid="pfm">
    <div className="page-h"><div><h1>Desempenho</h1><p className="mt" style={{ margin: "6px 0 0" }}>O resultado dos seus trades fechados.</p></div></div>
    <div className="acct-bar"><AccountSwitch info={info} />{acct.mode === "demo" && <span className="demo-flag">DEMO · dinheiro fictício</span>}</div>
    {!conn ? <section className="card empty" data-testid="pfm-none"><p><b>Nenhuma conta para mostrar</b></p><p className="mt">Conecte sua corretora ou crie a conta demo para acompanhar o resultado dos seus trades.</p><Link className="btn" href="/corretora">Abrir a carteira</Link></section> : <>
      {acct.conns.length > 1 && <nav className="ctabs" aria-label="Contas">{acct.conns.map((c) => <Link key={c.id} href={`/desempenho?c=${c.id}&d=${days}`} className={c.id === conn.id ? "on" : ""}>{EX_NAME[c.exchange]}{c.label ? ` · ${c.label}` : ""}</Link>)}</nav>}
      <nav className="pf-seg" aria-label="Período">{DAYS.map((d) => <Link key={d} href={`/desempenho?${acct.conns.length > 1 ? `c=${conn.id}&` : ""}d=${d}`} className={d === days ? "on" : ""} aria-current={d === days ? "page" : undefined} data-testid={`pfm-${d}`}>{d} dias</Link>)}</nav>
      <Suspense key={`${conn.id}${days}`} fallback={<div className="sk" style={{ height: 320, borderRadius: 22 }} />}><Body userId={ent.user.id} conn={conn} days={days} /></Suspense>
      <Suspense key={`cal${conn.id}`} fallback={<div className="sk" style={{ height: 420, borderRadius: 22 }} />}><Calendar userId={ent.user.id} conn={conn} /></Suspense></>}
    <p className="src">Resultado passado não garante resultado futuro. Quer ver o acerto das análises da IA? Está no <Link href="/desempenho/ia">histórico da IA</Link>.</p>
  </div>);
}

async function Body({ userId, conn, days }: { userId: string; conn: Conn; days: number }) {
  const [s, h] = await Promise.all([snapOf(userId, conn.id), closedOf(userId, conn.id, days)]);
  if (!s.ok || !h) return <p className="note" role="alert" data-testid="pfm-err">Não foi possível ler o histórico {conn.exchange === "demo" ? "da conta demo" : `da ${EX_NAME[conn.exchange]}`} agora. Tente de novo em um minuto ou confira a conexão na <Link href="/corretora">carteira</Link>.</p>;
  const eq = s.data.equityUsd, open = s.data.unrealizedPnlUsd, p = performance(h.rows, eq === null ? null : eq - (open ?? 0)), bn = conn.exchange === "binance", dias = daily(h.rows, days, Date.now()), hoje = dias[dias.length - 1], all = s.data.realizedAllUsd ?? null, h90 = all === null ? await closedOf(userId, conn.id, 90) : null, tot = all ?? (h90 ? performance(h90.rows, null).total : null), top = h.rows.slice(0, 100);
  return (<>
    <section className="card pfm-h"><span className="mt">Resultado em {days} dias</span><b className={`num pfm-v ${tone(p.total)}`} data-testid="pfm-total">{usd(p.total)}</b>{p.pct !== null && <span className={`num pfm-p ${tone(p.total)}`}>{pc(p.pct)} sobre o saldo do começo</span>}
      <dl className="pfm-t"><div><dt>Hoje</dt><dd className={`num ${tone(hoje.pnl)}`} data-testid="pfm-today">{usd(hoje.pnl)}</dd><dd className="pfm-n"><small>{hoje.n ? `${hoje.n} ${hoje.n === 1 ? "trade fechado" : "trades fechados"}` : "nenhum trade fechado"}</small></dd></div><div><dt>{all === null ? "Últimos 90 dias" : "Total da conta"}</dt><dd className={`num ${tone(tot ?? 0)}`} data-testid="pfm-all">{tot === null ? "—" : usd(tot)}</dd><dd className="pfm-n"><small>{all === null ? "o máximo que a corretora mostra aqui" : "desde o começo"}</small></dd></div></dl>
      {p.n > 0 && <PnlChart days={dias} base={p.base} />}
      <dl className="pfm-o"><div><dt>Saldo agora</dt><dd className="num">{eq === null ? "—" : `US$ ${num(eq)}`}</dd></div><div><dt>Em aberto</dt><dd className={`num ${tone(open ?? 0)}`}>{open === null ? "—" : usd(open)}</dd></div></dl></section>
    {!p.n ? <section className="card empty" data-testid="pfm-empty"><p><b>Nenhum trade fechado em {days} dias</b></p><p className="mt">Quando um trade fechar, o resultado aparece aqui.</p><Link className="btn s" href="/trade">Abrir o gráfico</Link></section> : <>
      <div className="cv-kpis pfm-k">
        <div className="card cv-kpi"><span className="src">{bn ? "Fechamentos" : "Trades fechados"}</span><b className="num" data-testid="pfm-n">{p.n}</b><small className="src">{p.wins} com lucro, {p.losses} com perda</small></div>
        <div className="card cv-kpi"><span className="src">Acerto</span><b className="num">{p.rate === null ? "—" : `${Math.round(p.rate)}%`}</b><small className="src">dos trades com lucro</small></div>
        <div className="card cv-kpi"><span className="src">Ganho médio</span><b className="num up">{p.avgWin === null ? "—" : usd(p.avgWin)}</b><small className="src">nos trades bons</small></div>
        <div className="card cv-kpi"><span className="src">Perda média</span><b className="num dn">{p.avgLoss === null ? "—" : usd(p.avgLoss)}</b><small className="src">nos trades ruins</small></div>
        <div className="card cv-kpi"><span className="src">Melhor trade</span><b className="num up">{p.best ? usd(p.best.pnl) : "—"}</b><small className="src">{p.best ? coin(p.best.symbol) : "nenhum com lucro"}</small></div>
        <div className="card cv-kpi"><span className="src">Pior trade</span><b className="num dn">{p.worst ? usd(p.worst.pnl) : "—"}</b><small className="src">{p.worst ? coin(p.worst.symbol) : "nenhum com perda"}</small></div>
      </div>
      {p.coins.length > 1 && <section className="card"><h2 className="cv-h">Por moeda</h2><ul className="pfm-l">{(p.coins.length > 8 ? [...p.coins.slice(0, 4), ...p.coins.slice(-4)] : p.coins).map((c) => <li key={c.symbol}><Coin symbol={c.symbol} size={30} /><div><b>{coin(c.symbol)}</b><small>{c.n} {c.n === 1 ? "trade" : "trades"}, {c.wins} com lucro</small></div><b className={`num ${tone(c.pnl)}`}>{usd(c.pnl)}</b></li>)}</ul>{p.coins.length > 8 && <p className="src">As 4 melhores e as 4 piores de {p.coins.length} moedas.</p>}</section>}
      <section className="card"><h2 className="cv-h">Histórico de trades</h2><ul className="pfm-l" data-testid="pfm-list">{top.map((c, i) => <li key={i}><Coin symbol={c.symbol} size={30} /><div><b>{coin(c.symbol)}{c.entry !== null && <em className={c.side === "long" ? "up" : "dn"}>{c.side === "long" ? "Long" : "Short"}</em>}</b><small>{c.entry !== null && c.exit !== null ? `${px(c.entry)} → ${px(c.exit)} · ` : ""}{clock(c.time, "pt")}</small></div><b className={`num ${tone(c.pnl)}`}>{usd(c.pnl)}</b></li>)}</ul>{h.rows.length > top.length && <p className="src">Mostrando os 100 mais recentes de {h.rows.length}.</p>}</section></>}
    {h.partial && <p className="note" role="status">São muitos trades neste período. O resultado acima considera só os que a corretora devolveu; escolha menos dias para o número completo.</p>}
    <p className="src">{conn.exchange === "demo" ? "Conta demo: preços reais, dinheiro fictício, já com as taxas." : bn ? "Fonte: Binance. Ela informa cada fechamento sem o lado, o preço e as taxas." : "Fonte: Bybit, já com as taxas dos trades. O total da conta é o número que ela informa e pode diferir um pouco da soma dos trades."} Depósitos e saques no período mudam a porcentagem, não o valor em dólar.</p>
  </>);
}

/** Calendário dos últimos meses. Lê sempre 90 dias, qualquer que seja o período escolhido em cima. */
async function Calendar({ userId, conn }: { userId: string; conn: Conn }) {
  const [s, h] = await Promise.all([snapOf(userId, conn.id), closedOf(userId, conn.id, 90)]); if (!s.ok || !h || !h.rows.length) return null;   // o erro de leitura já aparece no resumo
  const eq = s.data.equityUsd; return <><PnlCalendar months={months(h.rows, eq === null ? null : eq - (s.data.unrealizedPnlUsd ?? 0), 90, Date.now())} />{h.partial && <p className="note" role="status">São muitos trades nos últimos meses. Alguns dias do calendário podem estar incompletos.</p>}</>;
}
