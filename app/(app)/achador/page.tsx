import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { dict } from "@/lib/i18n/dictionary";
import { clock, relTime } from "@/lib/format";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";
import { SETUP_NAMES, type SetupCode } from "@/lib/engine/setups";
import { Paywall } from "@/features/calls/Paywall";
import { AlertsCard } from "@/features/finder/AlertsCard";
import { ToCallButton } from "@/features/finder/ToCallButton";

export const metadata: Metadata = { title: "Achador de calls — TRADEON" };
export const dynamic = "force-dynamic";

interface Sig { id: string; symbol: string; display: string; side: "long" | "short"; setup: SetupCode; htf_trend: string; counter_trend: boolean; entry: number; stop: number; targets: number[]; rr: number; risk_pct: number;
  quality: number; evidence: string[]; confirm_at: string; created_at: string; expires_at: string; status: "active" | "target" | "partial" | "stopped" | "expired"; targets_hit: number; exit_price: number | null; last_price: number | null; checked_at: string | null; closed_at: string | null; vip_call_id: string | null }
const COLS = "id,symbol,display,side,setup,htf_trend,counter_trend,entry,stop,targets,rr,risk_pct,quality,evidence,confirm_at,created_at,expires_at,status,targets_hit,exit_price,last_price,checked_at,closed_at,vip_call_id";
const ST: Record<Sig["status"], [string, string]> = { active: ["Em andamento", ""], target: ["Alvo final", ""], partial: ["Alvo parcial", "a"], stopped: ["Stop", "r"], expired: ["Venceu", "v"] };
const px = (n: number | null) => (n === null ? "—" : Number(n).toLocaleString("pt-BR", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 }));
const pct = (a: number, b: number) => `${((Math.abs(b - a) / a) * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

/** Achador de calls (PRO/MAX): setups da casa com entrada confirmada, encontrados automaticamente a cada 5 min. */
export default async function Achador({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ent = await getEntitlements(); if (!ent) redirect("/login?next=%2Fachador");
  const { lang } = await getPrefs(); const l = dict[lang] as unknown as Record<string, string>;
  const admin = await isAdmin();
  if (!can(ent.plan, "calls") && !admin) return <Paywall l={l} feature="finder" />;
  const sel = (await searchParams).s;
  const sb = await getSupabase(); if (!sb) return <p className="note" role="alert">Indisponível.</p>;
  const since30 = new Date(Date.now() - 30 * 864e5).toISOString();
  const [act, hist, run, pref] = await Promise.all([
    sb.from("call_signals").select(COLS).eq("status", "active").order("created_at", { ascending: false }).limit(30),
    sb.from("call_signals").select(COLS).neq("status", "active").gte("created_at", since30).order("closed_at", { ascending: false }).limit(200),
    sb.from("finder_runs").select("ran_at,scanned,failed,found,tracked,error").order("ran_at", { ascending: false }).limit(1),
    sb.from("finder_alerts").select("inapp,push,min_quality").eq("user_id", ent.user.id).maybeSingle(),
  ]);
  const active = (act.data as Sig[] | null) ?? [], closed = (hist.data as Sig[] | null) ?? []; const last = (run.data?.[0] as { ran_at: string; scanned: number; failed: number; error: string | null } | undefined) ?? null;
  const late = !last || Date.now() - Date.parse(last.ran_at) > 20 * 60_000;
  const n = closed.length, cnt = (s: Sig["status"]) => closed.filter((c) => c.status === s).length;
  const t1 = closed.filter((c) => c.targets_hit >= 1).length;
  return (<>
    <div className="page-h"><div><h1>Achador de calls</h1><p className="mt" style={{ margin: "6px 0 0" }}>O mercado cripto é varrido a cada 5 minutos atrás dos setups da casa com <b>entrada confirmada</b>: 4h dá a direção, 1h forma o setup, 15m confirma.</p></div></div>
    <p className={`note fd-status ${late ? "warn" : ""}`} role="status" data-testid="fd-status">{last
      ? <>{late ? "⚠ Varredura atrasada — " : "● "}Última varredura {relTime(last.ran_at, lang)}: {last.scanned} {last.scanned === 1 ? "par analisado" : "pares analisados"}{last.failed ? ` (${last.failed} sem dados)` : ""}.</>
      : "A primeira varredura ainda não rodou."}</p>
    {act.error ? <p className="note" role="alert">Não foi possível carregar os sinais agora.</p> : <>
      <h2 className="cv-h fd-h">Sinais ativos ({active.length})</h2>
      {active.length === 0 ? <p className="note" data-testid="fd-empty">Nenhum setup confirmado agora. Quando aparecer um, ele surge aqui{pref.data?.inapp !== false ? " e você é avisado" : ""}.</p>
        : <div className="fd-list" data-testid="fd-active">{active.map((s) => <SignalCard key={s.id} s={s} lang={lang} admin={admin} sel={s.id === sel} />)}</div>}
    </>}
    <AlertsCard initial={{ inapp: pref.data?.inapp ?? true, push: pref.data?.push ?? false, min_quality: pref.data?.min_quality ?? 60 }} vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
    <section className="card" data-testid="fd-stats"><h2 className="cv-h">Resultado registrado — últimos 30 dias</h2>
      {n === 0 ? <p className="mt">Ainda não há sinais encerrados no período.</p> : <>
        <div className="cv-kpis fd-kpis">
          <div className="card cv-kpi"><span className="src">Encerrados</span><b className="num">{n}</b></div>
          <div className="card cv-kpi"><span className="src">Bateram o 1º alvo</span><b className="num" data-testid="fd-t1">{Math.round((t1 / n) * 100)}%</b></div>
          <div className="card cv-kpi"><span className="src">Alvo final</span><b className="num">{cnt("target")}</b></div>
          <div className="card cv-kpi"><span className="src">Stop direto</span><b className="num">{cnt("stopped")}</b></div>
        </div>
        <p className="src">Parcial: {cnt("partial")} · Venceram sem alvo nem stop (72h): {cnt("expired")}. Registro automático e conservador (se a mesma vela toca stop e alvo, conta stop). {n < 30 ? "Amostra pequena: não indica desempenho futuro." : "Resultado passado não garante resultado futuro."}</p>
      </>}
      {closed.length > 0 && <div className="tw"><table className="fd-hist" data-testid="fd-hist"><thead><tr><th>Ativo</th><th>Setup</th><th>Resultado</th><th className="hs">Quando</th></tr></thead>
        <tbody>{closed.slice(0, 40).map((s) => <tr key={s.id} id={`s-${s.id}`} className={s.id === sel ? "sel" : ""}><td><b>{s.display}</b> <span className={`cv-dir ${s.side}`}>{s.side === "long" ? "COMPRA" : "VENDA"}</span></td>
          <td className="src">{SETUP_NAMES[s.setup]}</td><td><span className={`bd ${ST[s.status][1]}`}>{ST[s.status][0]}{s.status === "partial" ? ` (${s.targets_hit})` : ""}</span></td><td className="src hs">{clock(s.closed_at, lang)}</td></tr>)}</tbody></table></div>}
    </section>
    <p className="src">Sinais automáticos gerados por regras técnicas fixas, para estudo. Não são recomendação de investimento nem promessa de resultado; operar envolve risco de perda, maior com alavancagem. Confira o gráfico e use gestão de risco (0,5% a 1% do capital por operação). Fonte dos preços: Binance (dados públicos); só pares também listados na Bybit. A TRADEON não é instituição autorizada pela CVM ou pelo Banco Central.</p>
  </>);
}

function SignalCard({ s, lang, admin, sel }: { s: Sig; lang: "pt" | "en"; admin: boolean; sel: boolean }) {
  const long = s.side === "long"; const tg = s.targets.map(Number); const base = s.display.split("/")[0];
  return (<article className={`card fd-card ${sel ? "sel" : ""}`} id={`s-${s.id}`} data-testid="fd-card">
    <div className="row sp"><div><b className="fd-sym">{s.display}</b> <span className={`cv-dir ${s.side}`}>{long ? "COMPRA" : "VENDA"}</span></div><span className="bd" title="Clareza do setup (não é probabilidade)">Qualidade {s.quality}</span></div>
    <p className="fd-setup">{SETUP_NAMES[s.setup]}{s.counter_trend ? " · contra a tendência do 4h" : ""} · confirmado {relTime(s.confirm_at, lang)}</p>
    <div className="fd-lv">
      <div><span className="src">Entrada</span><b className="num">{px(s.entry)}</b></div>
      <div><span className="src">Stop</span><b className="num dn">{px(s.stop)}</b><span className="src">−{pct(s.entry, s.stop)}</span></div>
      {tg.map((t, i) => <div key={i}><span className="src">Alvo {i + 1}{i < s.targets_hit ? " ✓" : ""}</span><b className="num up">{px(t)}</b><span className="src">+{pct(s.entry, t)}</span></div>)}
      <div><span className="src">R:R</span><b className="num">{Number(s.rr).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></div>
    </div>
    <ul className="fd-ev">{s.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul>
    <div className="row sp fd-foot"><span className="src">Último preço {px(s.last_price)} · {s.targets_hit ? `${s.targets_hit} alvo(s) atingido(s)` : "nenhum alvo ainda"} · vence {relTime(s.expires_at, lang)}</span>
      <div className="row" style={{ gap: 8 }}><Link className="btn s sm" href={`/ia?ask=${encodeURIComponent(`Analise ${base} — o Achador confirmou ${long ? "compra" : "venda"} (${SETUP_NAMES[s.setup]})`)}`}>Analisar com a IA</Link>
        {admin && (s.vip_call_id ? <Link className="btn s sm" href={`/admin/calls/${s.vip_call_id}`}>Ver rascunho da call</Link> : <ToCallButton id={s.id} />)}</div></div>
  </article>);
}
