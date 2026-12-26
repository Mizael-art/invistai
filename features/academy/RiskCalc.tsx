"use client";
import { useState } from "react";
import { calcRisk } from "@/lib/academy/risk";
import { num } from "./client";

const f = (v: number, d = 2) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const fq = (v: number) => v.toLocaleString("pt-BR", { maximumSignificantDigits: 6 });

/** Calculadora didática de risco: capital, % de risco, entrada, stop, alvo, alavancagem e taxa. Nada é salvo nem enviado. */
export function RiskCalc({ compact = false }: { compact?: boolean }) {
  const [v, setV] = useState({ capital: "1000", riskPct: "1", entry: "100", stop: "97", target: "106", leverage: "5", feePct: "0.055" });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  const r = calcRisk({ capital: num(v.capital), riskPct: num(v.riskPct), entry: num(v.entry), stop: num(v.stop), target: num(v.target) || undefined, leverage: num(v.leverage), feePct: num(v.feePct) || 0 });
  const fields: [keyof typeof v, string, string][] = [["capital", "Capital disponível", "USDT"], ["riskPct", "Risco por operação", "%"], ["entry", "Preço de entrada", ""], ["stop", "Stop loss", ""], ["target", "Alvo (opcional)", ""], ["leverage", "Alavancagem", "×"], ["feePct", "Taxa por lado", "%"]];
  return (
    <section className={`card ac-calc ${compact ? "compact" : ""}`} aria-label="Calculadora de risco" data-testid="risk-calc">
      <div className="ac-calc-h"><b>Calculadora de risco</b><span className="bd v">Didática</span></div>
      <div className="ac-calc-in">{fields.map(([k, l, u]) => <label key={k} className="field"><span>{l}{u && <small className="src"> ({u})</small>}</span><input inputMode="decimal" value={v[k]} onChange={set(k)} /></label>)}</div>
      {!r ? <p className="note">Preencha capital, risco, entrada, stop e alavancagem (≥ 1) com valores válidos. Entrada e stop precisam ser diferentes.</p> : (
        <div className="ac-calc-out" aria-live="polite">
          <div><span className="src">Direção</span><b className={r.side === "long" ? "up" : "dn"}>{r.side === "long" ? "LONG (stop abaixo)" : "SHORT (stop acima)"}</b></div>
          <div><span className="src">Risco em dinheiro</span><b>{f(r.riskMoney)} USDT</b></div>
          <div><span className="src">Distância do stop</span><b>{fq(r.stopDist)} ({f(r.stopDistPct)}%)</b></div>
          <div><span className="src">Tamanho da posição</span><b>{fq(r.qty)}</b><small className="src">sem taxas: {fq(r.qtyNoFees)}</small></div>
          <div><span className="src">Valor nocional</span><b>{f(r.notional)} USDT</b><small className="src">alavancagem efetiva {f(r.effLeverage, 1)}×</small></div>
          <div><span className="src">Margem necessária</span><b>{f(r.margin)} USDT</b></div>
          <div><span className="src">Taxas estimadas (ida e volta)</span><b>{f(r.fees)} USDT</b></div>
          <div><span className="src">Relação risco/retorno</span><b>{r.rr === null ? "—" : r.rr <= 0 ? "alvo do lado errado" : `1 : ${f(r.rr)}`}</b>{r.targetMoney !== null && r.rr !== null && r.rr > 0 && <small className="src">no alvo ≈ +{f(r.targetMoney)} USDT (bruto)</small>}</div>
          <div><span className="src">Liquidação aproximada</span><b>{fq(r.liq)}</b><small className="src">{f(r.liqDistPct)}% da entrada</small></div>
        </div>)}
      {r && (r.liqBeforeStop || r.liqTooClose || r.marginExceeds || r.rr !== null && r.rr < 1.5 || num(v.riskPct) > 2) && (
        <ul className="ac-warn">
          {r.liqBeforeStop && <li>A liquidação vem ANTES do stop: reduza a alavancagem.</li>}
          {!r.liqBeforeStop && r.liqTooClose && <li>A liquidação está a menos de 2× a distância do stop: margem de segurança pequena.</li>}
          {r.marginExceeds && <li>A margem passa do capital informado.</li>}
          {r.rr !== null && r.rr > 0 && r.rr < 1.5 && <li>R:R abaixo de 1,5: avalie se a operação vale o risco.</li>}
          {num(v.riskPct) > 2 && <li>Risco acima de 2% por operação é alto para a maioria dos planos.</li>}
        </ul>)}
      <p className="src ac-calc-foot">Premissas: margem isolada, margem de manutenção de 0,5% e taxas informadas. Valores aproximados — a corretora mostra os números reais antes da confirmação. Ferramenta educacional.</p>
    </section>
  );
}
