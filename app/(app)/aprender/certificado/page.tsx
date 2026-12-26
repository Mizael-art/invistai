import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { getRequirements } from "@/services/academy";
import { getSessionUser } from "@/services/session";
import { Crumbs } from "@/features/academy/ui";
import { CertificateView } from "@/features/academy/Certificate";
import { IssueCert, PrintButton } from "@/features/academy/IssueCert";

export const metadata: Metadata = { title: "Certificado — TRADEON Academy" };
export const dynamic = "force-dynamic";

async function siteOrigin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  const h = await headers(); const host = h.get("x-forwarded-host") ?? h.get("host") ?? "tradeon-coral.vercel.app"; const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

export default async function Cert() {
  const user = await getSessionUser(); const req = user ? await getRequirements() : null;
  const origin = await siteOrigin();
  const items: [string, boolean, string][] = req ? [
    ["Concluir todas as aulas obrigatórias", req.lessons_done >= req.lessons_required && req.lessons_required > 0, `${req.lessons_done} de ${req.lessons_required}`],
    ["Ser aprovado (≥ 70%) em todos os módulos obrigatórios", req.modules_passed >= req.modules_required, `${req.modules_passed} de ${req.modules_required}`],
    ["Trading Lab: desafios concluídos com média ≥ 60%", req.lab_done >= req.lab_required && req.lab_avg_pct >= req.lab_min_avg_pct, `${req.lab_done} de ${req.lab_required} · média ${Math.round(req.lab_avg_pct)}%`],
    ["Ser aprovado (≥ 70%) na avaliação geral", req.final_passed, req.final_passed ? "aprovado" : "pendente"],
  ] : [];
  const c = req?.certificate;
  return (<>
    <Crumbs items={[["Academy", "/aprender"], ["Certificado", null]]} />
    <div className="page-h no-print"><div><h1>Certificado de conclusão</h1><p className="mt" style={{ margin: "6px 0 0" }}>TRADEON ACADEMY — Formação em Mercado Financeiro e Trading</p></div></div>
    {!user && <section className="card"><p>Entre na sua conta para acompanhar os requisitos e emitir o certificado.</p><Link className="btn" href="/login?next=/aprender/certificado">Entrar</Link></section>}
    {req && !c && <section className="card no-print"><h2 className="cv-h">Requisitos</h2><ul className="ac-req">{items.map(([t, ok, d]) => <li key={t} className={ok ? "ok" : ""}><span aria-hidden="true">{ok ? "✓" : "○"}</span><div><b>{t}</b><small className="src">{d}</small></div></li>)}</ul>
      {!req.final_passed && <Link className="btn s" href="/aprender/avaliacao-final">Ir para a avaliação geral</Link>}</section>}
    {req && !c && req.eligible && <IssueCert defaultName={user?.name ?? ""} />}
    {c && <>
      <div className="row no-print"><PrintButton /><Link className="btn s" href={`/certificado/${c.code}`}>Página pública de validação</Link></div>
      <CertificateView name={c.full_name} course={c.course} hours={Number(c.hours)} issuedAt={c.issued_at} completedAt={c.completed_at} code={c.code} url={`${origin}/certificado/${c.code}`} />
    </>}
    <p className="note no-print">Certificado privado de conclusão de curso livre. Não é diploma reconhecido pelo MEC, certificação profissional regulamentada nem licença para operar no mercado financeiro.</p>
  </>);
}
