"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { secureFetch } from "@/features/security/secureFetch";

export interface AutoConn { id: string; name: string; demo: boolean; ok: boolean; on: boolean; split?: boolean; seen: boolean; maxRisk: number }
export interface AutoLog { id: string; symbol: string; side: string; status: string; reason: string | null; when: string }
const ERR: Record<string, string> = { trade_permission_required: "Sua chave não permite negociar futuros. Crie outra na corretora, sem saque, e conecte de novo.", plan_required: "As calls automáticas são do plano Max.", invalid: "Informe uma perda máxima de pelo menos 1 USDT.", "2fa_setup_required": "Para a conta real, ative antes a verificação em duas etapas em Perfil → Segurança.", "2fa_required": "Confirme o código do app autenticador para ligar na conta real.", rate_limited: "Muitas tentativas. Aguarde um minuto." };
export const COPY_ST: Record<string, string> = { opening: "Abrindo", open: "Aberta", closing: "Fechando", closed: "Fechada", skipped: "Não copiada", error: "Erro" };
export const CopyLog = ({ log }: { log: AutoLog[] }) => (log.length ? <details><summary>Últimas cópias</summary><ul className="va-l">{log.map((x) => <li key={x.id}><b>{x.symbol.replace("USDT", "")}</b> {x.side === "long" ? "Long" : "Short"} · {COPY_ST[x.status] ?? x.status} <span className="src">{x.when}</span>{x.reason && <span className="src va-r">{x.reason}</span>}</li>)}</ul></details> : null);

/** Calls VIP automáticas: escolhe conta real ou demo, define a perda máxima e liga. Na primeira visita com corretora conectada, a janela abre sozinha. */
export function VipAuto({ conns, log }: { conns: AutoConn[]; log: AutoLog[] }) {
  const router = useRouter(), usable = conns.filter((c) => c.ok), on = conns.find((c) => c.on), real = usable.find((c) => !c.demo);
  const [ask, setAsk] = useState(!on && !!real && !real.seen), [pick, setPick] = useState((real ?? usable[0])?.id ?? ""), sel = usable.find((c) => c.id === pick) ?? usable[0], [risk, setRisk] = useState<string | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const val = risk ?? String(Math.min(sel?.maxRisk ?? 20, 20)), post = (body: unknown) => secureFetch("/api/vip-auto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const no = () => { setAsk(false); setErr(null); if (real && !real.seen) void post({ dismiss: true }); };
  async function set(id: string, turn: boolean) {
    const n = Number(val.replace(",", ".")); if (turn && !(n >= 1)) { setErr(ERR.invalid); return; }
    setBusy(true); setErr(null); const r = await post({ id, on: turn, ...(turn ? { maxRiskUsd: n } : {}) }).catch(() => null), j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (!r?.ok) { setErr(ERR[j.error] ?? "Não foi possível salvar agora. Tente de novo."); return; } setAsk(false); router.refresh();
  }
  return (<>
    <section className="card va" data-testid="vip-auto"><div className="va-t"><div><b>Calls automáticas</b><span className="src">{on?.split ? <>Ligadas no painel <Link href="/automatico">Automático</Link>, com 1% a 5% da conta por trade</> : on ? `Ligadas na ${on.demo ? "conta demo" : on.name} · cada call usa de 1% a 5% da conta` : "O TRADEON abre e fecha as calls por você, na conta demo ou na sua corretora."}</span></div>
      {on ? <button type="button" className="btn s" disabled={busy} onClick={() => set(on.id, false)} data-testid="va-off">Desligar</button> : <button type="button" className="btn" onClick={() => setAsk(true)} data-testid="va-open">Ativar</button>}</div>
      {on && err && <p className="note" role="alert">{err}</p>}{!on && <p className="src" style={{ margin: "10px 0 0" }}>Quer ligar junto o Bot, a Claude e a IA 24h? Use o painel <Link href="/automatico">Automático</Link>.</p>}<CopyLog log={log} /></section>
    {ask && <div className="modal-bg tbs-bg" onClick={(e) => { if (e.target === e.currentTarget) no(); }} onKeyDown={(e) => { if (e.key === "Escape") no(); }}><div className="tbs" role="dialog" aria-modal="true" aria-labelledby="va-h" data-testid="va-dialog">
      <h2 id="va-h">Abrir e fechar as calls VIP por você?</h2>
      {!sel ? <><p className="mt">Você ainda não tem uma conta pronta para isso. Crie a conta demo ou conecte sua corretora com uma chave que permita negociar futuros.</p><div className="row"><button type="button" className="btn s" onClick={no}>Agora não</button><Link className="btn" href="/corretora">Abrir Ativos</Link></div></> : <>
        <p className="mt">Quando a equipe publicar uma call, o TRADEON abre o trade na conta escolhida, com stop, e fecha quando a call for encerrada.</p>
        <fieldset className="va-c"><legend>Em qual conta?</legend>{usable.map((c) => <label key={c.id} className={c.id === sel.id ? "on" : ""}><input type="radio" name="va-conta" checked={c.id === sel.id} onChange={() => { setPick(c.id); setRisk(null); }} data-testid={c.demo ? "va-demo" : "va-real"} /><span><b>{c.demo ? "Conta demo" : c.name}</b><small className="src">{c.demo || /testnet/.test(c.name) ? "Dinheiro fictício, para testar" : "Dinheiro de verdade"}</small></span></label>)}</fieldset>
        {!real && <p className="src">Para usar dinheiro de verdade, conecte sua corretora em <Link href="/corretora">Ativos</Link>.</p>}
        <label className="af"><span>Perda máxima por call (USDT)</span><input inputMode="decimal" value={val} onChange={(e) => setRisk(e.target.value)} data-testid="va-risk" /></label>
        <p className="src">Cada call usa como margem a mesma % do trade original, de 1% a 5% do total da sua conta. Se der menos de US$ 5, abre com US$ 5. Este valor é só um teto extra de perda; em movimentos bruscos ela pode passar um pouco. Ao desligar, o que já estiver aberto fica com você.</p>
        {err && <p className="note" role="alert" data-testid="va-err">{err}</p>}
        <div className="row"><button type="button" className="btn s" disabled={busy} onClick={no} data-testid="va-no">Não, obrigado</button><button type="button" className="btn" disabled={busy} onClick={() => set(sel.id, true)} data-testid="va-on">{busy ? "Ligando…" : "Ligar"}</button></div></>}</div></div>}
  </>);
}
