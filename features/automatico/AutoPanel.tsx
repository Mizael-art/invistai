"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { secureFetch } from "@/features/security/secureFetch";
import { FIXED_USD, shareOf, STRATEGIES, STRATEGY_NAME, type Strategy } from "@/lib/autoPanel";
import { parseMoney } from "@/lib/calc/compound";

export interface PanelConn { id: string; name: string; demo: boolean; ok: boolean; equity: number | null; on: Strategy[]; capital: number | null }
const INFO: Record<Strategy, { icon: string; text: string; test?: string }> = {
  vip: { icon: "vip", text: "Os trades publicados pela equipe. Arrisca 1% da parte dela por trade." },
  bot: { icon: "bot", text: "Tendência no 4h, até 3 trades abertos. Para no mês em +10% ou −10%.", test: "bot" },
  claude: { icon: "sparkle", text: "A Claude analisa e só entra com confirmação. Para no mês em −10%.", test: "claude" },
  ia24: { icon: "radar", text: "Lê as criptos mais negociadas o dia todo. Para no mês em −5%.", test: "ia24" },
};
const ERR: Record<string, string> = { auto_real_locked: "Bot, Claude e IA 24h ainda só funcionam na conta demo.", trade_permission_required: "Sua chave não permite negociar futuros. Crie outra na corretora, sem saque, e conecte de novo.", plan_required: "Calls VIP e IA 24h são dos planos Pro e Max.", invalid: "Use um valor de pelo menos US$ 5.", "2fa_setup_required": "Para a conta real, ative antes a verificação em duas etapas em Perfil → Segurança.", "2fa_required": "Confirme o código do app autenticador para ligar na conta real.", rate_limited: "Muitas tentativas. Aguarde um minuto." };
const usd = (v: number) => `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Liga e desliga cada método na conta escolhida. O capital é dividido em partes iguais entre os ligados. Só grava ao tocar em Salvar. */
export function AutoPanel({ conns, paid }: { conns: PanelConn[]; paid: boolean }) {
  const router = useRouter(), usable = conns.filter((c) => c.ok), first = usable.find((c) => c.on.length) ?? usable.find((c) => c.demo) ?? usable[0];
  const [pick, setPick] = useState(first?.id ?? ""), c = usable.find((x) => x.id === pick) ?? first, [on, setOn] = useState<Strategy[]>(c?.on ?? []), [cap, setCap] = useState(c?.capital ? String(c.capital).replace(".", ",") : ""), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [ok, setOk] = useState(false);
  const saved = c ? `${c.id}|${c.on.join()}|${c.capital ?? ""}` : "";
  useEffect(() => { if (c) { setOn(c.on); setCap(c.capital ? String(c.capital).replace(".", ",") : ""); } }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps -- o servidor manda: volta ao que está gravado
  if (!c) return <section className="card" data-testid="ap-empty"><h2 className="cv-h">Você ainda não tem uma conta pronta</h2><p className="mt">Crie a conta demo, com dinheiro fictício, para ligar os métodos sem risco.</p><Link className="btn" href="/corretora">Criar conta demo</Link></section>;
  const lock = (k: Strategy) => (k !== "vip" && !c.demo ? "Só na conta demo" : !paid && (k === "vip" || k === "ia24") ? "Plano Pro ou Max" : null);
  const capital = cap.trim() ? parseMoney(cap) : null, share = c.equity !== null && on.length ? shareOf(c.equity, { n: on.length, capital }) : null, dirty = [...on].sort().join() !== [...c.on].sort().join() || capital !== c.capital, low = c.equity !== null && c.equity < FIXED_USD;
  const flip = (k: Strategy) => { setOk(false); setOn((v) => (v.includes(k) ? v.filter((x) => x !== k) : STRATEGIES.filter((x) => x === k || v.includes(x)))); };
  async function save(list: Strategy[]) {
    if (capital !== null && !(capital >= FIXED_USD)) { setErr(ERR.invalid); return; }
    setBusy(true); setErr(null); setOk(false); const r = await secureFetch("/api/automatico", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: c!.id, strategies: list, capital }) }).catch(() => null), j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (!r?.ok) { setErr(ERR[j.error] ?? "Não foi possível salvar agora. Tente de novo."); return; } setOn(list); setOk(true); router.refresh();
  }
  return (<div className="cld" data-testid="auto-panel">
    <section className="card"><h2 className="cv-h">Em qual conta?</h2>
      <fieldset className="va-c" style={{ margin: 0 }}><legend className="sr-only">Conta</legend>{usable.map((x) => <label key={x.id} className={x.id === c.id ? "on" : ""}><input type="radio" name="ap-conta" checked={x.id === c.id} onChange={() => { setPick(x.id); setErr(null); setOk(false); }} data-testid={x.demo ? "ap-demo" : "ap-real"} /><span><b>{x.name}</b><small className="src">{x.demo || /testnet/.test(x.name) ? "Dinheiro fictício" : "Dinheiro de verdade"} · {x.equity === null ? "saldo indisponível agora" : usd(x.equity)}</small></span></label>)}</fieldset>
      {low && <p className="note warn" role="status" data-testid="ap-low" style={{ marginBottom: 0 }}>Esta conta tem menos de US$ 5. Nenhum trade será aberto até você colocar saldo.</p>}</section>
    <section className="card"><h2 className="cv-h">O que deve operar por você?</h2>
      <div className="ap-l">{STRATEGIES.map((k) => { const l = lock(k), v = on.includes(k); return (<div key={k} className={`ap-i ${v ? "on" : ""}`}><span className="plan-ic" aria-hidden="true"><Icon name={INFO[k].icon} size={20} /></span>
        <div><b>{STRATEGY_NAME[k]}</b><p className="mt">{INFO[k].text}</p>{l ? <span className="src">{l}</span> : v && share !== null ? <span className="ap-v num" data-testid={`ap-share-${k}`}>{usd(share)}</span> : null}{INFO[k].test && <Link className="src" href={`/testar?m=${INFO[k].test}`}>Ver no passado</Link>}</div>
        <button type="button" role="switch" aria-checked={v} aria-label={`${STRATEGY_NAME[k]}`} disabled={busy || (!!l && !v)} className="ap-s" onClick={() => flip(k)} data-testid={`ap-${k}`}><i /></button></div>); })}</div></section>
    <section className="card"><div className="field"><label htmlFor="ap-cap">Quanto usar desta conta (US$)</label><input id="ap-cap" inputMode="decimal" placeholder={c.equity === null ? "Conta toda" : `Conta toda: ${usd(c.equity)}`} value={cap} onChange={(e) => { setCap(e.target.value); setOk(false); }} maxLength={14} /></div>
      <p data-testid="ap-sum" aria-live="polite" style={{ margin: "0 0 14px" }}>{!on.length ? "Nenhum método ligado." : share === null ? `Dividido em ${on.length} ${on.length === 1 ? "parte" : "partes iguais"}.` : on.length === 1 ? <>{STRATEGY_NAME[on[0]]} opera com <b className="num">{usd(share)}</b>.</> : <>Dividido em {on.length} partes iguais de <b className="num">{usd(share)}</b>.</>}</p>
      {err && <p className="note" role="alert" data-testid="ap-err">{err}</p>}{ok && !dirty && <p className="note" role="status" data-testid="ap-ok">{c.on.length || on.length ? "Salvo. Os próximos trades já entram na sua conta." : "Tudo desligado."}</p>}
      <div className="row"><button type="button" className="btn" disabled={busy || !dirty} onClick={() => save(on)} data-testid="ap-save">{busy ? "Salvando…" : dirty ? "Salvar" : "Salvo"}</button>{!!c.on.length && <button type="button" className="btn s d" disabled={busy} onClick={() => save([])} data-testid="ap-off">Desligar tudo</button>}</div></section>
    <section className="card"><h2 className="cv-h">Como funciona</h2><ul className="ap-r">
      <li>Cada trade usa a mesma proporção do método, sobre a parte dele. Se der menos que o mínimo da corretora, abre com US$ 5 fixos.</li>
      <li>Com menos de US$ 5 na conta, nada é aberto e você recebe um aviso.</li>
      <li>Você recebe uma notificação quando um trade abre, fecha ou não pode ser aberto.</li>
      <li>Se dois métodos escolherem a mesma moeda, só o primeiro abre.</li>
      <li>Ao desligar, os trades já abertos ficam com você, com o stop.</li>
      <li>Bot, Claude e IA 24h ainda estão em teste e só operam na conta demo.</li></ul></section>
  </div>);
}
