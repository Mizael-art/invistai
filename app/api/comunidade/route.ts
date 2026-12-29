import { after, NextResponse } from "next/server";
import { z } from "zod";
import { checkText, cleanShot, notice } from "@/lib/community";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { safeNotify } from "@/services/notify";
import { getSessionUser } from "@/services/session";

export const runtime = "nodejs"; export const maxDuration = 30;
const nick = z.string().regex(/^[A-Za-z0-9_.]{3,20}$/), id = z.string().uuid(), msg = z.number().int().positive(), no = { headers: { "cache-control": "no-store" } };
const Body = z.discriminatedUnion("do", [
  z.object({ do: z.literal("welcome"), open: z.boolean() }).strict(), z.object({ do: z.literal("create"), name: z.string().max(80), about: z.string().max(200), open: z.boolean() }).strict(), z.object({ do: z.literal("enter"), room: id.optional(), invite: z.string().max(40).optional() }).strict(),
  z.object({ do: z.literal("leave"), room: id }).strict(), z.object({ do: z.literal("send"), room: id, text: z.string().max(3000), reply: msg.nullable().optional(), img: z.string().min(300).max(810_000).regex(/^[A-Za-z0-9+/]+={0,2}$/).nullable().optional() }).strict(), z.object({ do: z.literal("friend_code"), code: z.string().max(20) }).strict(), z.object({ do: z.literal("delete"), id: msg }).strict(), z.object({ do: z.literal("report"), id: msg, reason: z.enum(["golpe", "ofensa", "spam", "outro"]) }).strict(),
  z.object({ do: z.literal("block"), id: msg }).strict(), z.object({ do: z.literal("unblock") }).strict(), z.object({ do: z.literal("notify"), room: id, mode: z.enum(["all", "mentions", "none"]) }).strict(), z.object({ do: z.literal("kick"), id: msg }).strict(), z.object({ do: z.literal("ban"), id: msg, days: z.number().int().min(0).max(3650) }).strict(), z.object({ do: z.literal("day") }).strict(), z.object({ do: z.literal("friend"), nick, act: z.enum(["add", "remove"]) }).strict(), z.object({ do: z.literal("profile"), bio: z.string().max(400), closed: z.boolean() }).strict(), z.object({ do: z.literal("report_person"), nick, reason: z.enum(["golpe", "ofensa", "spam", "outro"]) }).strict(), z.object({ do: z.literal("review_person"), nick, ok: z.boolean() }).strict(), z.object({ do: z.literal("review"), id: msg, ok: z.boolean() }).strict()]);
const KNOWN = ["no_nick", "banned", "bad_name", "too_many_friends", "too_many_photos", "too_many", "not_found", "removed", "full", "slow_down", "repeated", "read_only", "invalid"];
const fail = (m: string) => { const e = KNOWN.find((k) => m.includes(k)) ?? "unavailable"; return NextResponse.json({ error: e }, { status: e === "unavailable" ? 503 : e === "not_found" ? 404 : e === "banned" || e === "removed" || e === "read_only" ? 403 : 400 }); };

