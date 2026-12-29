"use client";
import { useState } from "react";
import { secureFetch } from "@/features/security/secureFetch";
import { callContract } from "@/lib/callView";
import type { VipCall } from "@/lib/calls";
import { autoSize } from "@/lib/vipAuto";

interface Out { out: number; real: number; open: number; why: string[] }
const contas = (n: number) => `${n} ${n === 1 ? "conta" : "contas"}`;
const ERR: Record<string, string> = { too_soon: "Você repostou agora há pouco. Espere 1 minuto.", nobody_out: "Ninguém ficou de fora desta call.", not_active: "A call não está mais ativa.", admin_required: "Só administrador pode repostar." };
/** Só no painel do administrador: o automático tenta de novo nas contas que ficaram de fora. Quem já entrou não é tocado. */
export function RepostCall({ c, now }: { c: VipCall; now: number | null }) {
  const [out, setOut] = useState<Out | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null);
  if (c.status !== "active" || !callContract(c)) return null;
  async function call(dry: boolean) {
    setBusy(true); setMsg(null); const r = await secureFetch(`/api/admin/calls/${c.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "repost", dry }) }).catch(() => null), j = await r?.json().catch(() => null); setBusy(false);
    if (!r?.ok) { setOut(null); setMsg(ERR[j?.error] ?? "Não foi possível repostar. Tente de novo."); return; }
    const x = j as { before: Out; after?: Out };
    if (dry) { if (!x.before.out) setMsg(ERR.nobody_out); else setOut(x.before); return; }
    setOut(null); const a = x.after, novas = a ? Math.max(0, a.open - x.before.open) : 0;
    setMsg(!a ? "Repostada. O automático está tentando abrir." : `${novas ? `${contas(novas)} ${novas === 1 ? "entrou" : "entraram"} agora.` : "Nenhuma conta entrou."}${a.out ? ` ${contas(a.out)} de fora${a.why.length ? `: ${a.why.join(" ")}` : "."}` : ""}`);
  }
  const s = out && now ? autoSize({ call: { ...c, stop: c.trail ?? c.stop, stop0: c.stop }, mark: now, available: null, maxRisk: 1, maxLeverage: 50 }) : null, no = s && !s.ok ? s.reason : null;
  return (<div className="rp" data-testid="repost">
    {!out ? <button type="button" className="btn s sm" disabled={busy} onClick={() => call(true)} data-testid="rp-open">{busy ? "Aguarde…" : "Repostar para quem ficou de fora"}</button>
      : <div className="note"><b>{contas(out.out)} {out.out === 1 ? "ficou" : "ficaram"} de fora</b><p style={{ margin: "6px 0" }}>{out.real ? `${out.real === out.out ? "" : `${contas(out.real)} com dinheiro real. `}O automático vai abrir ordem ${out.real === out.out ? "com dinheiro real " : ""}no preço de agora, com o stop da call e a margem dela: ${(c.margin_pct ?? 3).toLocaleString("pt-BR")}% da conta de cada cliente, no mínimo US$ 5.` : "Só contas demo. O automático abre no preço de agora, com o stop da call."} Quem já entrou não muda.</p>
          {out.why.length > 0 && <p className="src" style={{ margin: "6px 0" }}>Motivo antes: {out.why.join(" ")}</p>}{no && <p role="alert" style={{ margin: "6px 0" }} data-testid="rp-no">{no} Se repostar agora, ninguém entra.</p>}
          <div className="row"><button type="button" className="btn sm" disabled={busy || !!no} onClick={() => call(false)} data-testid="rp-yes">{busy ? "Repostando…" : "Repostar agora"}</button><button type="button" className="btn s sm" disabled={busy} onClick={() => setOut(null)}>Voltar</button></div></div>}
    {msg && <p className="src" role="status" style={{ margin: "8px 0 0" }} data-testid="rp-msg">{msg}</p>}</div>);
}
