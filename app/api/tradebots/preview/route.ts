import { NextResponse } from "next/server";
import { getEntitlements } from "@/services/subscription";
import { creds, loadSnapshot } from "@/services/broker";
import { botEx } from "@/services/tradebots";
export const runtime = "nodejs";
export const maxDuration = 20;
/** Dados para montar um robô: preço de marcação, regras do contrato, limite de alavancagem e saldo disponível. Só leitura. */
export async function GET(req: Request) {
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const u = new URL(req.url); const conn = u.searchParams.get("conn") ?? ""; const symbols = (u.searchParams.get("s") ?? "").split(",").filter((s) => /^[A-Z0-9]{2,20}USDT$/.test(s)).slice(0, 5);
  if (!/^[0-9a-f-]{36}$/i.test(conn) || !symbols.length) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const cr = await creds(ent.user.id, conn); if (!cr.ok) return NextResponse.json({ error: cr.code }, { status: 404 });
  const ex = botEx(cr.data.row.exchange, cr.data.c);
  try {
    const items = await Promise.all(symbols.map(async (s) => ({ symbol: s, mark: await ex.mark(s), rules: await ex.rules(s) })));
    const snap = await loadSnapshot(ent.user.id, conn);
    return NextResponse.json({ items, available: snap.ok ? snap.data.availableUsd : null, maxLeverage: cr.data.row.max_leverage, tradingEnabled: cr.data.row.trading_enabled, exchange: cr.data.row.exchange, env: cr.data.row.env }, { headers: { "cache-control": "no-store" } });
  } catch { return NextResponse.json({ error: "unavailable" }, { status: 503 }); }
}
