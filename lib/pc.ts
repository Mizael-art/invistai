import { cookies, headers } from "next/headers";
import { inPcApp, pcVersion } from "./desktop";
/** A página está aberta no app de PC? O terminal profissional só existe lá; o site continua como sempre.
 *  Em desenvolvimento, o cookie iv_pc=1 liga o modo para testar no navegador. */
export async function getPc(): Promise<{ on: boolean; version: string | null }> {
  const ua = (await headers()).get("user-agent") ?? ""; if (inPcApp(ua)) return { on: true, version: pcVersion(ua) };
  return { on: process.env.NODE_ENV !== "production" && (await cookies()).get("iv_pc")?.value === "1", version: null };
}
