"use client";
import { useState } from "react";
import { closeResult, targets, type VipCall } from "@/lib/calls";
import { callContract } from "@/lib/callView";
import { lv, sgn } from "@/features/calls/CallCard";
import { pullPrices, useLivePrice } from "@/features/calls/livePrice";

const ERR: Record<string, string> = { admin_required: "Sua conta não é administradora.", not_active: "A call não está ativa.", not_draft: "Só rascunhos podem ser publicados.", target_out_of_order: "Registre os alvos em ordem.",
  no_targets_hit: "Nenhum alvo foi registrado ainda.", exit_required: "Informe o preço de saída.", call_finished: "Call já encerrada/cancelada.", invalid: "Dados inválidos." };
type Reason = "stop" | "targets" | "manual";
/** Preço como texto do campo, sem notação científica nas moedas muito baratas. */
const px = (v: number) => (v < 1e-6 ? v.toFixed(12).replace(/0+$/, "") : String(v));
const n = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));
/** Ações de ciclo de vida da call. Cada ação é registrada no histórico da call e na auditoria administrativa (no banco). */
export function CallActions({ c }: { c: VipCall }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [reason, setReason] = useState<Reason>("manual"); const [typed, setTyped] = useState<string | null>(null); const [fees, setFees] = useState(""); const [note, setNote] = useState("");
  async function act(body: Record<string, unknown>, confirmMsg?: string) {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setBusy(true); setErr(null);
    const r = await fetch(`/api/admin/calls/${c.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(ERR[j.error] ?? "Não foi possível concluir a ação."); return; }
    setNote(""); setTyped(null); window.location.reload();
  }
  const next = c.targets_hit + 1; const tps = targets(c);
  // Saída preenchida sozinha: preço atual da Bybit, stop ou último alvo. O que o admin digitar prevalece.
  const sym = callContract(c), live = useLivePrice(c.status === "active" ? sym : null);
  const auto = reason === "stop" ? c.stop : reason === "targets" ? tps[c.targets_hit - 1] ?? null : live;
  const exit = typed ?? (auto === null ? "" : px(auto)), out = n(exit), cost = n(fees);
  const ok = out !== undefined && Number.isFinite(out) && out > 0, res = ok ? closeResult(c, out, cost !== undefined && Number.isFinite(cost) ? cost : null) : null;
  async function close() {
    let price = ok ? out : null;
    if (reason === "manual" && typed === null && sym) {   // fecha no preço deste instante, não no da última atualização da tela
      setBusy(true); setErr(null); price = (await pullPrices())?.get(sym) ?? null; setBusy(false);
      if (price === null) { setErr("Não consegui buscar o preço atual. Tente de novo ou digite o preço de saída."); return; }
    }
    if (price === null) { setErr(ERR.exit_required); return; }
    await act({ action: "close", reason, exit: price, fees: cost, note: note || undefined }, `Encerrar a call em ${lv(price, "pt")}, com resultado de ${sgn(closeResult(c, price).gross, "pt")}? Depois não dá para alterar.`);
  }
  return (<section className="card" aria-label="Ações" data-testid="call-actions">
    <h2 className="cv-h">Ações</h2>
    {c.status === "draft" && <button type="button" className="btn" disabled={busy} onClick={() => act({ action: "publish" }, "Publicar a call e notificar os assinantes PRO/MAX?")} data-testid="a-publish">Publicar e notificar assinantes</button>}
    {c.status === "active" && <>
      {next <= tps.length && <button type="button" className="btn s" disabled={busy} onClick={() => act({ action: "tp", tp: next })} data-testid="a-tp">Registrar TP{next} atingido ({tps[next - 1]})</button>}
      <div className="adm-close"><p className="src" style={{ margin: "12px 0 6px" }}>Encerrar call</p>
        <div className="row"><select value={reason} onChange={(e) => { setReason(e.target.value as Reason); setTyped(null); }} data-testid="a-reason"><option value="manual">{sym ? "Preço atual" : "Encerramento manual"}</option><option value="stop">Stop atingido</option>{c.targets_hit > 0 && <option value="targets">Alvos (sai no TP{c.targets_hit})</option>}</select>
          <input inputMode="decimal" aria-label="Preço de saída" placeholder={reason === "manual" && sym ? "Buscando preço…" : "Preço de saída"} value={exit} onChange={(e) => setTyped(e.target.value)} data-testid="a-exit" />
          <input inputMode="decimal" placeholder="Custos % (ida+volta)" value={fees} onChange={(e) => setFees(e.target.value)} data-testid="a-fees" /></div>
        {res && <p className="adm-res" data-testid="a-result"><span className="src">Resultado</span> <b className={`num ${res.gross > 0 ? "up" : res.gross < 0 ? "dn" : ""}`}>{sgn(res.gross, "pt")}</b>{res.net !== null && <span className="src num"> · líquido {sgn(res.net, "pt")}</span>}</p>}
        {reason === "manual" && sym && <p className="src" style={{ margin: "6px 0 0" }}>{typed === null ? "Preço ao vivo da Bybit, atualizado sozinho." : <>Preço digitado por você. <button type="button" className="btn s sm" onClick={() => setTyped(null)} data-testid="a-uselive">Usar preço atual</button></>}</p>}
        <button type="button" className="btn d" style={{ marginTop: 8 }} disabled={busy} onClick={close} data-testid="a-close">Encerrar call</button></div>
    </>}
    {(c.status === "draft" || c.status === "active") && <button type="button" className="btn d" style={{ marginTop: 12 }} disabled={busy} onClick={() => act({ action: "cancel", note: note || undefined }, "Cancelar a call? Ela não entra nas estatísticas de resultado.")} data-testid="a-cancel">Cancelar call</button>}
    <label className="af" style={{ marginTop: 12 }}><span>Nota para o histórico</span><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} data-testid="a-note" /></label>
    <button type="button" className="btn s" disabled={busy || !note.trim()} onClick={() => act({ action: "note", note })} data-testid="a-addnote">Adicionar nota</button>
    {err && <p className="note" role="alert" style={{ marginTop: 10 }} data-testid="a-err">{err}</p>}
  </section>);
}
