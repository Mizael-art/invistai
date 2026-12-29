"use client";
import { MoveStop } from "@/features/admin/MoveStop";
import { RepostCall } from "@/features/admin/RepostCall";
import { secureFetch } from "@/features/security/secureFetch";
import { useEffect, useState } from "react";
import { callContract } from "@/lib/callView";
import { closePreview, targets, type VipCall } from "@/lib/calls";

const ERR: Record<string, string> = { admin_required: "Sua conta não é administradora.", not_active: "A call não está ativa.", not_draft: "Só rascunhos podem ser publicados.", target_out_of_order: "Registre os alvos em ordem.",
  no_targets_hit: "Nenhum alvo foi registrado ainda.", exit_required: "Informe o preço de saída.", call_finished: "Call já encerrada/cancelada.", invalid: "Dados inválidos." };
/** Ações de ciclo de vida da call. Cada ação é registrada no histórico da call e na auditoria administrativa (no banco). */
export function CallActions({ c }: { c: VipCall }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [reason, setReason] = useState<"stop" | "targets" | "manual">(c.targets_hit ? "targets" : "manual"); const [exit, setExit] = useState(""); const [fees, setFees] = useState(""); const [note, setNote] = useState("");
  async function act(body: Record<string, unknown>, confirmMsg?: string) {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setBusy(true); setErr(null);
    const r = await secureFetch(`/api/admin/calls/${c.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(ERR[j.error] ?? "Não foi possível concluir a ação."); return; }
    setNote(""); setExit(""); window.location.reload();
  }
  const n = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));
  // preço de agora (só cripto): já vem preenchido na saída manual e avisa quando "stop" não combina com o mercado
  const sym = callContract(c); const [now, setNow] = useState<number | null>(null);
  useEffect(() => { if (!sym || c.status !== "active") return; let on = true; fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: { symbol: string; last: number | null }[] }) => { const p = j.tickers?.find((t) => t.symbol === sym)?.last; if (on && p) { setNow(p); setExit((v) => v || String(p)); } }).catch(() => null); return () => { on = false; }; }, [sym, c.status]);
  const typed = reason === "manual" ? n(exit) : undefined, pv = closePreview(c, reason, typed, now), pvText = pv ? `${pv.pct >= 0 ? "+" : "−"}${Math.abs(pv.pct).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%` : "";
  const next = c.targets_hit + 1; const tps = targets(c);
  return (<section className="card" aria-label="Ações" data-testid="call-actions">
    <h2 className="cv-h">Ações</h2>
    {c.status === "draft" && <button type="button" className="btn" disabled={busy} onClick={() => act({ action: "publish" }, "Publicar a call e notificar os assinantes PRO/MAX?")} data-testid="a-publish">Publicar e notificar assinantes</button>}
    {c.status === "active" && <>
      <div className="ad-more"><MoveStop c={c} now={now} /><RepostCall c={c} now={now} /></div>
      {next <= tps.length && <button type="button" className="btn s" disabled={busy} onClick={() => act({ action: "tp", tp: next })} data-testid="a-tp">Registrar TP{next} atingido ({tps[next - 1]})</button>}
      <div className="adm-close"><p className="src" style={{ margin: "12px 0 6px" }}>Encerrar com o preço de saída registrado</p>
        <div className="row"><select value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} data-testid="a-reason"><option value="manual">Encerrar no preço de agora</option><option value="stop">Stop atingido</option>{c.targets_hit > 0 && <option value="targets">Alvos (sai no TP{c.targets_hit})</option>}</select>
          {reason === "manual" && <input inputMode="decimal" aria-label="Preço de saída" placeholder="Preço de saída" value={exit} onChange={(e) => setExit(e.target.value)} data-testid="a-exit" />}
          <input inputMode="decimal" placeholder="Custos % (ida+volta)" value={fees} onChange={(e) => setFees(e.target.value)} data-testid="a-fees" /></div>
        <p style={{ margin: "10px 0 0" }} role="status" data-testid="a-preview">{pv ? <>Vai ficar registrado: <b className={pv.pct >= 0 ? "up" : "dn"}>{pvText}</b> (saída em {pv.exit})</> : "Informe o preço de saída."}</p>
        {pv?.far && <p className="note" role="alert" style={{ margin: "8px 0 0" }} data-testid="a-far">O preço agora é {now} e não está no stop ({c.stop}). Se você saiu antes, escolha “Encerrar no preço de agora”.</p>}
        <button type="button" className="btn d" style={{ marginTop: 8 }} disabled={busy || !pv} onClick={() => act({ action: "close", reason, exit: typed, fees: n(fees), note: note || undefined }, `Encerrar a call com ${pvText} (saída em ${pv?.exit})? Não poderá ser alterado depois.`)} data-testid="a-close">Encerrar call</button></div>
    </>}
    {(c.status === "draft" || c.status === "active") && <button type="button" className="btn d" style={{ marginTop: 12 }} disabled={busy} onClick={() => act({ action: "cancel", note: note || undefined }, "Cancelar a call? Ela não entra nas estatísticas de resultado.")} data-testid="a-cancel">Cancelar call</button>}
    <label className="af" style={{ marginTop: 12 }}><span>Nota para o histórico</span><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} data-testid="a-note" /></label>
    <button type="button" className="btn s" disabled={busy || !note.trim()} onClick={() => act({ action: "note", note })} data-testid="a-addnote">Adicionar nota</button>
    {err && <p className="note" role="alert" style={{ marginTop: 10 }} data-testid="a-err">{err}</p>}
  </section>);
}
