"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CopyLog, type AutoLog } from "@/features/calls/VipAuto";

export interface ScalpConn { id: string; on: boolean; risk: number }
/** Liga o Scalp na conta demo. A conta real aparece travada, com o motivo. */
export function ScalpAuto({ demo, log, missing }: { demo: ScalpConn | null; log: AutoLog[]; missing: number }) {
  const router = useRouter(), [risk, setRisk] = useState(String(demo?.risk ?? 10)), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  async function set(on: boolean) {
    const n = Number(risk.replace(",", ".")); if (!demo || (on && !(n >= 1))) { setErr("Informe uma perda máxima de pelo menos 1 USDT."); return; }
    setBusy(true); setErr(null); const r = await fetch("/api/scalp-auto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: demo.id, on, ...(on ? { maxRiskUsd: n } : {}) }) }).catch(() => null); setBusy(false);
    if (!r?.ok) setErr("Não foi possível salvar agora. Tente de novo."); else router.refresh();
  }
  return (<section className="card va" data-testid="scalp-auto"><h2 className="cv-h">Copiar os robôs</h2>
    <div className="sc-ac"><div className="sc-a"><div><b>Conta demo</b><span className={`bd ${demo?.on ? "" : "v"}`} data-testid="sc-state">{demo?.on ? "Ligado" : "Desligado"}</span></div>
      {!demo ? <><p className="mt">Crie a conta demo para copiar com dinheiro fictício.</p><Link className="btn" href="/corretora">Criar conta demo</Link></> : <>
        <label className="af"><span>Perda máxima por trade (USDT)</span><input inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} data-testid="sc-risk" /></label>
        <div className="row">{demo.on ? <><button type="button" className="btn s" disabled={busy} onClick={() => set(true)}>Salvar</button><button type="button" className="btn s d" disabled={busy} onClick={() => set(false)} data-testid="sc-off">Desligar</button></> : <button type="button" className="btn" disabled={busy} onClick={() => set(true)} data-testid="sc-on">Ligar na demo</button>}</div></>}</div>
      <div className="sc-a off" data-testid="sc-real"><div><b>Conta real</b><span className="bd v">Travada</span></div><p className="mt">Abre depois de 100 trades ao vivo com lucro já descontada a taxa da corretora. {missing > 0 ? `Faltam ${missing} trades.` : "Os trades já foram feitos; falta o resultado com a taxa ficar positivo."}</p></div></div>
    {err && <p className="note" role="alert">{err}</p>}<CopyLog log={log} /></section>);
}
