"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/Icon";
import { tellCredits } from "@/features/credits/CreditsPill";
import { COST } from "@/lib/plans";
import { METHOD_NAME, type BotIdea, type IdeaResult, type Method } from "@/lib/tradebots/idea";
import { CoinField } from "./CoinField";
import { IdeaCard } from "./IdeaCard";

/** A IA monta o robô. Por padrão decide tudo; quem quiser pode fixar o método ou a moeda. */
export function IdeaSheet({ plan, signedIn, onClose, onCopy }: { plan: string; signedIn: boolean; onClose: () => void; onCopy: (i: BotIdea) => void }) {
  const [method, setMethod] = useState<Method | null>(null), [own, setOwn] = useState(false), [symbol, setSymbol] = useState("BTCUSDT"), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [r, setR] = useState<IdeaResult | null>(null), livre = plan === "free" || !signedIn;
  useEffect(() => { const k = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") onClose(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  async function go() {
    setBusy(true); setErr(null);
    try { const x = await fetch("/api/tradebots/idea", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ method, symbol: own && method !== "combo" ? symbol : null }) }), j = await x.json().catch(() => null); if (j?.credits) tellCredits(j.credits.left); if (x.ok && j) setR(j); else setErr(j?.message ?? "Não foi possível montar agora. Tente de novo."); } catch { setErr("Sem conexão. Tente de novo."); }
    setBusy(false);
  }
  const ui = (<div className="modal-bg tbs-bg" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}><div className="tbs is" role="dialog" aria-modal="true" aria-labelledby="is-h" data-testid="is">
    <header><h2 id="is-h">{r ? "Robôs que a IA encontrou" : "Montar robô com a IA"}</h2><button type="button" className="ic" aria-label="Fechar" onClick={onClose}><Icon name="close" size={18} /></button></header>
    {livre ? <div className="is-lock" data-testid="is-lock"><p>A IA escolhe a moeda, o lado, o método e as configurações. Você só põe o capital. É dos planos Pro e Max.</p><Link className="btn" href={signedIn ? "/assinatura" : "/login?next=%2Frobos%3Fia%3D1"}>{signedIn ? "Ver planos" : "Entrar"}</Link></div>
      : r ? <><IdeaCard r={r} onCopy={onCopy} /><button type="button" className="btn s" onClick={() => { setR(null); setErr(null); }} data-testid="is-back">Fazer outra busca</button></>
      : <><fieldset><legend>Método</legend><div className="is-m">{([null, "dca", "mart", "grid", "combo"] as (Method | null)[]).map((m) => <button key={m ?? "ia"} type="button" className={method === m ? "on" : ""} aria-pressed={method === m} onClick={() => setMethod(m)} data-testid={`is-${m ?? "ia"}`}>{m ? METHOD_NAME[m] : "A IA decide"}</button>)}</div></fieldset>
        {method !== "combo" && <fieldset><legend>Moeda</legend><div className="pf-seg"><button type="button" className={own ? "" : "on"} aria-pressed={!own} onClick={() => setOwn(false)}>A IA decide</button><button type="button" className={own ? "on" : ""} aria-pressed={own} onClick={() => setOwn(true)} data-testid="is-own">Eu escolho</button></div>{own && <CoinField value={symbol} onChange={setSymbol} label="Moeda" />}</fieldset>}
        {err && <p className="note warn" role="alert" data-testid="is-err">{err}</p>}
        <button type="button" className="btn tbs-go" disabled={busy} aria-busy={busy} onClick={go} data-testid="is-go">{busy ? "Testando as moedas…" : "Procurar robô"}</button><p className="src">Custa {COST.analysis} créditos, só se a IA encontrar um robô. Nada é criado agora.</p></>}
  </div></div>);
  return typeof document === "undefined" ? null : createPortal(ui, document.body);
}
