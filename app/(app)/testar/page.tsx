import type { Metadata } from "next";
import Link from "next/link";
import { Tester, type Method } from "@/features/backtest/Tester";
export const metadata: Metadata = { title: "Teste no passado — TRADEON", description: "Veja quanto o bot, a IA 24h e a Claude teriam feito no período que você escolher, mês a mês, com as perdas." };
/** Backtest por período do bot, da IA 24h e da Claude. Público, só leitura. */
export default async function Testar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const m = String((await searchParams).m ?? "").split(","), picked = (["bot", "ia24", "claude"] as Method[]).filter((k) => m.includes(k)), initial: Method[] = picked.length ? picked : ["bot"];
  return (<>
    <div className="page-h"><div><h1>Teste no passado</h1><p className="mt" style={{ margin: "6px 0 0" }}>Escolha o bot, a IA 24h, a Claude ou junte mais de um. Depois, o período e o valor. Veja quanto teria dado, mês a mês.</p></div></div>
    <Tester initial={initial} />
    <p className="src">Quer calcular com um rendimento que você escolhe? Use a <Link href="/calculadora">calculadora de ganhos</Link>. Leia também o <Link href="/termos">aviso de risco</Link>.</p>
  </>);
}
