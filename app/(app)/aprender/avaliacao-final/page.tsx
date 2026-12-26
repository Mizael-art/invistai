import type { Metadata } from "next";
import Link from "next/link";
import { getRequirements } from "@/services/academy";
import { getSessionUser } from "@/services/session";
import { Crumbs, Disclaimer } from "@/features/academy/ui";
import { Quiz } from "@/features/academy/Quiz";

export const metadata: Metadata = { title: "Avaliação geral — TRADEON Academy" };
export const dynamic = "force-dynamic";

export default async function FinalExam() {
  const user = await getSessionUser(); const req = user ? await getRequirements() : null;
  const ready = !!req && req.lessons_done >= req.lessons_required && req.modules_passed >= req.modules_required;
  return (<>
    <Crumbs items={[["Academy", "/aprender"], ["Avaliação geral", null]]} />
    <div className="page-h"><div><h1>Avaliação geral</h1><p className="mt" style={{ margin: "6px 0 0" }}>30 questões sorteadas de todos os módulos obrigatórios. Aprovação com 70% ou mais. Pode refazer.</p></div></div>
    {req && !ready && <section className="card"><h2 className="cv-h">Antes da avaliação geral</h2><ul className="ac-ul">
      <li>Aulas obrigatórias: <b>{req.lessons_done} de {req.lessons_required}</b></li>
      <li>Módulos aprovados: <b>{req.modules_passed} de {req.modules_required}</b></li></ul>
      <Link className="btn s" href="/aprender">Voltar à trilha</Link></section>}
    <Quiz scope="final" refId={null} title="Avaliação geral" logged={!!user} intro="A avaliação só abre depois de concluir todas as aulas obrigatórias e ser aprovado em todos os módulos obrigatórios." />
    <p className="src">Depois de aprovado, conclua o Trading Lab (média ≥ 60%) e emita seu <Link href="/aprender/certificado">certificado</Link>.</p>
    <Disclaimer />
  </>);
}
