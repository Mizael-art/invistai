import type { Metadata } from "next";
import { getSupabase } from "@/lib/supabase/server";
import { AcademyAdmin } from "@/features/academy/admin/AcademyAdmin";

export const metadata: Metadata = { title: "Admin · Academy — TRADEON" };
export const dynamic = "force-dynamic";

/** Painel da Academy. O layout /admin já exige administrador; o banco revalida em cada função admin_academy_*. */
export default async function AdminAcademy() {
  const sb = await getSupabase(); if (!sb) return <p className="note">Indisponível.</p>;
  const [ov, mods, les, certs, labs] = await Promise.all([
    sb.rpc("admin_academy_overview"),
    sb.from("academy_modules").select("id,slug,position,code,title,status,required,pass_pct,exam_size,level,subtitle,description,objectives,completion_rule").order("position"),
    sb.from("academy_lessons").select("id,module_id,slug,position,title,status,est_minutes,required").order("position"),
    sb.rpc("admin_academy_certificates", { p_limit: 200 }),
    sb.from("academy_lab_challenges").select("id,title,category,difficulty,status").order("position"),
  ]);
  if (ov.error) return <p className="note" role="alert">Não foi possível carregar a Academy (verifique se as migrações 19 e 20 foram aplicadas).</p>;
  return <AcademyAdmin overview={ov.data as Record<string, unknown>} modules={(mods.data ?? []) as never[]} lessons={(les.data ?? []) as never[]} certificates={(certs.data ?? []) as never[]} labs={(labs.data ?? []) as never[]} />;
}
