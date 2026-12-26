"use client";
import { secureFetch } from "@/features/security/secureFetch";
import { useState } from "react";
import { useRouter } from "next/navigation";

const ERR: Record<string, string> = { trade_permission_required: "A chave não tem permissão de negociar futuros. Crie uma chave com negociação de contratos (sem saque) e reconecte.", invalid: "Informe uma perda máxima válida.", not_found: "Conexão não encontrada." };
/** Envio de ordens por conexão: desligado por padrão. A única configuração é a perda máxima por trade; ela vale para toda ordem e a IA não altera. */
export function TradingSettings({ id, env, canTrade, enabled: enabled0, maxRisk, demo = false }: { demo?: boolean; id: string; env: "live" | "testnet"; canTrade: boolean; enabled: boolean; maxRisk: number }) {
  const router = useRouter(); const [enabled, setEnabled] = useState(enabled0); const [risk, setRisk] = useState(maxRisk); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  async function save(on: boolean) {
    setBusy(true); setMsg(null);
    const r = await secureFetch(`/api/broker/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ trading: { enabled: on, maxRiskUsd: risk } }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setMsg({ ok: false, t: ERR[j.error] ?? "Não foi possível salvar agora." }); return; }
    setEnabled(on); setMsg({ ok: true, t: on && enabled ? "Perda máxima salva." : on ? "Envio de ordens ligado." : "Envio de ordens desligado." }); router.refresh();
  }
  return (<section className="card ts" data-testid="bk-trading" aria-labelledby="ts-h">
    <div className="row sp"><h2 className="cv-h" id="ts-h">Envio de ordens</h2>
      <div className="row" style={{ gap: 6 }}>{demo ? <span className="bd">Demo</span> : env === "testnet" ? <span className="bd">Testnet</span> : <span className="bd r">Conta real</span>}<span className={`bd ${enabled ? "" : "v"}`} data-testid="ts-state">{enabled ? "Ligado" : "Desligado"}</span></div></div>
    {!canTrade ? <p className="mt">Esta chave é somente leitura. Para enviar ordens pela TRADEON, crie na corretora uma chave com negociação de <b>contratos/futuros</b> (nunca com saque) e conecte de novo.</p> : <>
      <p className="mt">Nenhum trade passa da perda máxima abaixo.{demo ? " Esta é a conta demo: o saldo é fictício." : env === "live" ? " Esta é sua conta real: as ordens usam dinheiro de verdade." : ""}</p>
      <label className="af"><span>Perda máxima por trade (USDT)</span><input type="number" min={1} max={100000} step={1} value={risk} onChange={(e) => setRisk(+e.target.value)} data-testid="ts-risk" /></label>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        {enabled ? <><button type="button" className="btn s" disabled={busy || !(risk >= 1)} onClick={() => save(true)} data-testid="ts-save">Salvar</button><button type="button" className="btn s d" disabled={busy} onClick={() => save(false)} data-testid="ts-off">Desligar envio</button></>
          : <button type="button" className="btn" disabled={busy || !(risk >= 1)} onClick={() => save(true)} data-testid="ts-on">Ligar envio de ordens</button>}
      </div></>}
    {msg && <p className={msg.ok ? "src" : "note"} role={msg.ok ? "status" : "alert"} data-testid="ts-msg">{msg.t}</p>}
  </section>);
}
