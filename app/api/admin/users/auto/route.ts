import { NextResponse } from "next/server";
import { z } from "zod";
import { adminCtx, dbError } from "@/lib/adminApi";
import { safeNotify } from "@/services/notify";

/** Admin e calls automáticas de um usuário: liga na demo, desliga em qualquer conta e, na conta real, convida (quem liga é o dono da conta). */
export async function POST(req: Request) {
  const ctx = await adminCtx(req); if ("res" in ctx) return ctx.res;
  const b = z.object({ id: z.string().uuid(), on: z.boolean() }).strict().safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { data, error } = await ctx.sb.rpc("admin_vip_auto", { p_id: b.data.id, p_on: b.data.on });
  if (error) return /plan_required/.test(error.message) ? NextResponse.json({ error: "plan_required" }, { status: 400 }) : dbError(error);
  const r = data as { result: "on" | "off" | "invited"; user_id: string };
  if (r.result === "invited") await safeNotify(r.user_id, { kind: "vip_auto", category: "account", title: "Ligue as calls VIP automáticas", message: "Está tudo pronto na sua conta. Toque aqui, escolha a perda máxima e toque em Ligar.", target: "/calls" });
  else await safeNotify(r.user_id, { kind: "vip_auto", category: "account", title: r.result === "on" ? "Calls automáticas ligadas na sua conta demo" : "Calls automáticas desligadas", message: r.result === "on" ? "A equipe do TRADEON ligou para você testar. O dinheiro é fictício." : "A equipe do TRADEON desligou. Você pode ligar de novo na aba Calls VIP.", target: "/calls" });
  return NextResponse.json({ result: r.result });
}
