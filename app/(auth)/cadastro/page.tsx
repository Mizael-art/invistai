import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { dict } from "@/lib/i18n/dictionary";
import { getSessionUser } from "@/services/session";
import { AuthHero } from "@/features/auth/AuthHero";
import { RegisterForm } from "@/features/auth/RegisterForm";

export const metadata: Metadata = { title: "Criar conta — TRADEON" };
export default async function CadastroPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = (await searchParams).ref, ref = (typeof q === "string" ? q : "").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 12);
  if (await getSessionUser()) redirect("/");
  const { lang, tr } = await getPrefs();
  return (<>
    <AuthHero />
    <div className="auth card"><RegisterForm initialRef={ref} labels={dict[lang] as unknown as Record<string, string>} /></div>
  </>);
}
