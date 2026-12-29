import Link from "next/link";
import { CallForm } from "@/features/admin/CallForm";
import { isMethod } from "@/lib/tradeBox";
import { QuickCall } from "@/features/admin/QuickCall";
export default async function NovaCall({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams; const manual = sp.modo === "manual"; const s = typeof sp.s === "string" && /^[A-Z0-9]{2,30}USDT$/.test(sp.s) ? sp.s : "BTCUSDT", n = (k: string) => { const v = Number(sp[k]); return Number.isFinite(v) && v > 0 ? v : null; };
  return (<><div className="page-h"><div><Link href="/admin/calls" className="src">← Calls</Link><h1 style={{ marginTop: 6 }}>Nova call</h1></div>{manual && <Link href="/admin/calls/nova" className="btn s sm">Usar o gráfico</Link>}</div>{manual ? <CallForm /> : <QuickCall initial={s} from={{ stop: n("sl"), tp: n("tp"), lev: n("lev"), source: typeof sp.m === "string" && isMethod(sp.m) && sp.m !== "vip" && typeof sp.ref === "string" && /^[0-9a-f-]{1,64}$/i.test(sp.ref) ? { m: sp.m, ref: sp.ref } : null }} />}</>);
}
