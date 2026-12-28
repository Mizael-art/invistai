import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Community, type Me } from "@/features/community/Community";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";

export const metadata: Metadata = { title: "Comunidade — TRADEON" };
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/, INV = /^[0-9a-f]{32}$/;
/** Comunidade: conversa global e grupos. */
export default async function Comunidade({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams, g = typeof sp.g === "string" && UUID.test(sp.g) ? sp.g : null, c = typeof sp.c === "string" && INV.test(sp.c) ? sp.c : null;
  if (!(await getSessionUser())) redirect(`/login?next=${encodeURIComponent(`/comunidade${c ? `?c=${c}` : g ? `?g=${g}` : ""}`)}`);
  const sb = await getSupabase(), { data, error } = sb ? await sb.rpc("community_me") : { data: null, error: true };
  return (<div className="cm-page"><div className="page-h cm-ph"><div><h1>Comunidade</h1><p className="mt" style={{ margin: "6px 0 0" }}>Converse, acompanhe as análises e compare seus resultados com amigos.</p></div></div>
    {error || !data ? <p className="note" role="alert">Não foi possível abrir a comunidade agora. Tente de novo em um minuto.</p> : <Community me={data as Me} vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} initial={g} invite={c} view={sp.v === "ranking" ? "rank" : sp.v === "pessoas" || sp.v === "amigos" ? "people" : "talk"} />}</div>);
}
