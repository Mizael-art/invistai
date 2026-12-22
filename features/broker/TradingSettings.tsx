"use client";
import { secureFetch } from "@/features/security/secureFetch";
import { useState } from "react";
import { useRouter } from "next/navigation";

const ERR: Record<string, string> = { confirm_required: "Digite ENVIAR ORDENS para confirmar.", trade_permission_required: "A chave não tem permissão de negociar futuros. Crie uma chave com negociação de contratos (sem saque) e reconecte.", invalid: "Valores inválidos.", not_found: "Conexão não encontrada." };
/** Envio de ordens por conexão: desligado por padrão. Ligar exige digitar a confirmação. Limites valem para toda ordem (site e Radar) e a IA não os altera. */
export function TradingSettings({ id, env, canTrade, enabled: enabled0, maxRisk, maxOrders, maxLev, demo = false }: { demo?: boolean; id: string; env: "live" | "testnet"; canTrade: boolean; enabled: boolean; maxRisk: number; maxOrders: number; maxLev: number }) {
  const router = useRouter(); const [enabled, setEnabled] = useState(enabled0); const [risk, setRisk] = useState(maxRisk); const [orders, setOrders] = useState(maxOrders); const [lev, setLev] = useState(maxLev);
  const [confirm, setConfirm] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  async function save(on: boolean) {
    setBusy(true); setMsg(null);
    const r = await secureFetch(`/api/broker/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ trading: { enabled: on, confirm: on ? confirm.trim().toUpperCase() : undefined, maxRiskUsd: risk, maxOrdersDay: orders, maxLeverage: lev } }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setMsg({ ok: false, t: ERR[j.error] ?? "Não foi possível salvar agora." }); return; }
    setConfirm(""); setEnabled(on); setMsg({ ok: true, t: on ? "Envio de ordens ligado." : enabled ? "Envio de ordens desligado." : "Limites salvos." }); router.refresh();
  }
  return (<section className="card ts" data-testid="bk-trading" aria-labelledby="ts-h">
    <div className="row sp"><h2 className="cv-h" id="ts-h">Envio de ordens</h2>
      <div className="row" style={{ gap: 6 }}>{demo ? <span className="bd">Demo</span> : env === "testnet" ? <span className="bd">Testnet</span> : <span className="bd r">Conta real</span>}<span className={`bd ${enabled ? "" : "v"}`} data-testid="ts-state">{enabled ? "Ligado" : "Desligado"}</span></div></div>
    {!canTrade ? <p className="mt">Esta chave é somente leitura. Para enviar ordens pela TRADEON, crie na corretora uma chave com negociação de <b>contratos/futuros</b> (nunca com saque) e conecte de novo.</p> : <>
      <p className="mt">Com o envio ligado, o botão <b>Enviar ordem</b> aparece na confirmação do trade (site e Radar). Toda ordem sai com stop-loss obrigatório, só depois do seu clique, e é recusada se passar dos limites abaixo.{demo ? " Esta é a conta demo: o saldo é fictício." : env === "live" ? " Esta é sua conta REAL: as ordens usam dinheiro de verdade." : ""}</p>
      <div className="ts-g">
        <label className="af"><span>Perda máxima por ordem (USDT)</span><input type="number" min={1} max={100000} step={1} value={risk} onChange={(e) => setRisk(+e.target.value)} data-testid="ts-risk" /></label>
        <label className="af"><span>Ordens por dia</span><input type="number" min={1} max={200} step={1} value={orders} onChange={(e) => setOrders(Math.round(+e.target.value))} data-testid="ts-orders" /></label>
        <label className="af"><span>Alavancagem máxima</span><input type="number" min={1} max={50} step={1} value={lev} onChange={(e) => setLev(Math.round(+e.target.value))} data-testid="ts-lev" /></label>
      </div>
      {!enabled && <label className="af"><span>Para ligar, digite <b>ENVIAR ORDENS</b></span><input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" data-testid="ts-confirm" /></label>}
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        {enabled ? <><button type="button" className="btn s" disabled={busy} onClick={() => save(true)} data-testid="ts-save">Salvar limites</button><button type="button" className="btn s d" disabled={busy} onClick={() => save(false)} data-testid="ts-off">Desligar envio</button></>
          : <><button type="button" className="btn" disabled={busy || confirm.trim().toUpperCase() !== "ENVIAR ORDENS"} onClick={() => save(true)} data-testid="ts-on">Ligar envio de ordens</button><button type="button" className="btn s" disabled={busy} onClick={() => save(false)}>Salvar limites</button></>}
      </div></>}
    {msg && <p className={msg.ok ? "src" : "note"} role={msg.ok ? "status" : "alert"} data-testid="ts-msg">{msg.t}</p>}
  </section>);
}
