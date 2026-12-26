"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { OrderRec } from "@/services/broker";

const ST: Record<string, [string, string]> = { pending: ["Registrando", "v"], accepted: ["Aberta", ""], filled: ["Executada", ""], partially_filled: ["Parcial", "a"], rejected: ["Recusada", "r"], cancelled: ["Cancelada", "v"], unknown: ["Sem confirmação", "a"] };
const n = (v: number | null) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 8 }));
/** Ordens enviadas pela TRADEON (site e Radar): estado confirmado pela corretora, reconciliar e cancelar ordem aberta. */
export function OrdersTable({ orders }: { orders: OrderRec[] }) {
  const router = useRouter(); const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const act = async (id: string, action: "sync" | "cancel") => {
    if (action === "cancel" && !window.confirm("Cancelar esta ordem na corretora?")) return;
    setBusy(id); setErr(null); const r = await fetch(`/api/broker/orders/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) }).catch(() => null);
    setBusy(null); if (!r?.ok) setErr("A corretora não respondeu ou recusou a ação."); router.refresh();
  };
  return (<section className="card" id="ordens"><h2 className="cv-h">Ordens enviadas pela TRADEON</h2>
    {orders.length === 0 ? <p className="mt">Nenhuma ordem enviada ainda.</p> :
      <div className="tw"><table data-testid="bk-sent"><thead><tr><th>Quando</th><th>Ativo</th><th>Ordem</th><th>Qtd.</th><th>Stop / Alvo</th><th>Risco</th><th>Estado</th><th></th></tr></thead>
        <tbody>{orders.map((o) => { const [t, cls] = ST[o.status] ?? [o.status, "v"]; return (<tr key={o.id} data-status={o.status}>
          <td className="src">{new Date(o.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}<div>{o.source === "radar" ? "Radar" : "Site"}{o.env === "testnet" ? " · testnet" : ""}</div></td>
          <td><b>{o.symbol}</b><div className={o.side === "long" ? "up" : "dn"}>{o.side === "long" ? "Long" : "Short"} · {o.leverage}x</div></td>
          <td>{o.order_type === "market" ? "Mercado" : `Limitada ${n(o.price)}`}{o.avg_price ? <div className="src">médio {n(o.avg_price)}</div> : null}</td>
          <td className="num">{n(o.filled_qty ?? null) !== "—" && o.filled_qty !== o.qty ? `${n(o.filled_qty)} / ` : ""}{n(o.qty)}</td>
          <td className="num"><span className="dn">{n(o.stop_loss)}</span> / <span className="up">{n(o.take_profit)}</span></td>
          <td className="num">{Number(o.est_loss_usd).toFixed(2)}</td>
          <td><span className={`bd ${cls}`}>{t}</span>{o.error && <div className="src" style={{ maxWidth: 220 }}>{o.error}</div>}</td>
          <td><div className="row" style={{ gap: 6 }}>{["accepted", "partially_filled", "unknown", "pending"].includes(o.status) && <button type="button" className="btn s sm" disabled={busy === o.id} onClick={() => act(o.id, "sync")} data-testid="ord-sync">Verificar</button>}
            {["accepted", "partially_filled", "unknown"].includes(o.status) && <button type="button" className="btn s sm d" disabled={busy === o.id} onClick={() => act(o.id, "cancel")} data-testid="ord-cancel">Cancelar</button>}</div></td>
        </tr>); })}</tbody></table></div>}
    {err && <p className="note" role="alert">{err}</p>}
    <p className="src">Estados confirmados pela corretora. Fechar posição e mover stop: faça na corretora.</p>
  </section>);
}
