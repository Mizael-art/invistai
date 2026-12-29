import { after, NextResponse } from "next/server";
import { runVipAuto } from "@/services/vipAuto";
import { z } from "zod";
import { CallInput } from "@/lib/calls";
import { adminCtx, dbError } from "@/lib/adminApi";
import { callContract } from "@/lib/callView";
import { klines } from "@/lib/futures/server";
import { FOLGA } from "@/lib/moveStop";

export const maxDuration = 60;
const ID = /^[0-9a-f-]{36}$/i;
/** Edita uma call (rascunho ou ativa). */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await adminCtx(req); if ("res" in ctx) return ctx.res;
  const id = (await params).id; if (!ID.test(id)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const c = CallInput.safeParse(await req.json().catch(() => null)); if (!c.success) return NextResponse.json({ error: "invalid_call", issues: c.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, { status: 400 });
  const { error } = await ctx.sb.rpc("admin_update_call", { p_id: id, p: c.data }); if (error) return dbError(error);
  after(() => runVipAuto(45_000).catch(() => -1));
  return NextResponse.json({ ok: true });
}
const Action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("publish") }),
  z.object({ action: z.literal("tp"), tp: z.number().int().min(1).max(4), price: z.number().positive().optional() }),
  z.object({ action: z.literal("close"), reason: z.enum(["stop", "targets", "manual"]), exit: z.number().positive().optional(), fees: z.number().min(0).max(10).optional(), note: z.string().trim().max(1000).optional() }),
  z.object({ action: z.literal("stop"), stop: z.number().positive().finite() }),
  z.object({ action: z.literal("repost"), dry: z.boolean() }),
  z.object({ action: z.literal("cancel"), note: z.string().trim().max(1000).optional() }),
  z.object({ action: z.literal("note"), note: z.string().trim().min(1).max(1000) }),
]);
/** Ações sobre a call: publicar, registrar alvo, encerrar (stop/alvos/manual), cancelar, anotar. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await adminCtx(req); if ("res" in ctx) return ctx.res;
  const id = (await params).id; if (!ID.test(id)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const a = Action.safeParse(await req.json().catch(() => null)); if (!a.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const d = a.data; const sb = ctx.sb;
  if (d.action === "publish") { const { data: c } = await sb.from("vip_calls").select("symbol,source,source_ref").eq("id", id).maybeSingle(); if (c?.source) { const { data: o, error: e } = await sb.rpc("vip_source_get", { p_source: c.source, p_ref: c.source_ref, p_symbol: c.symbol }); if (e) return dbError(e); if (!(o as { open?: boolean } | null)?.open) return NextResponse.json({ error: "source_closed" }, { status: 409 }); } }
  if (d.action === "stop") {   // move o stop para todos; o preço é conferido aqui, na hora, e o resto no banco
    const { data: c } = await sb.from("vip_calls").select("symbol,market,direction").eq("id", id).maybeSingle(), s = c ? callContract(c as Parameters<typeof callContract>[0]) : null; if (!c || !s) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const k = await klines("linear", s, "1", 2).catch(() => []), now = k.at(-1)?.c; if (!now) return NextResponse.json({ error: "no_price" }, { status: 503 });
    if (c.direction === "long" ? d.stop > now * (1 - FOLGA) : d.stop < now * (1 + FOLGA)) return NextResponse.json({ error: "stop_near" }, { status: 409 });
    const { error: e } = await sb.rpc("admin_move_stop", { p_id: id, p_stop: d.stop }); if (e) return dbError(e);
    after(() => runVipAuto(45_000).catch(() => -1)); return NextResponse.json({ ok: true });
  }
  if (d.action === "repost") {   // tenta de novo só em quem ficou de fora; o banco confere se é administrador
    const { data: before, error: e } = await sb.rpc("admin_repost_call", { p_id: id, p_dry: d.dry }); if (e) return dbError(e); if (d.dry) return NextResponse.json({ before });
    await runVipAuto(45_000).catch(() => -1); const { data: now } = await sb.rpc("admin_repost_call", { p_id: id, p_dry: true }); return NextResponse.json({ before, after: now ?? undefined });
  }
  const { error } = d.action === "publish" ? await sb.rpc("admin_publish_call", { p_id: id })
    : d.action === "tp" ? await sb.rpc("admin_hit_target", { p_id: id, p_tp: d.tp, p_price: d.price ?? null })
    : d.action === "close" ? await sb.rpc("admin_close_call", { p_id: id, p_reason: d.reason, p_exit: d.exit ?? null, p_fees: d.fees ?? null, p_note: d.note ?? null })
    : d.action === "cancel" ? await sb.rpc("admin_cancel_call", { p_id: id, p_note: d.note ?? null })
    : await sb.rpc("admin_add_call_note", { p_id: id, p_note: d.note });
  if (error) return dbError(error);
  if (["publish", "close", "cancel"].includes(d.action)) after(() => runVipAuto(45_000).catch(() => -1));
  return NextResponse.json({ ok: true });
}
