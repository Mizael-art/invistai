import type { Metadata } from "next";
import { Crumbs } from "@/features/academy/ui";
import { RiskCalc } from "@/features/academy/RiskCalc";
import { Simulator } from "@/features/academy/Simulator";

export const metadata: Metadata = { title: "Calculadora de risco e simulador — TRADEON Academy" };

export default function Tools() {
  return (<>
    <Crumbs items={[["Academy", "/aprender"], ["Ferramentas", null]]} />
    <div className="page-h"><div><h1>Calculadora de risco e simulador</h1><p className="mt" style={{ margin: "6px 0 0" }}>Ferramentas educacionais. Nada aqui envia ordens ou usa dinheiro real.</p></div></div>
    <RiskCalc />
    <Simulator />
  </>);
}
