"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CopyLog, type AutoLog } from "@/features/calls/VipAuto";

export interface ScalpConn { id: string; on: boolean; risk: number }
/** Liga o Scalp na conta demo. A conta real aparece travada, com o motivo. */
export function ScalpAuto({ demo, log }: { demo: ScalpConn | null; log: AutoLog[] }) {
  const router = useRouter(), [risk, setRisk] = useState(String(demo?.risk || 10)), [live, setLive] = useState(!!demo?.on), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  useEffect(() => setLive(!!demo?.on), [demo?.on]);   // o servidor manda; o clique só adianta o que ele já confirmou
  async function set(on: boolean) {
    const n = Number(risk.replace(",", ".")); if (!demo || (on && !(n >= 1))) { setErr("Informe uma perda máxima de pelo menos 1 USDT."); return; }
    setBusy(true); setErr(null); const r = await fetch("/api/scalp-auto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: demo.id, on, ...(on ? { maxRiskUsd: n } : {}) }) }).catch(() => null); setBusy(false);
    if (!r?.ok) setErr("Não foi possível salvar agora. Tente de novo."); else { setLive(on); router.refresh(); }
  }
  return (<section className="card va" data-testid="scalp-auto"><h2 className="cv-h">Copiar o robô</h2>
    <div className="sc-ac"><div className="sc-a"><div><b>Conta demo</b><span className={`bd ${live ? "" : "v"}`} data-testid="sc-state">{live ? "Ligado" : "Desligado"}</span></div>
      {!demo ? <><p className="mt">Crie a conta demo para copiar com dinheiro fictício.</p><Link className="btn" href="/corretora">Criar conta demo</Link></> : <>
        <label className="af"><span>Perda máxima por trade (USDT)</span><input inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} data-testid="sc-risk" /></label>
        <div className="row">{live ? <><button type="button" className="btn s" disabled={busy} onClick={() => set(true)}>Salvar</button><button type="button" className="btn s d" disabled={busy} onClick={() => set(false)} data-testid="sc-off">Desligar</button></> : <button type="button" className="btn" disabled={busy} onClick={() => set(true)} data-testid="sc-on">Ligar na demo</button>}</div></>}</div>
      <div className="sc-a off" data-testid="sc-real"><div><b>Conta real</b><span className="bd v">Travada</span></div><p className="mt">Só abre se o robô der lucro ao vivo já descontada a taxa da corretora. Nos testes, essa taxa consumiu quase todo o ganho.</p></div></div>
    {err && <p className="note" role="alert">{err}</p>}<CopyLog log={log} /></section>);
}
