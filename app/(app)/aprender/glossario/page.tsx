import type { Metadata } from "next";
import { getGlossary } from "@/services/academy";
import { Crumbs } from "@/features/academy/ui";
import { GlossarySearch } from "@/features/academy/GlossarySearch";

export const metadata: Metadata = { title: "Glossário financeiro — TRADEON Academy" };
export const dynamic = "force-dynamic";
export default async function Glossary() {
  const items = await getGlossary();
  return (<>
    <Crumbs items={[["Academy", "/aprender"], ["Glossário", null]]} />
    <div className="page-h"><div><h1>Glossário financeiro</h1><p className="mt" style={{ margin: "6px 0 0" }}>Todos os termos técnicos usados nas aulas.</p></div></div>
    <GlossarySearch items={items} />
  </>);
}
