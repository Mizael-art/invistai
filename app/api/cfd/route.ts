import { NextResponse } from "next/server";
import { z } from "zod";
import { demoMutate } from "@/lib/broker/demo";
import { cfdOf, cfdSave, type DState, type Marks } from "@/lib/demo/engine";
import { amend, close, plan, quote, submit } from "@/lib/cfd/engine";
import { cfdBroker, cfdSettings, markKey, MARKET_IDS, newCfd, openCount, SRC } from "@/lib/cfd/shared";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { activeAccount, demoKey } from "@/services/broker";
import { isAdmin } from "@/services/calls";
import { getEntitlements } from "@/services/subscription";
export const runtime = "nodejs";
/** CFD e Forex na conta DEMO em uso: o mesmo saldo da cripto. Não existe caminho daqui para corretora: a escolha da corretora só muda as taxas da simulação. */
const market = z.enum(MARKET_IDS), px = z.number().finite().positive().max(1e7), id = z.string().min(4).max(60);
const Op = z.discriminatedUnion("op", [
  z.object({ op: z.literal("broker"), broker: z.enum(["tradovate", "fpmarkets", "exness"]) }).strict(), z.object({ op: z.literal("risk"), risk: z.number().min(0.1).max(100) }).strict(),
  z.object({ op: z.literal("open"), market, side: z.enum(["long", "short"]), qty: z.number().positive().max(1e5), sl: px, tp: px.nullable(), at: px.nullable().optional(), type: z.enum(["limit", "stop"]).optional() }).strict(),
  z.object({ op: z.literal("close"), market, id }).strict(), z.object({ op: z.literal("cancel"), market, id }).strict(), z.object({ op: z.literal("amend"), market, id, sl: px.nullable().optional(), tp: px.nullable().optional(), price: px.optional() }).strict(),
]);
const who = async () => { const ent = await getEntitlements(); if (!ent) return null; const a = await activeAccount(ent.plan, await isAdmin()); return { uid: ent.user.id, demo: a.demo, real: a.mode === "real" }; };
const REAL = () => NextResponse.json({ error: "real_mode", message: "CFD/Forex funciona só na conta demo. Troque para uma conta demo." }, { status: 409 });
const view = (st: DState, marks: Marks, label: string) => { st.cfd ??= newCfd(); return { accounts: Object.fromEntries(MARKET_IDS.map((m) => [m, cfdOf(st, marks, m)])), mids: Object.fromEntries(MARKET_IDS.map((m) => [m, marks[markKey(m)] ?? null])), broker: st.cfd.broker, risk: st.cfd.risk, open: openCount(st.cfd), label }; };
export async function GET() {
  const w = await who(); if (!w) return NextResponse.json({ error: "unauthorized" }, { status: 401 }); if (!w.demo) return NextResponse.json({ error: "no_demo" }, { status: 404 }); if (w.real) return REAL(); if (!rateLimit(`nq:${w.uid}`, 60, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  try { const r = await demoMutate(demoKey(w.uid, w.demo), null); return NextResponse.json(view(r.st, r.marks, w.demo.label), { headers: { "cache-control": "no-store" } }); } catch { return NextResponse.json({ error: "unavailable", message: "Não consegui ler a conta demo agora." }, { status: 503 }); }
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 }); const w = await who(); if (!w) return NextResponse.json({ error: "unauthorized" }, { status: 401 }); if (!w.demo) return NextResponse.json({ error: "no_demo", message: "Crie uma conta demo primeiro." }, { status: 404 }); if (w.real) return REAL();
  if (!rateLimit(`nqo:${w.uid}`, 60, 60_000)) return NextResponse.json({ error: "rate_limited", message: "Muitas ações seguidas. Espere alguns segundos." }, { status: 429 }); const b = Op.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid", message: "Confira os valores." }, { status: 400 }); const o = b.data;
  try {
    const r = await demoMutate(demoKey(w.uid, w.demo), (st, marks): string | null => {
      const n = (st.cfd ??= newCfd());
      if (o.op === "broker") { if (n.broker === o.broker) return null; if (openCount(n)) return "Feche as posições e ordens de CFD/Forex antes de trocar de corretora."; n.broker = o.broker; return null; }
      if (o.op === "risk") { n.risk = o.risk; return null; } if (!n.broker) return "Escolha a corretora para calcular as taxas."; const k = o.market, mid = marks[markKey(k)]; if (!mid) return "Sem preço desse mercado agora. Tente de novo.";
      const br = cfdBroker(n, k), s = cfdSettings(n, k), q = quote(br, s, mid, Date.now()), a = cfdOf(st, marks, k);
      if (o.op === "open") { const rq = { side: o.side, qty: o.qty, sl: o.sl, tp: o.tp, at: o.at ?? null, type: o.at ? (o.type ?? "limit") : undefined }; if (openCount(n) >= 20) return "O limite é de 20 posições e ordens."; const p = plan(a, br, s, q, rq); if (!p.ok) return p.blocks[0]; cfdSave(st, k, submit(a, br, s, q, rq, SRC(k)).account); return null; }
      if (o.op === "close") { if (!a.positions.some((p) => p.id === o.id)) return "Essa posição já foi fechada."; cfdSave(st, k, close(a, br, s, q, o.id, "Fechada por você", { source: SRC(k) })); return null; }
      if (o.op === "cancel") { cfdSave(st, k, { ...a, orders: a.orders.filter((x) => x.id !== o.id) }); return null; }
      const x = amend(a, br, s, q, o.id, { sl: o.sl, tp: o.tp, price: o.price }); if (!x.error) cfdSave(st, k, x.account); return x.error;
    });
    return NextResponse.json({ ...view(r.st, r.marks, w.demo.label), ...(r.out ? { message: r.out } : {}) }, { status: r.out ? 422 : 200 });
  } catch { return NextResponse.json({ error: "unavailable", message: "Não consegui gravar na conta demo agora. Nada foi aberto." }, { status: 503 }); }
}
