import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { PC_SETUP } from "@/lib/desktop";
import { getPc } from "@/lib/pc";
/** Módulos do terminal profissional só abrem no app de PC. No site, a mesma página explica e oferece o download. */
export async function PcOnly({ name, children, alt }: { name: string; children: React.ReactNode; alt?: { href: string; n: string } }) {
  if ((await getPc()).on) return <>{children}</>;
  return <section className="card" style={{ display: "grid", gap: 14, justifyItems: "start", padding: "32px 26px" }} data-testid="pc-only"><Icon name="monitor" size={30} /><h1 style={{ margin: 0 }}>{name}: só no TRADEON para PC</h1><p className="mt" style={{ margin: 0, maxWidth: "60ch" }}>O terminal profissional é um app para Windows, com a sua mesma conta: gráfico com desenhos e replay, scanner de padrões, criador e teste de estratégias e IA que marca o gráfico.</p><div className="row"><a className="btn" href={PC_SETUP}><Icon name="monitor" size={18} />Baixar para Windows</a><Link className="btn s" href={alt?.href ?? "/trade"}>{alt?.n ?? "Abrir o gráfico do site"}</Link></div></section>;
}
