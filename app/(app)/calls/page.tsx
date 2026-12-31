import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { dict } from "@/lib/i18n/dictionary";
import { getEntitlements } from "@/services/subscription";
import { isAdmin, listCalls } from "@/services/calls";
import { CALL_MARKETS, CallFilters, callStats } from "@/lib/calls";
import { can } from "@/lib/plans";
import { sgn } from "@/features/calls/CallCard";
import { VipCallCard } from "@/features/calls/VipCallCard";
import { Icon } from "@/components/ui/Icon";
import { VipAuto, type AutoConn, type AutoLog } from "@/features/calls/VipAuto";
import { getSupabase } from "@/lib/supabase/server";
import { clock } from "@/lib/format";
import { activeAccount, EX_NAME } from "@/services/broker";
import { Paywall } from "@/features/calls/Paywall";

export const metadata: Metadata = { title: "Calls VIP — TRADEON" };
export const dynamic = "force-dynamic";

/** Calls VIP. MAX vê tudo e pode copiar; PRO vê só as encerradas; FREE vê o convite. O banco repete a regra, então os níveis de uma call aberta nunca chegam a quem não é MAX. */
export default async function Calls({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ent = await getEntitlements(); if (!ent) redirect("/login?next=%2Fcalls");
  const { lang } = await getPrefs(); const l = dict[lang] as unknown as Record<string, string>;
  const admin = await isAdmin();
  const live = can(ent.plan, "calls") || admin; if (!live && !can(ent.plan, "calls_history")) return <Paywall l={l} feature="calls" />;
  const auto = live ? await vipAuto() : null;
  const raw = await searchParams; const f = CallFilters.parse({ tab: live || raw.tab === "resultados" ? raw.tab : "historico", symbol: raw.symbol ?? "", market: raw.market ?? "", period: raw.period ?? "" });
  const statuses = f.tab === "ativas" ? ["active"] : ["active", "closed", "canceled"];
  const calls = await listCalls({ ...f, statuses: f.tab === "ativas" ? statuses : f.tab === "historico" ? ["closed", "canceled"] : statuses });
  const st = calls ? callStats(calls) : null; const pt = lang === "pt"; const filtered = !!(f.symbol || f.market || f.period);
  const every = await listCalls({ statuses: ["active", "closed", "canceled"] }); const sum = every ? callStats(every) : null;
  const qs = (o: Record<string, string>) => { const p = new URLSearchParams({ ...(f.symbol ? { symbol: f.symbol } : {}), ...(f.market ? { market: f.market } : {}), ...(f.period ? { period: f.period } : {}), ...o }); return `/calls?${p}`; };
  const filter = <details className="vfil" open={filtered}><summary>{pt ? "Filtrar" : "Filter"}{filtered ? " ·" : ""}</summary><form className="row cv-filters" action="/calls" method="get" role="search">
      <input type="hidden" name="tab" value={f.tab} />
      <label className="sr" htmlFor="cv-sym">{l["cv.f.symbol"]}</label><input id="cv-sym" name="symbol" defaultValue={f.symbol} placeholder={l["cv.f.symbol"]} maxLength={25} />
      <label className="sr" htmlFor="cv-mk">{l["cv.f.market"]}</label><select id="cv-mk" name="market" defaultValue={f.market}><option value="">{l["cv.f.allMarkets"]}</option>{CALL_MARKETS.map((m) => <option key={m} value={m}>{l[`cv.m.${m}`]}</option>)}</select>
      <label className="sr" htmlFor="cv-pd">{l["cv.f.period"]}</label><select id="cv-pd" name="period" defaultValue={f.period}><option value="">{l["cv.f.allTime"]}</option>{["30", "90", "365"].map((d) => <option key={d} value={d}>{l["cv.f.days"].replace("{n}", d)}</option>)}</select>
      <button className="btn s" type="submit">{l["cv.f.apply"]}</button>
    </form></details>;
  return (<>
    <section className="vh"><div className="vh-t"><span className="hv-ic" aria-hidden="true"><Icon name="vip" size={26} /></span><div><h1>Calls VIP</h1><p>{pt ? "Trades prontos da equipe: onde entrar, onde parar e onde lucrar." : "Ready-made trades: where to enter, where to stop and where to profit."}</p></div></div>
      {sum && <dl className="vh-k" data-testid="cv-summary">{live && <div><dt>{pt ? "Ativas agora" : "Active now"}</dt><dd>{sum.active}</dd></div>}<div><dt>{pt ? "Encerradas no lucro" : "Closed in profit"}</dt><dd className="up">{sum.positive}</dd></div><div><dt>{pt ? "Alvos atingidos" : "Targets hit"}</dt><dd className="up">{sum.targetsHit}</dd></div><div><dt>{pt ? "Stops" : "Stops"}</dt><dd className="dn">{sum.stopsHit}</dd></div></dl>}
      {admin && <div className="vh-a"><Link href="/admin/calls/nova" className="btn" data-testid="cv-new">+ Nova call</Link><Link href="/admin/calls" className="btn s">{l["cv.manage"]}</Link></div>}</section>
    {auto && <VipAuto conns={auto.conns} log={auto.log} />}
    {!live && <section className="card a24-lock" data-testid="cv-locked"><h2>{pt ? "Você está vendo o histórico" : "You are viewing the history"}</h2><p className="mt">{pt ? "As calls abertas, com entrada, stop e alvo, e a cópia automática são do plano Max." : "Open calls, with entry, stop and target, and automatic copying are on the Max plan."}</p><Link className="btn" href="/assinatura">{pt ? "Ver planos" : "See plans"}</Link></section>}
    <nav className="vseg" aria-label="Calls VIP">{([["ativas", pt ? "Abertas" : "Open", sum?.active], ["historico", l["cv.tab.historico"], sum ? sum.closed + sum.canceled : undefined], ["resultados", l["cv.tab.resultados"], undefined]] as const).filter(([t]) => live || t !== "ativas").map(([t, name, n]) => <Link key={t} href={qs({ tab: t })} className={f.tab === t ? "on" : ""} aria-current={f.tab === t ? "page" : undefined}>{name}{n !== undefined ? ` · ${n}` : ""}</Link>)}</nav>
    {f.tab !== "ativas" && filter}
    {calls === null ? <p className="note" role="alert">{l["cv.error"]}</p>
      : f.tab === "resultados" ? <Results st={st!} l={l} lang={lang} />
      : calls.length === 0 ? <div className="card empty" data-testid="cv-empty"><Icon name={f.tab === "ativas" ? "bell" : "search"} size={26} /><span>{f.tab === "ativas" ? l["cv.emptyActive"] : l["cv.emptyHistory"]}</span>{f.tab === "ativas" && <Link href="/notificacoes" className="btn s">{pt ? "Conferir meus avisos" : "Check my alerts"}</Link>}</div>
      : <div className="cv-list vc-list">{calls.map((c) => <VipCallCard key={c.id} c={c} l={l} lang={lang} href={`/calls/${c.id}`} />)}</div>}
    {calls && calls.length > 0 && f.tab === "ativas" && <p className="src">{pt ? "A régua vai do stop, à esquerda, ao último alvo, à direita. O traço é a entrada e a cor mostra para onde o preço foi." : "The bar goes from the stop, on the left, to the last target, on the right. The tick is the entry and the color shows where price went."}</p>}
    {f.tab === "ativas" && filter}
    {live && <details className="card vhow" data-testid="cv-how"><summary>{pt ? "Como seguir uma call" : "How to follow a call"}</summary><ol>
      <li><b>{pt ? "Entre no preço indicado" : "Enter at the given price"}</b><span>{pt ? "Toque em “Operar esta call”. O Operar abre com entrada, stop, TP1 e alavancagem preenchidos. Você escolhe a quantidade e confirma." : "Tap “Trade this call”. The order form opens with entry, stop, TP1 and leverage filled in. You choose the size and confirm."}</span></li>
      <li><b>{pt ? "Não tire o stop" : "Keep the stop"}</b><span>{pt ? "É o preço em que o trade fecha se der errado. Ele limita o prejuízo." : "It is the price where the trade closes if it goes wrong. It limits the loss."}</span></li>
      <li><b>{pt ? "Saia nos alvos" : "Exit at the targets"}</b><span>{pt ? "TP1, TP2… são os preços para fechar no lucro. Você é avisado quando a equipe registra um alvo ou encerra a call." : "TP1, TP2… are the prices to close in profit. You are notified when the team records a target or closes the call."}</span></li></ol></details>}
    <p className="src cv-risk">{l["cv.risk"]}</p>
  </>);
}

/** Contas que servem para as calls automáticas (real e demo) e as últimas cópias. Sem corretora nem demo, o quadro ensina a começar. */
async function vipAuto(): Promise<{ conns: AutoConn[]; log: AutoLog[] } | null> {
  const sb = await getSupabase(); if (!sb) return null;
  const { data } = await sb.from("broker_connections").select("id,exchange,label,env,status,can_trade,permissions,trading_enabled,vip_auto,vip_auto_split,vip_auto_seen_at,max_order_risk_usd").order("created_at"); if (!Array.isArray(data)) return null;
  const ent = await getEntitlements(), uses = ent ? (await activeAccount(ent.plan, await isAdmin())).conns.map((c) => c.id) : [];
  const { data: t } = !uses.length ? { data: [] } : await sb.from("vip_auto_trades").select("id,symbol,side,status,reason,created_at").in("connection_id", uses).not("call_id", "is", null).order("created_at", { ascending: false }).limit(5);
  return { conns: data.map((c) => ({ id: c.id, name: `${c.exchange === "demo" ? c.label || EX_NAME.demo : EX_NAME[c.exchange as keyof typeof EX_NAME]}${c.env === "testnet" ? " (testnet)" : ""}`, demo: c.exchange === "demo", ok: c.status === "active" && !!c.can_trade && c.permissions?.futuresTrade === true, on: !!c.vip_auto && !!c.trading_enabled, split: !!c.vip_auto_split, seen: !!c.vip_auto_seen_at, maxRisk: Number(c.max_order_risk_usd) })), log: (t ?? []).map((x) => ({ id: x.id, symbol: x.symbol, side: x.side, status: x.status, reason: x.reason, when: clock(x.created_at, "pt") })) };
}

function Results({ st, l, lang }: { st: ReturnType<typeof callStats>; l: Record<string, string>; lang: "pt" | "en" }) {
  const k = [["cv.s.total", st.total], ["cv.s.closed", st.closed], ["cv.s.positive", st.positive], ["cv.s.negative", st.negative], ["cv.s.targets", st.targetsHit], ["cv.s.stops", st.stopsHit]] as const;
  return (<section aria-label={l["cv.tab.resultados"]} data-testid="cv-results">
    <div className="cv-kpis">{k.map(([key, v]) => <div key={key} className="card cv-kpi"><span className="src">{l[key]}</span><b className="num">{v}</b></div>)}
      <div className="card cv-kpi"><span className="src">{l["cv.s.avg"]}</span><b className="num" data-testid="cv-avg">{sgn(st.avgGrossPct, lang)}</b></div>
      <div className="card cv-kpi"><span className="src">{l["cv.s.avgNet"]}</span><b className="num">{st.netCount ? sgn(st.avgNetPct, lang) : "—"}</b>{st.netCount < st.closed && st.closed > 0 && <small className="src">{l["cv.s.netPartial"].replace("{n}", String(st.netCount)).replace("{t}", String(st.closed))}</small>}</div>
      <div className="card cv-kpi"><span className="src">{l["cv.s.rate"]}</span><b className="num" data-testid="cv-rate">{st.hitRatePct === null ? "—" : `${st.hitRatePct.toLocaleString(lang === "pt" ? "pt-BR" : "en-US")}%`}</b></div>
    </div>
    {st.byMonth.length > 0 && <div className="card"><h2 style={{ fontSize: 16, margin: "0 0 10px" }}>{l["cv.s.byMonth"]}</h2><div className="tw"><table><thead><tr><th>{l["cv.s.month"]}</th><th>{l["cv.s.closed"]}</th><th>{l["cv.s.positive"]}</th><th>{l["cv.s.sum"]}</th></tr></thead>
      <tbody>{st.byMonth.map((m) => <tr key={m.month}><td>{m.month}</td><td className="num">{m.closed}</td><td className="num">{m.positive}</td><td className="num">{sgn(m.sumGrossPct, lang)}</td></tr>)}</tbody></table></div></div>}
    <p className="note" data-testid="cv-criteria">{l["cv.s.criteria"]}</p>
  </section>);
}