/** Lista de conversas (sem `room`) ou mensagens de uma sala. O banco confere quem participa. */
export async function GET(req: Request) {
  const me = await getSessionUser(); if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 }); if (!rateLimit(`cm:get:${me.id}`, 90, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 }); const q = new URL(req.url).searchParams, room = q.get("room"), num = (k: string) => { const v = Number(q.get(k)); return Number.isInteger(v) && v > 0 ? v : null; };
  const one = async (f: string, a: object) => { const { data, error } = await sb.rpc(f, a); return error ? fail(error.message) : NextResponse.json(data, no); };
  const who = q.get("profile"); if (who !== null) return nick.safeParse(who).success ? one("community_profile", { p_nick: who }) : NextResponse.json({ error: "not_found" }, { status: 404 });
  if (q.has("search")) return one("community_search", { p_q: (q.get("search") ?? "").slice(0, 40) }); if (q.has("rank")) return one(q.has("best") ? "community_best" : "community_rank", { p_source: q.get("rank") === "demo" ? "demo" : "real", p_days: { "1": 1, "7": 7, "30": 30 }[q.get("days") ?? ""] ?? 36500 });
  if (q.has("friends")) return one("community_friends", { p_source: q.get("friends") === "demo" ? "demo" : "real", p_days: { "7": 7, "30": 30 }[q.get("days") ?? ""] ?? 36500 });
  if (q.has("code")) { const { data, error } = await sb.rpc("community_code"); return error ? fail(error.message) : NextResponse.json({ code: data }, no); }
  if (q.has("people")) return one("community_people_queue", {});
  if (q.get("queue")) { const { data, error } = await sb.rpc("community_queue"); return error ? fail(error.message) : NextResponse.json({ queue: data }, no); }
  if (!room) { const { data, error } = await sb.rpc("community_rooms"); return error ? fail(error.message) : NextResponse.json(data, no); }
  if (!id.safeParse(room).success) return NextResponse.json({ error: "invalid" }, { status: 400 }); const { data, error } = await sb.rpc("community_read", { p_room: room, p_after: num("after"), p_before: num("before") }); return error ? fail(error.message) : NextResponse.json(data, no);
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 }); const me = await getSessionUser(); if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const p = Body.safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: "invalid" }, { status: 400 }); if (!rateLimit(`cm:post:${me.id}`, 30, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = await getSupabase(), b = p.data; if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 }); const run = async (f: string, a: object = {}) => { const { data, error } = await sb.rpc(f, a); return error ? fail(error.message) : NextResponse.json({ ok: true, id: data ?? null }, no); };
  switch (b.do) {
    case "welcome": return run("community_welcome", { p_open: b.open });
    case "create": { for (const t of [b.name, b.about]) if (t.trim()) { const c = checkText(t); if (!c.ok) return NextResponse.json({ error: c.error }, { status: 400 }); } return run("community_create", { p_name: b.name, p_about: b.about, p_public: b.open }); }
    case "enter": return run("community_enter", { p_room: b.room ?? null, p_invite: b.invite ?? null });
    case "leave": return run("community_leave", { p_room: b.room }); case "delete": return run("community_delete", { p_id: b.id }); case "report": return run("community_report", { p_id: b.id, p_reason: b.reason }); case "block": return run("community_block", { p_id: b.id }); case "unblock": return run("community_unblock_all");
    case "day": return run("community_day"); case "friend": return run("community_friend", { p_nick: b.nick, p_act: b.act }); case "report_person": return run("community_report_person", { p_nick: b.nick, p_reason: b.reason }); case "review_person": return run("community_review_person", { p_nick: b.nick, p_ok: b.ok });
    case "profile": { const secret = process.env.BILLING_DB_SECRET; if (b.bio.trim()) { const c = checkText(b.bio); if (!c.ok) return NextResponse.json({ error: c.error }, { status: 400 }); } return secret ? run("community_profile_set", { secret, p_bio: b.bio, p_private: b.closed }) : NextResponse.json({ error: "unavailable" }, { status: 503 }); }
    case "friend_code": { const { data, error } = await sb.rpc("community_friend_code", { p_code: b.code }); if (error) return fail(error.message); const d = data as { error?: string; state?: string; name?: string }; return d.error ? NextResponse.json({ error: d.error }, { status: 400 }) : NextResponse.json({ ok: true, id: d.state, name: d.name }, no); }
    case "notify": return run("community_notify", { p_room: b.room, p_mode: b.mode }); case "kick": return run("community_kick", { p_id: b.id }); case "ban": return run("community_ban", { p_id: b.id, p_days: b.days }); case "review": return run("community_review", { p_id: b.id, p_ok: b.ok });
    case "send": {
      const secret = process.env.BILLING_DB_SECRET, raw = b.img ? cleanShot(new Uint8Array(Buffer.from(b.img, "base64"))) : null; if (b.img && !raw) return NextResponse.json({ error: "bad_photo" }, { status: 400 }); if (raw && !rateLimit(`cm:img:${me.id}`, 20, 3_600_000)) return NextResponse.json({ error: "too_many_photos" }, { status: 429 }); const c = raw && !b.text.trim() ? { ok: true as const, text: "" } : checkText(b.text, 2400); if (!c.ok) return NextResponse.json({ error: c.error }, { status: 400 }); if (!secret) return NextResponse.json({ error: "unavailable" }, { status: 503 });
      const { data, error } = await sb.rpc("community_send", { secret, p_room: b.room, p_body: c.text, p_reply: b.reply ?? null, p_img: raw ? Buffer.from(raw).toString("base64") : null }); if (error || !data) return fail(error?.message ?? ""); const d = data as { id: number; nick: string; room: string; notify: { user: string; kind: "reply" | "mention" | "new" }[] };
      // os avisos saem depois da resposta, para a mensagem aparecer na hora
      after(async () => { const q = [...d.notify]; await Promise.all(Array.from({ length: 8 }, async () => { for (let x; (x = q.shift()); ) await safeNotify(x.user, { kind: `community_${x.kind}`, category: "account", ...notice(x.kind, d.nick, d.room, c.text || "mandou uma foto"), target: `/comunidade?g=${b.room}`, tag: `cm:${b.room}` }); })); });
      return NextResponse.json({ ok: true, id: d.id }, no);
    }
  }
}
