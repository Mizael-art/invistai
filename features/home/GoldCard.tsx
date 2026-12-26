import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";
import { getEntitlements } from "@/services/subscription";
import type { Lang } from "@/lib/format";

/** Cartão dourado do membro (estilo "conta exclusiva" da referência). Mostra o plano real do usuário; sem saldo ou custódia inventados. */
export async function GoldCard({ lang, name }: { lang: Lang; name: string | null }) {
  const ent = await getEntitlements().catch(() => null);
  const plan = ent?.plan ?? "free"; const vip = plan !== "free";
  const pt = lang === "pt";
  return (
    <Link href={vip ? "/calls" : "/vip"} className="gold" data-testid="gold-card" aria-label={vip ? (pt ? "Abrir Calls VIP" : "Open VIP Calls") : (pt ? "Conhecer o VIP" : "Discover VIP")}>
      <div className="gold-top"><span className="gold-brand"><LogoMark size={20} />TRADEON</span>
        <span className="gold-st">{vip ? `● ${plan.toUpperCase()}` : (pt ? "● CONHEÇA O VIP" : "● DISCOVER VIP")}</span></div>
      <div><span className="gold-k">{pt ? "Conta exclusiva" : "Exclusive account"}</span><b className="gold-n">{name ?? "—"}</b></div>
      <div className="gold-bot"><div><span className="gold-k">{pt ? "Acesso" : "Access"}</span><span>{plan === "max" ? "Calls VIP · IA 24h · Radar" : vip ? (pt ? "Calls VIP · Corretora · IA" : "VIP Calls · Exchange · AI") : (pt ? "Calls VIP, corretora e IA nos planos Pro e Max" : "VIP Calls, exchange and AI on Pro and Max")}</span></div>
        <span className="gold-wm">TRADE<i>ON</i></span></div>
    </Link>
  );
}
