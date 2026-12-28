import type { Metadata } from "next";
import Link from "next/link";
import { Broadcast } from "@/features/admin/Broadcast";
import { LiveCalls } from "@/features/admin/LiveCalls";
import { reasonLabel } from "@/lib/cancel";
import { clock } from "@/lib/format";
import { brl } from "@/lib/plans";
import { adminAnalises, adminAudit, adminCancelFeedback, adminDesk, adminOverview, listCalls } from "@/services/calls";

export const metadata: Metadata = { title: "Admin — TRADEON" };
type O = { users: number; plans: Record<string, number> | null; mrr_cents: number; canceled_30d: number; payments_30d: Record<string, { n: number; cents: number }> | null; ai_30d: { requests: number; errors: number; blocked: number } | null; calls: Record<string, number> | null; generated_at: string };
const ACT: Record<string, string> = { "vip_call.create": "Call criada", "vip_call.publish": "Call publicada", "vip_call.update": "Call editada", "vip_call.tp_hit": "Alvo registrado", "vip_call.close": "Call encerrada", "vip_call.auto_stop": "Call fechou sozinha no stop", "vip_call.cancel": "Call cancelada", "vip_call.note": "Nota na call", "admin.grant": "Admin concedido", "admin.revoke": "Admin removido", "plan.grant": "Plano liberado", "plan.revoke": "Plano retirado", broadcast: "Aviso enviado" };
const EST = { publicada: "Publicada", recusada: "Recusada", fila: "Analisando", erro: "Falhou" } as const;

export default async function AdminHome() {
  const [o, audit, cf, desk, calls, ai] = await Promise.all([adminOverview() as Promise<O | null>, adminAudit(12), adminCancelFeedback(), adminDesk(), listCalls({ limit: 300 }), adminAnalises()]);
  if (!o) return <p className="note" role="alert">Não foi possível carregar os indicadores.</p>;
  const ativas = (calls ?? []).filter((c) => c.status === "active"), n = (v: number | undefined) => String(v ?? 0);
  const nums: [string, string, string?][] = [["Usuários", n(o.users), `${n(o.plans?.free)} Free, ${n(o.plans?.pro)} Pro, ${n(o.plans?.max)} Max`], ["Receita por mês", brl(o.mrr_cents), `${n(o.payments_30d?.paid?.n)} pagamentos em 30 dias, ${n(o.payments_30d?.failed?.n)} recusados`], ["Cancelamentos", n(o.canceled_30d), "nos últimos 30 dias"], ["No automático", desk ? n(desk.auto.real + desk.auto.demo) : "—", desk ? `${desk.auto.real} em conta real, ${desk.auto.demo} na demo` : undefined], ["Uso da IA", n(o.ai_30d?.requests), `${n(o.ai_30d?.errors)} erros em 30 dias`]];
  return (<>
    <div className="page-h"><div><h1>Administração</h1><p className="mt" style={{ margin: "6px 0 0" }}>Atualizado {clock(o.generated_at, "pt")}</p></div><Link href="/admin/calls/nova" className="btn">Nova call</Link></div>
    <dl className="ad-nums" data-testid="adm-kpis">{nums.map(([t, v, s]) => <div key={t}><dt>{t}</dt><dd className="num">{v}</dd>{s && <dd className="s">{s}</dd>}</div>)}</dl>
    <div className="ad-g"><div className="ad-col">
      <section className="card" aria-labelledby="ad-1"><div className="row sp"><h2 className="cv-h" id="ad-1">Calls abertas</h2><Link href="/admin/calls" className="lnk">Todas as calls</Link></div><LiveCalls calls={ativas} counts={desk?.calls ?? {}} /><p className="src">Tocou no stop, a call fecha sozinha em até 1 minuto, junto com as posições do automático.</p></section>
      {!!desk?.problems.length && <section className="card" aria-labelledby="ad-2"><h2 className="cv-h" id="ad-2">Automático com problema</h2><ul className="ad-l">{desk.problems.map((p, i) => <li key={i}><b>{p.symbol.replace(/USDT$/, "")} · {p.status === "closing" ? "tentando fechar" : "não abriu ou não fechou"}</b><span>{p.reason ?? "Sem detalhe"}</span><small>{p.email} · {clock(p.at, "pt")}</small></li>)}</ul></section>}
      <section className="card" aria-labelledby="ad-3"><h2 className="cv-h" id="ad-3">Análises do Gemini</h2>{!ai ? <p className="mt">Não foi possível carregar agora.</p> : !ai.length ? <p className="mt">Nenhum print recebido ainda. Os novos do The Bull e do The Crypto Express aparecem aqui com a decisão.</p> : <ul className="ad-l">{ai.map((a) => <li key={a.id}><b>{a.moeda?.replace(/USDT$/, "") ?? "Sem moeda"}{a.lado ? `, ${a.lado}` : ""}<span className={`bd ${a.estado === "publicada" ? "" : a.estado === "erro" ? "r" : "v"}`}>{EST[a.estado]}{a.nota !== null ? ` · nota ${a.nota}` : ""}</span></b>{a.motivo && <span>{a.motivo}</span>}<small>{a.grupo} · {clock(a.em, "pt")}</small></li>)}</ul>}</section>
      <section className="card" data-testid="adm-cancel" aria-labelledby="ad-4"><h2 className="cv-h" id="ad-4">Por que cancelaram</h2>{!cf ? <p className="mt">Não foi possível carregar as respostas.</p> : !cf.n ? <p className="mt">Ninguém respondeu ainda.</p> : <>
        <p className="mt">{cf.n} {cf.n === 1 ? "resposta" : "respostas"}{cf.score !== null ? ` · nota média ${String(cf.score).replace(".", ",")} de 10` : ""} · {Object.entries(cf.reasons).sort((a, b) => b[1] - a[1]).map(([r, k]) => `${reasonLabel(r)} (${k})`).join(", ")}</p>
        <ul className="ad-l">{cf.items.map((x) => <li key={x.id}><b>{x.reason ? reasonLabel(x.reason) : "Sem motivo marcado"}{x.score !== null ? ` · nota ${x.score}` : ""}</b>{x.detail && <span>{x.detail}</span>}{x.message && <span>Para a equipe: {x.message}</span>}<small>{x.email} · {x.plan} · {clock(x.at, "pt")}</small></li>)}</ul></>}</section>
    </div><div className="ad-col">
      <section className="card" aria-labelledby="ad-5"><h2 className="cv-h" id="ad-5">Mandar aviso</h2><p className="mt">Chega no sino do app. Até 5 por dia.</p><Broadcast /></section>
      <section className="card" aria-labelledby="ad-6"><h2 className="cv-h" id="ad-6">Últimas ações</h2>{!audit?.length ? <p className="mt">Nenhuma ação registrada.</p> : <ul className="ad-l" data-testid="adm-audit">{audit.map((a) => <li key={a.id}><b>{ACT[a.action] ?? a.action}</b><small>{clock(a.created_at, "pt")}</small></li>)}</ul>}</section>
    </div></div>
  </>);
}
