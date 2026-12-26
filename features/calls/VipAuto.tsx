"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { secureFetch } from "@/features/security/secureFetch";

export interface AutoConn { id: string; name: string; demo: boolean; on: boolean; seen: boolean; maxRisk: number }
export interface AutoLog { id: string; symbol: string; side: string; status: string; reason: string | null; when: string }
const ERR: Record<string, string> = { trade_permission_required: "Sua chave não permite negociar futuros. Crie outra na corretora, sem saque, e conecte de novo.", plan_required: "As calls automáticas são dos planos Pro e Max.", invalid: "Informe uma perda máxima de pelo menos 1 USDT.", "2fa_setup_required": "Ative a verificação em duas etapas para ligar na conta real.", "2fa_required": "Confirme o código para ligar." };
const ST: Record<string, string> = { opening: "Abrindo", open: "Aberta", closing: "Fechando", closed: "Fechada", skipped: "Não copiada", error: "Erro" };

/** Calls VIP automáticas: janela de convite (uma vez), situação atual e últimas cópias. */
export function VipAuto({ conn, log }: { conn: AutoConn; log: AutoLog[] }) {
  const router = useRouter(), [ask, setAsk] = useState(!conn.on && !conn.seen), [risk, setRisk] = useState(String(conn.maxRisk)), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const post = (body: unknown) => secureFetch("/api/vip-auto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const no = () => { setAsk(false); if (!conn.seen) void post({ dismiss: true }); };
  async function set(on: boolean) {
    const n = Number(risk.replace(",", ".")); if (on && !(n >= 1)) { setErr(ERR.invalid); return; }
    setBusy(true); setErr(null); const r = await post({ id: conn.id, on, ...(on ? { maxRiskUsd: n } : {}) }).catch(() => null), j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (!r?.ok) { setErr(ERR[j.error] ?? "Não foi possível salvar agora. Tente de novo."); return; } setAsk(false); router.refresh();
  }
  return (<>
    <section className="card va" data-testid="vip-auto"><div className="va-t"><div><b>Calls automáticas</b><span className="src">{conn.on ? `Ligadas em ${conn.name} · perda máxima de ${conn.maxRisk} USDT por call` : "Desligadas"}</span></div>
      {conn.on ? <button type="button" className="btn s" disabled={busy} onClick={() => set(false)} data-testid="va-off">Desligar</button> : <button type="button" className="btn" onClick={() => setAsk(true)} data-testid="va-open">Ligar</button>}</div>
      {conn.on && err && <p className="note" role="alert">{err}</p>}
      {log.length > 0 && <details><summary>Últimas cópias</summary><ul className="va-l">{log.map((x) => <li key={x.id}><b>{x.symbol.replace("USDT", "")}</b> {x.side === "long" ? "Long" : "Short"} · {ST[x.status] ?? x.status} <span className="src">{x.when}</span>{x.reason && <span className="src va-r">{x.reason}</span>}</li>)}</ul></details>}</section>
    {ask && <div className="modal-bg tbs-bg" onClick={(e) => { if (e.target === e.currentTarget) no(); }} onKeyDown={(e) => { if (e.key === "Escape") no(); }}><div className="tbs" role="dialog" aria-modal="true" aria-labelledby="va-h" data-testid="va-dialog">
      <h2 id="va-h">Abrir e fechar as calls VIP por você?</h2>
      <p className="mt">Quando a equipe publicar uma call, o TRADEON abre o trade na sua conta {conn.name}, com stop, e fecha quando a call for encerrada.{conn.demo || /testnet/.test(conn.name) ? " Esta conta é de teste: o dinheiro é fictício." : " As ordens usam dinheiro de verdade."}</p>
      <label className="af"><span>Perda máxima por call (USDT)</span><input inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} data-testid="va-risk" /></label>
      <p className="src">O tamanho do trade é calculado para a perda no stop ficar perto desse valor. Em movimentos bruscos ela pode passar um pouco. Você pode desligar quando quiser; o que já estiver aberto fica com você.</p>
      {err && <p className="note" role="alert" data-testid="va-err">{err}</p>}
      <div className="row"><button type="button" className="btn s" disabled={busy} onClick={no} data-testid="va-no">Não, obrigado</button><button type="button" className="btn" disabled={busy} onClick={() => set(true)} data-testid="va-on">{busy ? "Ligando…" : "Ligar"}</button></div></div></div>}
  </>);
}
