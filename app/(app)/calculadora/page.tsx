import type { Metadata } from "next";
import Link from "next/link";
import { Calculator } from "@/features/calc/Calculator";
export const metadata: Metadata = { title: "Calculadora — TRADEON", description: "Veja como um valor muda mês a mês com a porcentagem que você escolher, incluindo meses de perda." };
export default function Calculadora() {
  return (<>
    <div className="page-h"><div><h1>Calculadora</h1><p className="mt" style={{ margin: "6px 0 0" }}>Coloque quanto tem, quanto vai pôr por mês e por quanto tempo. A porcentagem é uma hipótese sua, não uma previsão.</p></div></div>
    <Calculator />
    <p className="src">Quer testar com os trades do passado? Use o <Link href="/testar">Teste no passado</Link>.</p>
    <p className="src">Quer ver resultados de verdade, bons e ruins? Eles estão no <Link href="/desempenho/ia">histórico da IA</Link>. Leia também o <Link href="/termos">aviso de risco</Link>.</p>
  </>);
}
