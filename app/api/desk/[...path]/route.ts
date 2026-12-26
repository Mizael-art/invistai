import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements, aiQuota } from "@/services/subscription";
import { isAdmin, listCalls, getCall } from "@/services/calls";
import { listNotifications, unreadCount } from "@/services/notifications";
import { listFavorites } from "@/services/favorites";
import { listConversations } from "@/services/ai";
import { getFeed, ALL_CATEGORIES } from "@/services/news/feed";
import { NEWS_CATEGORIES } from "@/services/news/categories";
import { parseNotificationsParams } from "@/schemas/notifications";
import { can } from "@/lib/plans";
import { rateLimit } from "@/lib/rateLimit";
import type { NewsCategory } from "@/services/news/types";

export const dynamic = "force-dynamic";
const json = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });
const SIG_COLS = "id,symbol,display,side,setup,htf_trend,counter_trend,entry,stop,targets,rr,risk_pct,quality,evidence,confirm_at,created_at,expires_at,status,targets_hit,exit_price,last_price,checked_at,closed_at,vip_call_id";

/** Leituras em JSON para o TRADEON Radar (app de desktop). Mesma sessão/RLS/planos do site — nada novo é exposto:
 *  são as mesmas consultas das páginas /calls, /achador, /noticias, /notificacoes, /favoritos e /ia. */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const ent = await getEntitlements();
  if (!ent) return json({ error: "unauthorized" }, 401);
  if (!rateLimit(`desk:${ent.user.id}`, 240, 60_000)) return json({ error: "rate_limited" }, 429);
  const [what, id] = (await params).path;
  const q = new URL(req.url).searchParams;
  const lang: "pt" | "en" = q.get("lang") === "en" ? "en" : "pt";
  const admin = await isAdmin();
  const paid = can(ent.plan, "radar") || admin;   // o app do PC é do MAX

  switch (what) {
    case "me": {
      const [unread, quota] = await Promise.all([unreadCount(ent.user.id), aiQuota()]);
      return json({ email: ent.user.email, name: ent.user.name, plan: ent.plan, admin, unread, ai: quota,
        features: { calls: paid, finder: paid, radar: can(ent.plan, "radar") || admin, ai_unlimited: can(ent.plan, "ai_unlimited") } });
    }
    case "calls": {
      if (!paid) return json({ error: "plan_required", required: "max" }, 403);
      if (id) { const c = await getCall(id); return c ? json(c) : json({ error: "not_found" }, 404); }
      const tab = q.get("tab") === "historico" ? ["closed", "canceled"] : ["active"];
      const calls = await listCalls({ statuses: tab, limit: 100 });
      return calls ? json({ calls }) : json({ error: "unavailable" }, 503);
    }
    case "finder": {
      if (!paid) return json({ error: "plan_required", required: "max" }, 403);
      const sb = await getSupabase(); if (!sb) return json({ error: "unavailable" }, 503);
      const since30 = new Date(Date.now() - 30 * 864e5).toISOString();
      const [act, hist, run] = await Promise.all([
        sb.from("call_signals").select(SIG_COLS).eq("status", "active").order("created_at", { ascending: false }).limit(30),
        sb.from("call_signals").select(SIG_COLS).neq("status", "active").gte("created_at", since30).order("closed_at", { ascending: false }).limit(200),
        sb.from("finder_runs").select("ran_at,scanned,failed,found,tracked,error").order("ran_at", { ascending: false }).limit(1),
      ]);
      if (act.error) return json({ error: "unavailable" }, 503);
      return json({ active: act.data ?? [], closed: hist.data ?? [], last_run: run.data?.[0] ?? null });
    }
    case "news": {
      const cat = q.get("cat") ?? "all"; const page = Math.min(Math.max(Number(q.get("page")) || 1, 1), 20);
      const cats = cat === "all" ? ALL_CATEGORIES : NEWS_CATEGORIES.some((c) => c.key === cat) ? [cat as NewsCategory] : ALL_CATEGORIES;
      const r = await getFeed(cats, lang, page);
      return r.ok ? json({ ...r.data, categories: NEWS_CATEGORIES.map((c) => ({ key: c.key, label: c.label[lang] })) }) : json({ error: r.error }, 503);
    }
    case "notifications": {
      let p; try { p = parseNotificationsParams(Object.fromEntries(q)); } catch { return json({ error: "invalid" }, 400); }
      const r = await listNotifications(ent.user.id, p);
      return r.ok ? json({ rows: r.rows, total: r.total }) : json({ error: "unavailable" }, 503);
    }
    case "favorites": {
      const r = await listFavorites(ent.user.id);
      return r.ok ? json({ rows: r.rows }) : json({ error: "unavailable" }, 503);
    }
    case "conversations":
      return json({ conversations: await listConversations() });
    default:
      return json({ error: "not_found" }, 404);
  }
}
