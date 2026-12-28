import { adminListUsers } from "@/services/calls";
import { getSessionUser } from "@/services/session";
import { clock } from "@/lib/format";
import { AdminToggle } from "@/features/admin/AdminToggle";
import { UserAccounts } from "@/features/admin/UserAccounts";
import { PlanControl } from "@/features/admin/PlanControl";

const day = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" });
const paidPlan = (u: { sub_plan: string | null; sub_status: string | null; period_end: string | null }) =>
  u.sub_plan && u.sub_plan !== "free" && ["active", "trialing", "past_due"].includes(u.sub_status ?? "") && (!u.period_end || Date.parse(u.period_end) > Date.now()) ? u.sub_plan : "free";

export default async function AdminUsers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams; const q = (sp.q ?? "").slice(0, 80); const page = Math.max(0, Number(sp.p) || 0);
  const [users, me] = await Promise.all([adminListUsers(q, page * 50), getSessionUser()]);
  return (<>
    <div className="page-h"><div><h1>Usuários</h1><p className="mt" style={{ margin: "6px 0 0" }}>Toque em uma pessoa para ver o plano, a corretora e as permissões.</p></div></div>
    <form className="row cv-filters" action="/admin/usuarios" method="get" role="search"><label className="sr" htmlFor="uq">Buscar</label><input id="uq" name="q" defaultValue={q} placeholder="E-mail ou nome" /><button className="btn s">Buscar</button></form>
    {!users ? <p className="note" role="alert">Não foi possível carregar os usuários.</p> : users.length === 0 ? <p className="note">Nenhum usuário encontrado.</p> :
      <ul className="ad-us" data-testid="adm-users">{users.map((u) => { const paid = paidPlan(u); return (<li key={u.id}><details><summary><span className="ad-av" aria-hidden="true">{(u.name ?? u.email).slice(0, 2).toUpperCase()}</span><span className="cm-rt"><b>{u.name ?? "Sem nome"}</b><small>{u.email}</small></span>{u.is_admin && <span className="bd">admin</span>}<span className={`bd ${u.plan === "free" ? "v" : ""}`} data-testid="adm-plan-badge">{u.plan.toUpperCase()}</span></summary>
          <div className="ad-ub"><section><h3>Plano</h3><p className="src" data-testid="adm-plan-src">{u.grant_plan ? `cortesia ${u.grant_plan.toUpperCase()}${u.grant_expires ? ` até ${day(u.grant_expires)}` : " · sem prazo"}` : null}{u.grant_plan && paid !== "free" ? " · " : null}{paid !== "free" ? `pago ${paid.toUpperCase()}${u.period_end ? ` até ${day(u.period_end)}` : ""}` : null}{!u.grant_plan && paid === "free" ? (u.sub_status && u.sub_status !== "none" ? `assinatura ${u.sub_status}` : "sem plano pago nem cortesia") : null}</p><PlanControl id={u.id} email={u.email} grant={u.grant_plan} paid={paid} /></section>
            <section><h3>Corretora e automático</h3><UserAccounts id={u.id} ids={users.map((x) => x.id)} /></section>
            <section><h3>Conta</h3><p className="src">Entrou em {clock(u.created_at, "pt")} · {u.ai_used} créditos de IA hoje</p><AdminToggle id={u.id} admin={u.is_admin} self={u.id === me?.id} /></section></div></details></li>); })}</ul>}
    <p className="src">Mudar o plano aqui é cortesia: não cobra e não mexe em assinatura paga. Fica registrado em Últimas ações.</p>
  </>);
}
