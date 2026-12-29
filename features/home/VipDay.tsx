import Link from "next/link";
import { Coin } from "@/components/ui/Coin";
import { Icon } from "@/components/ui/Icon";
import { getPrefs } from "@/lib/i18n/server";
import { klines } from "@/lib/futures/server";
import { miniCandles } from "@/lib/home/day";
import { relTime } from "@/lib/format";
import { can } from "@/lib/plans";
import { getEntitlements } from "@/services/subscription";
import { isAdmin, listCalls } from "@/services/calls";
import { lv } from "@/features/calls/CallCard";

/** Velas de 1h do contrato da call. Se a corretora demorar ou falhar, a call aparece sem o gráfico. */
async function Mini({ symbol }: { symbol: string }) {
  const s = symbol.replace(/[^A-Z0-9]/gi, "").toUpperCase(); if (!/USDT$/.test(s)) return null;
  const c = await Promise.race([klines("linear", s, "60", 30).catch(() => []), new Promise<[]>((r) => setTimeout(() => r([]), 2500))]); const v = miniCandles(c, 360, 110); if (!v.length) return null;
  return (<svg className="vd-c" viewBox="0 0 360 110" preserveAspectRatio="none" role="img" aria-label={`${symbol} nas últimas 30 horas`}>{v.map((k) => <g key={k.x} className={k.up ? "u" : "d"}><path d={`M${k.x} ${k.t}V${k.b}`} vectorEffect="non-scaling-stroke" /><rect x={k.x - k.w / 2} y={k.y} width={k.w} height={k.h} /></g>)}</svg>);
}
/** Calls VIP em destaque no Início "Dia". O banco só entrega os níveis a quem tem o plano; sem plano, mostra o convite. */
export async function VipDay() {
  const { lang } = await getPrefs(); const ent = await getEntitlements().catch(() => null), ok = !!ent && (can(ent.plan, "calls") || (await isAdmin()));
  const all = ok ? await listCalls({ statuses: ["active"], limit: 20 }) : null, calls = all?.slice(0, 2) ?? [];
  const sub = !ok ? "Trades prontos da equipe, no plano MAX" : !all ? "Não foi possível ler as calls agora" : all.length ? `${all.length} ${all.length === 1 ? "ativa" : "ativas"} agora` : "Nenhuma ativa agora. Você é avisado quando sair uma.";
  return (<section className="vd" aria-label="Calls VIP" data-testid="home-vip"><div className="vd-h"><i><Icon name="vip" size={26} /></i><div><h2>Calls VIP</h2><p>{sub}</p></div><Link href={ok || (ent && can(ent.plan, "calls_history")) ? "/calls" : "/vip"} className="vd-b">{ok ? "Ver todas" : "Conhecer"}</Link></div>
    {calls.length ? <div className={`vd-l${calls.length === 1 ? " um" : ""}`}>{calls.map((c) => <Link key={c.id} href={`/calls/${c.id}`} data-testid="home-vip-call"><span className="vd-t"><Coin symbol={c.symbol} size={38} /><b>{c.symbol.replace(/\/?USDT$/, "")}</b><em className={c.direction}>{c.direction === "long" ? "Long" : "Short"}</em><time>{relTime(c.published_at ?? c.created_at, lang)}</time></span><Mini symbol={c.symbol} />
      <span className="vd-n"><span>Entrada<b>{lv(c.entry, lang)}</b></span><span className="s">Stop<b>{lv(c.trail ?? c.stop, lang)}</b></span><span className="a">{c.tp1 ? "Alvo 1" : "Alvo"}<b>{c.tp1 ? lv(c.tp1, lang) : "Livre"}</b></span></span></Link>)}</div>
      : <ol className="vd-e">{[["Entrada", "O preço para entrar", "candles"], ["Stop", "Onde sair se der errado", "shield"], ["Alvo", "Onde realizar o lucro", "target"]].map(([a, b, i]) => <li key={a}><i><Icon name={i} size={24} /></i><div><b>{a}</b><span>{b}</span></div></li>)}</ol>}</section>);
}
