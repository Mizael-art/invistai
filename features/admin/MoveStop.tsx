"use client";
import { useState } from "react";
import { secureFetch } from "@/features/security/secureFetch";
import { callContract } from "@/lib/callView";
import { curStop, type VipCall } from "@/lib/calls";
import { stopIssue, stopPresets, stopResult } from "@/lib/moveStop";

const px = (v: number) => v.toLocaleString("pt-BR", { maximumSignificantDigits: 7 }), pc = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const ERR: Record<string, string> = { stop_worse: "O stop não pode ficar pior que o inicial da call.", stop_same: "O stop já está nesse preço.", stop_near: "Esse stop está no preço de agora ou já passou dele. A call fecharia na hora.", not_active: "A call não está mais ativa.", admin_required: "Só administrador pode mover o stop.", no_price: "Sem preço ao vivo agora. Tente de novo em instantes." };
/** Só no painel do administrador: muda o stop da call para todos e, nas calls automáticas, na corretora de cada cliente. */
export function MoveStop({ c, now }: { c: VipCall; now: number | null }) {
  const [open, setOpen] = useState(false), [val, setVal] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  if (c.status !== "active" || !callContract(c)) return null;
  const to = val.trim() ? Number(val.trim().replace(/\.(?=\d{3}(\D|$).*,)/g, "").replace(",", ".")) : null, issue = open ? stopIssue(c, Number.isFinite(to) ? to : null, now) : null, r = to && !issue ? stopResult(c, to) : null;
  async function go() {
    if (!to || issue) return; setBusy(true); setErr(null);
    const q = await secureFetch(`/api/admin/calls/${c.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "stop", stop: to }) }).catch(() => null), j = await q?.json().catch(() => null); setBusy(false);
    if (q?.ok) window.location.reload(); else setErr(ERR[j?.error] ?? "Não foi possível mover o stop. O anterior continua valendo.");
  }
  if (!open) return <button type="button" className="btn s sm" onClick={() => setOpen(true)} data-testid="ms-open">Mover stop</button>;
  return (<div className="note ms" data-testid="ms"><b>Mover stop para todos</b><p className="src" style={{ margin: "4px 0 10px" }}>Stop de agora: {px(curStop(c))}</p>
    <div className="qc-rr" style={{ marginBottom: 10 }}>{stopPresets(c, now).map((x) => <button key={x.label} type="button" className="chip sm" aria-pressed={to === x.to} onClick={() => setVal(String(x.to).replace(".", ","))} data-testid={`ms-${x.label.includes("25") ? 25 : x.label.includes("50") ? 50 : 0}`}>{x.label}</button>)}</div>
    <label className="af"><span>Novo stop</span><input inputMode="decimal" value={val} placeholder={px(c.entry)} onChange={(e) => setVal(e.target.value)} data-testid="ms-val" /></label>
    <p role="status" style={{ margin: "10px 0" }} data-testid="ms-say">{issue ?? <>Se o preço voltar até {px(to!)}, a call fecha com <b className={r! > 0 ? "up" : r! < 0 ? "dn" : ""}>{pc(r!)}</b>, antes das taxas.</>}</p>
    {c.source && <p className="src">O método de origem continua podendo subir o stop depois disso.</p>}
    <div className="row"><button type="button" className="btn sm" disabled={busy || !!issue} onClick={go} data-testid="ms-go">{busy ? "Movendo…" : "Mover para todos"}</button><button type="button" className="btn s sm" disabled={busy} onClick={() => { setOpen(false); setErr(null); }}>Voltar</button></div>{err && <p role="alert" style={{ margin: "10px 0 0" }}>{err}</p>}</div>);
}
