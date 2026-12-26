import type { Metadata } from "next";
import Link from "next/link";
import { Calculator } from "@/features/calc/Calculator";
export const metadata: Metadata = { title: "Simule seus ganhos com VIP — TRADEON", description: "Simule quanto um valor pode virar com aporte mensal, mês a mês, incluindo meses de perda." };
export default function Calculadora() {
  return (<>
    <div className="page-h"><div><h1>Simule seus ganhos com VIP</h1><p className="mt" style={{ margin: "6px 0 0" }}>Coloque quanto tem, quanto vai pôr por mês e por quanto tempo. Veja o resultado mês a mês.</p></div></div>
    <Calculator />
    <p className="src">Quer testar com os trades do passado? Use o <Link href="/testar">Teste no passado</Link>.</p>
    <p className="src">Quer ver resultados de verdade, bons e ruins? Eles estão no <Link href="/desempenho">histórico da IA</Link>. Leia também o <Link href="/termos">aviso de risco</Link>.</p>
  </>);
}
