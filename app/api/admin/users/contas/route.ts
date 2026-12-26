import { NextResponse } from "next/server";
import { z } from "zod";
import { adminCtx, dbError } from "@/lib/adminApi";
import { accountSnapshot, type Exchange } from "@/lib/broker";
import { decrypt, EX_NAME } from "@/services/broker";

export const runtime = "nodejs"; export const maxDuration = 60;
interface Row { user_id: string; id: string; exchange: Exchange; env: "live" | "testnet"; status: string; can_trade: boolean; trading_enabled: boolean; vip_auto: boolean; futures: boolean; max_risk: number; key_enc: string; secret_enc: string }
const slow = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
/** Contas conectadas dos usuários da página: calls automáticas, capital e trades abertos agora. Só administrador (o banco confere). Só leitura; as chaves nunca saem do servidor. */
export async function POST(req: Request) {
  const ctx = await adminCtx(req); if ("res" in ctx) return ctx.res; const secret = process.env.BILLING_DB_SECRET; if (!secret) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const b = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) }).strict().safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { data, error } = await ctx.sb.rpc("admin_user_accounts", { secret, p_users: b.data.ids }); if (error) return dbError(error);
  const rows = (data ?? []) as Row[], out: Record<string, unknown[]> = {}, q = [...rows];
  await Promise.all(Array.from({ length: 6 }, async () => { for (let r; (r = q.shift()); ) {
    const base = { id: r.id, name: EX_NAME[r.exchange], demo: r.exchange === "demo", testnet: r.env === "testnet", auto: r.vip_auto && r.trading_enabled, ready: r.status === "active" && r.can_trade && r.futures, trading: r.trading_enabled, maxRisk: Number(r.max_risk) }; let more: Record<string, unknown> = { error: r.status === "active" ? "Sem resposta da corretora" : "Chave inválida" };
    if (r.status === "active") try { const s = await slow(accountSnapshot(r.exchange, decrypt(r.user_id, r)), 12_000); if (s) more = { equity: s.equityUsd, available: s.availableUsd, positions: s.positions.filter((p) => p.market !== "Spot" && p.size > 0).map((p) => ({ symbol: p.symbol, side: p.side, size: p.size, entry: p.entry, mark: p.mark, pnl: p.pnl, leverage: p.leverage })) }; } catch { /* mostra sem resposta */ }
    (out[r.user_id] ??= []).push({ ...base, ...more }); } }));
  return NextResponse.json({ accounts: out }, { headers: { "cache-control": "no-store" } });
}
