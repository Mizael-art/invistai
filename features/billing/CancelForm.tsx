"use client";
import Link from "next/link";
import { useState } from "react";
import { pageScroller } from "@/lib/scroller";
import { REASONS, type Reason } from "@/lib/cancel";

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }) : null);
const ERR: Record<string, string> = { billing_not_configured: "Os pagamentos estão desligados agora. Fale com o Suporte para cancelar.", no_subscription: "Não encontramos uma assinatura ativa nesta conta.", rate_limited: "Espere um minuto e tente de novo." };

/** Pesquisa opcional + cancelamento. "Pular" cancela sem enviar nada, com o mesmo destaque do botão que envia. */
export function CancelForm({ plan, until, scheduled, refund }: { plan: string; until: string | null; scheduled: boolean; refund: boolean }) {
  const [reason, setReason] = useState<Reason | null>(null), [score, setScore] = useState<number | null>(null), [detail, setDetail] = useState(""), [message, setMessage] = useState("");
  const [done, setDone] = useState(scheduled), [end, setEnd] = useState(until), [back, setBack] = useState(false), [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  async function call(key: string, body: object) {
    setBusy(key); setErr(null);
    try {
      const r = await fetch("/api/billing/cancel", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({}));
      if (r.ok) { if (j.until) setEnd(j.until); setDone(key !== "resume"); setBack(key === "resume"); pageScroller().scrollTo({ top: 0 }); } else setErr(ERR[j.error] ?? "Não deu certo agora. Nada mudou na sua assinatura. Tente de novo em um minuto.");
    } catch { setErr("Sem conexão. Nada mudou na sua assinatura."); }
    setBusy(null);
  }
  const date = day(end), money = refund && <p className="note cx-ref">Você assinou há menos de 7 dias e pode receber todo o dinheiro de volta. Peça pelo <Link href="/suporte">Suporte</Link>.</p>;
  if (back) return (<section className="cx" data-testid="cx-back"><h1>Que bom que você ficou!</h1><p className="cx-lead">Seu plano {plan} continua normal{date ? ` e renova em ${date}` : ""}.</p><Link className="btn" href="/">Voltar ao início</Link></section>);
  if (done) return (<section className="cx" data-testid="cx-done"><h1>Assinatura cancelada</h1><p className="cx-lead">Você não será mais cobrado. {date ? `O plano ${plan} continua funcionando até ${date}; depois, sua conta passa para o Free.` : "Quando o período pago acabar, sua conta passa para o Free."} Obrigado por ter ficado com a gente.</p>{money}
    {err && <p className="note" role="alert">{err}</p>}<div className="cx-go"><Link className="btn" href="/">Voltar ao início</Link><button type="button" className="btn s" disabled={!!busy} onClick={() => call("resume", { do: "resume" })} data-testid="cx-resume">{busy ? "Um momento…" : "Mudei de ideia, quero continuar"}</button></div></section>);
  return (<form className="cx" data-testid="cx-form" onSubmit={(e) => { e.preventDefault(); void call("cancel", { do: "cancel", reason, score, detail, message }); }}>
    <h1>Cancelar o plano {plan}</h1><p className="cx-lead">{date ? `Você continua com tudo até ${date} e não será mais cobrado.` : "Você continua com tudo até o fim do período pago e não será mais cobrado."} As perguntas abaixo são opcionais.</p>{money}
    <fieldset><legend>Por que você está cancelando?</legend><div className="cx-chips">{REASONS.map(([k, t]) => <label key={k} className={reason === k ? "on" : ""}><input type="radio" name="cx-r" checked={reason === k} onChange={() => setReason(k)} data-testid={`cx-r-${k}`} />{t}</label>)}</div></fieldset>
    <label className="cx-f"><span>Quer contar o que aconteceu?</span><textarea rows={3} maxLength={1000} value={detail} onChange={(e) => setDetail(e.target.value)} data-testid="cx-detail" /></label>
    <fieldset><legend>De 0 a 10, quanto você indicaria o Tradeon a um amigo?</legend><div className="cx-score">{Array.from({ length: 11 }, (_, n) => <label key={n} className={score === n ? "on" : ""}><input type="radio" name="cx-s" checked={score === n} onChange={() => setScore(n)} data-testid={`cx-s-${n}`} />{n}</label>)}</div><div className="cx-ends"><small>Não indicaria</small><small>Indicaria com certeza</small></div></fieldset>
    <label className="cx-f"><span>Deixe uma mensagem para a equipe Tradeon</span><textarea rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} data-testid="cx-message" /><small>Não escreva senha, código ou chave da corretora.</small></label>
    {err && <p className="note" role="alert" data-testid="cx-err">{err}</p>}
    <div className="cx-go"><button className="btn d" disabled={!!busy} data-testid="cx-send">{busy === "cancel" ? "Cancelando…" : "Enviar e cancelar"}</button><button type="button" className="btn d" disabled={!!busy} onClick={() => call("skip", { do: "cancel", reason: null, score: null, detail: "", message: "" })} data-testid="cx-skip">{busy === "skip" ? "Cancelando…" : "Pular e cancelar"}</button><Link className="btn s" href="/assinatura">Manter meu plano</Link></div>
  </form>);
}
