"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import type { Referral } from "@/services/subscription";
import { CreditCoin } from "./Coin";
import { tellCredits } from "./CreditsPill";

const ERR: Record<string, string> = { bad_code: "Código não encontrado. Confira as letras.", own_code: "Este é o seu próprio código.", already: "Você já usou um código de indicação.", too_late: "O código vale só para contas novas, antes da primeira assinatura.", no_coins: "Você não tem Reset Coins.", full: "Seus créditos já estão cheios. Guarde a moeda para depois.", rate_limited: "Muitas tentativas. Aguarde alguns minutos." };
const post = async (b: object): Promise<{ ok: boolean; error?: string; credits?: { left: number } }> => { try { const r = await fetch("/api/indicacao", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }), j = await r.json().catch(() => ({})); return { ...j, ok: r.ok }; } catch { return { ok: false }; } };
const say = (e?: string) => ERR[e ?? ""] ?? "Não foi possível agora. Tente de novo.";

/** Usar uma Reset Coin: pede confirmação, porque a moeda não volta. */
export function UseCoin({ coins, full }: { coins: number; full: boolean }) {
  const router = useRouter(), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null);
  async function go() { setBusy(true); const r = await post({ do: "reset" }); setBusy(false); setAsk(false); setMsg(r.ok ? "Pronto, seus créditos estão cheios de novo." : say(r.error)); if (r.ok) { if (r.credits) tellCredits(r.credits.left); router.refresh(); } }
  return (<div className="cr-use">{ask ? <><p>Usar 1 Reset Coin agora? Seus créditos do dia e da semana ficam cheios.</p><div className="row"><button type="button" className="btn" disabled={busy} onClick={go} data-testid="coin-yes">{busy ? "Usando…" : "Usar 1 moeda"}</button><button type="button" className="btn s" onClick={() => setAsk(false)}>Cancelar</button></div></>
    : <button type="button" className="btn" disabled={!coins || full} onClick={() => { setAsk(true); setMsg(null); }} data-testid="coin-use">Renovar créditos agora</button>}
    {!ask && !msg && <p className="src">{!coins ? "Você ainda não tem moedas. Indique alguém para ganhar 3." : full ? "Seus créditos já estão cheios." : "Usa 1 moeda."}</p>}{msg && <p role="status" data-testid="coin-msg">{msg}</p>}</div>);
}
/** Código de indicação: copiar, compartilhar o link e, em conta nova, informar o código de quem indicou. */
export function ReferralCard({ r, title = true }: { r: Referral; title?: boolean }) {
  const router = useRouter(), [ok, setOk] = useState(false), [code, setCode] = useState(""), [msg, setMsg] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const link = () => `${window.location.origin}/cadastro?ref=${r.code}`;
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); setOk(true); setTimeout(() => setOk(false), 2000); } catch { setMsg(`Copie: ${t}`); } };
  const share = async () => { const d = { title: "TRADEON", text: `Use meu código ${r.code} no TRADEON.`, url: link() }; if (navigator.share) { try { await navigator.share(d); } catch { /* a pessoa fechou a janela */ } } else await copy(link()); };
  async function add(e: FormEvent) { e.preventDefault(); setBusy(true); const x = await post({ do: "apply", code }); setBusy(false); setMsg(x.ok ? "Código salvo. Obrigado!" : say(x.error)); if (x.ok) router.refresh(); }
  return (<section className="card rf" id="indicacao" data-testid="referral">
    {title && <h2><CreditCoin size={26} reset />Indique e ganhe 3 Reset Coins</h2>}<p className="mt">Quando a pessoa que você indicou assinar qualquer plano, você ganha 3 moedas.</p>
    <div className="rf-c"><span>Seu código</span><b className="num" data-testid="ref-code">{r.code}</b><button type="button" className="btn s" onClick={() => copy(r.code)} data-testid="ref-copy"><Icon name={ok ? "check" : "copy"} size={18} />{ok ? "Copiado" : "Copiar"}</button></div>
    <button type="button" className="btn" onClick={share} data-testid="ref-share"><Icon name="share" size={18} />Compartilhar convite</button>
    <dl className="rf-n"><div><dt>Criaram conta</dt><dd className="num">{r.invited}</dd></div><div><dt>Assinaram</dt><dd className="num">{r.paid}</dd></div><div><dt>Suas moedas</dt><dd className="num" data-testid="ref-coins">{r.coins}</dd></div></dl>
    {r.can_add && <form className="rf-a" onSubmit={add}><label htmlFor="rf-in">Alguém indicou você? Coloque o código</label><div className="row"><input id="rf-in" value={code} maxLength={12} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="Ex.: K7M2PQ" onChange={(e) => { setCode(e.target.value.toUpperCase()); setMsg(null); }} data-testid="ref-in" /><button className="btn s" disabled={busy || code.trim().length < 6} data-testid="ref-add">Salvar</button></div></form>}
    {msg && <p role="status" data-testid="ref-msg">{msg}</p>}</section>);
}
