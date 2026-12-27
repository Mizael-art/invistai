"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { secureFetch } from "@/features/security/secureFetch";
import { FIXED_USD, panelStart, shareOf, STRATEGIES, STRATEGY_NAME, type Strategy } from "@/lib/autoPanel";
import { parseMoney } from "@/lib/calc/compound";

export interface PanelConn { id: string; name: string; demo: boolean; ok: boolean; equity: number | null; on: Strategy[]; capital: number | null }
const INFO: Record<Strategy, { icon: string; text: string; test?: string }> = {
  vip: { icon: "vip", text: "Os trades publicados pela equipe. Arrisca 1% da parte dela por trade." },
  bot: { icon: "bot", text: "Tendência no 4h, até 3 trades abertos. Para no mês em +10% ou −10%.", test: "bot" },
  claude: { icon: "sparkle", text: "A Claude analisa e só entra com confirmação. Para no mês em −10%.", test: "claude" },
  ia24: { icon: "radar", text: "Lê as criptos mais negociadas o dia todo. Para no mês em −5%.", test: "ia24" },
};
const HIST: Record<Strategy, string> = { vip: "/calls", bot: "/bot", claude: "/claude", ia24: "/ia-24h" };
const ERR: Record<string, string> = { auto_real_locked: "Bot, Claude e IA 24h ainda só funcionam na conta demo.", trade_permission_required: "Sua chave não permite negociar futuros. Crie outra na corretora, sem saque, e conecte de novo.", plan_required: "Os métodos automáticos são do plano Max.", invalid: "Use um valor de pelo menos US$ 5.", "2fa_setup_required": "Para a conta real, ative antes a verificação em duas etapas em Perfil → Segurança.", "2fa_required": "Confirme o código do app autenticador para ligar na conta real.", rate_limited: "Muitas tentativas. Aguarde um minuto." };
const usd = (v: number) => `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Liga e desliga cada método na conta escolhida. O capital é dividido em partes iguais entre os ligados.
 *  A chave grava na hora. Ligar na conta real é a exceção: pede um toque de confirmação, porque mexe com dinheiro de verdade. */
export function AutoPanel({ conns, paid }: { conns: PanelConn[]; paid: boolean }) {
  const router = useRouter(), usable = conns.filter((c) => c.ok), first = usable.length ? usable[panelStart(usable)] : undefined;
  const [pick, setPick] = useState(first?.id ?? ""), c = usable.find((x) => x.id === pick) ?? first, [on, setOn] = useState<Strategy[]>(c?.on ?? []), [cap, setCap] = useState(c?.capital ? String(c.capital).replace(".", ",") : ""), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [ok, setOk] = useState(false);
  const saved = c ? `${c.id}|${c.on.join()}|${c.capital ?? ""}` : "";
  const fila = useRef<Promise<unknown>>(Promise.resolve()), espera = useRef(0);
  useEffect(() => { if (c && !espera.current) setOn(c.on); }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps -- o servidor manda: volta ao que está gravado
  useEffect(() => { if (c) setCap(c.capital ? String(c.capital).replace(".", ",") : ""); }, [c?.id, c?.capital]); // eslint-disable-line react-hooks/exhaustive-deps -- não apaga o valor que a pessoa está digitando
  if (!paid) { const lig = usable.filter((x) => x.on.length); return (<div className="cld" data-testid="ap-locked"><section className="card a24-lock"><h2>Os métodos automáticos são do plano Max</h2><p className="mt">Nele você liga Calls VIP, Bot, Claude e IA 24h para operar por você, na demo ou na conta real, conforme o método. Enquanto isso, veja o histórico de cada um.</p><Link className="btn" href="/assinatura">Ver planos</Link></section>
    {!!lig.length && <section className="card"><p style={{ marginTop: 0 }}>Você ainda tem métodos marcados na {lig[0].name}, mas eles não abrem trades novos no seu plano.</p>{err && <p className="note" role="alert">{err}</p>}<button type="button" className="btn s d" disabled={busy} onClick={() => save([], c!.capital)} data-testid="ap-off">Desligar tudo</button></section>}
    <section className="card"><h2 className="cv-h">Histórico</h2><div className="ap-l">{STRATEGIES.map((k) => <div key={k} className="ap-i"><span className="plan-ic" aria-hidden="true"><Icon name={INFO[k].icon} size={20} /></span><div><b>{STRATEGY_NAME[k]}</b><p className="mt">{INFO[k].text}</p></div><Link className="btn s" href={HIST[k]}>Ver</Link></div>)}</div></section></div>); }
  if (!c) return <section className="card" data-testid="ap-empty"><h2 className="cv-h">Você ainda não tem uma conta pronta</h2><p className="mt">Crie a conta demo, com dinheiro fictício, para ligar os métodos sem risco.</p><Link className="btn" href="/corretora">Criar conta demo</Link></section>;
  const vipEm = usable.find((x) => x.id !== c.id && x.on.includes("vip"));
  const lock = (k: Strategy) => (k !== "vip" && !c.demo ? "Só na conta demo" : null);
  const capital = cap.trim() ? parseMoney(cap) : null, share = c.equity !== null && on.length ? shareOf(c.equity, { n: on.length, capital }) : null, novos = on.filter((k) => !c.on.includes(k)), confirma = !c.demo && novos.length > 0, capDirty = capital !== c.capital, low = c.equity !== null && c.equity < FIXED_USD;
  const flip = (k: Strategy) => { const off = on.includes(k), list = off ? on.filter((x) => x !== k) : STRATEGIES.filter((x) => x === k || on.includes(x)); setOk(false); setErr(null); setOn(list); if (c.demo) save(list, c.capital); else if (off && c.on.includes(k)) save(c.on.filter((x) => x !== k), c.capital, list); };
  // uma gravação por vez, na ordem dos toques; a tela só volta a seguir o servidor quando a fila acaba
  function save(list: Strategy[], capital: number | null, show = list) { espera.current++; setBusy(true); fila.current = fila.current.then(() => grava(list, capital, show)).finally(() => { if (!--espera.current) { setBusy(false); router.refresh(); } }); }
  async function grava(list: Strategy[], capital: number | null, show: Strategy[]) {
    if (capital !== null && !(capital >= FIXED_USD)) { setErr(ERR.invalid); return; }
    setErr(null); const r = await secureFetch("/api/automatico", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: c!.id, strategies: list, capital }) }).catch(() => null), j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok) { setErr(ERR[j.error] ?? "Não foi possível salvar agora. Tente de novo."); if (espera.current === 1) setOn(c!.on); return; } if (espera.current === 1) setOn(show); setOk(true);
  }
  return (<div className="cld" data-testid="auto-panel">
    <section className="card"><h2 className="cv-h">Em qual conta?</h2>
      <fieldset className="va-c" style={{ margin: 0 }}><legend className="sr-only">Conta</legend>{usable.map((x) => <label key={x.id} className={x.id === c.id ? "on" : ""}><input type="radio" name="ap-conta" checked={x.id === c.id} onChange={() => { setPick(x.id); setErr(null); setOk(false); }} data-testid={x.demo ? "ap-demo" : "ap-real"} /><span><b>{x.name}</b><small className="src">{x.demo || /testnet/.test(x.name) ? "Dinheiro fictício" : "Dinheiro de verdade"} · {x.equity === null ? "saldo indisponível agora" : usd(x.equity)}</small></span><em className={x.on.length ? "on" : ""} data-testid={x.demo ? "ap-n-demo" : "ap-n-real"}>{x.on.length ? `${x.on.length} ${x.on.length === 1 ? "ligado" : "ligados"}` : "Nada ligado"}</em></label>)}</fieldset>
      {low && <p className="note warn" role="status" data-testid="ap-low" style={{ marginBottom: 0 }}>Esta conta tem menos de US$ 5. Nenhum trade será aberto até você colocar saldo.</p>}</section>
    <section className="card"><h2 className="cv-h">O que deve operar por você?</h2>
      <div className="ap-l">{STRATEGIES.map((k) => { const l = lock(k), v = on.includes(k); return (<div key={k} className={`ap-i ${v ? "on" : ""}`}><span className="plan-ic" aria-hidden="true"><Icon name={INFO[k].icon} size={20} /></span>
        <div><b>{STRATEGY_NAME[k]}</b><p className="mt">{INFO[k].text}</p>{l ? <span className="src">{l}</span> : k === "vip" && !v && vipEm ? <span className="src" data-testid="ap-vip-em">Está ligado na {vipEm.name}. Opera em uma conta por vez: ligar aqui desliga lá.</span> : v && share !== null ? <span className="ap-v num" data-testid={`ap-share-${k}`}>{usd(share)}</span> : null}{INFO[k].test && <Link className="src" href={`/testar?m=${INFO[k].test}`}>Ver no passado</Link>}</div>
        <button type="button" role="switch" aria-checked={v} aria-label={`${STRATEGY_NAME[k]}`} disabled={!!l && !v} className="ap-s" onClick={() => flip(k)} data-testid={`ap-${k}`}><i /></button></div>); })}</div>
      {err && <p className="note" role="alert" data-testid="ap-err" style={{ margin: "14px 0 0" }}>{err}</p>}
      {confirma ? <div className="ap-c" data-testid="ap-confirm"><p>Falta confirmar: {novos.map((k) => STRATEGY_NAME[k]).join(", ")} vai operar com <b>dinheiro de verdade</b> na {c.name}.</p><button type="button" className="btn" disabled={busy} onClick={() => save(on, c.capital)} data-testid="ap-save">{busy ? "Salvando…" : "Ligar na conta real"}</button></div>
        : <p className="ap-st" role="status" data-testid="ap-ok">{busy ? "Salvando…" : err ? "" : on.length ? <><Icon name="check" size={18} />{ok ? "Salvo na sua conta." : "Está salvo na sua conta."} Pode fechar o app, continua ligado.</> : ok ? "Tudo desligado." : "Toque em uma chave para ligar. Ela salva sozinha."}</p>}
      {!!c.on.length && <button type="button" className="btn s d" disabled={busy} onClick={() => save([], c.capital)} data-testid="ap-off">Desligar tudo</button>}</section>
    <section className="card"><div className="field"><label htmlFor="ap-cap">Quanto usar desta conta (US$)</label><input id="ap-cap" inputMode="decimal" placeholder={c.equity === null ? "Conta toda" : `Conta toda: ${usd(c.equity)}`} value={cap} onChange={(e) => { setCap(e.target.value); setOk(false); }} maxLength={14} /></div>
      <p data-testid="ap-sum" aria-live="polite" style={{ margin: "0 0 14px" }}>{!on.length ? "Nenhum método ligado." : share === null ? `Dividido em ${on.length} ${on.length === 1 ? "parte" : "partes iguais"}.` : on.length === 1 ? <>{STRATEGY_NAME[on[0]]} opera com <b className="num">{usd(share)}</b>.</> : <>Dividido em {on.length} partes iguais de <b className="num">{usd(share)}</b>.</>}</p>
      {capDirty && <button type="button" className="btn" disabled={busy} onClick={() => save(c.on, capital)} data-testid="ap-cap-save">{busy ? "Salvando…" : "Salvar valor"}</button>}</section>
    <section className="card"><h2 className="cv-h">Como funciona</h2><ul className="ap-r">
      <li>Cada trade usa a mesma proporção do método, sobre a parte dele. Se der menos que o mínimo da corretora, abre com US$ 5 fixos.</li>
      <li>Com menos de US$ 5 na conta, nada é aberto e você recebe um aviso.</li>
      <li>Você recebe uma notificação quando um trade abre, fecha ou não pode ser aberto.</li>
      <li>Se dois métodos escolherem a mesma moeda, só o primeiro abre.</li>
      <li>Ao desligar, os trades já abertos ficam com você, com o stop.</li>
      <li>Bot, Claude e IA 24h ainda estão em teste e só operam na conta demo.</li></ul></section>
  </div>);
}
