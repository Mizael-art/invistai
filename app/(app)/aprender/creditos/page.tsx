import type { Metadata } from "next";
import Link from "next/link";
import { CreditCoin } from "@/features/credits/Coin";
import { ReferralCard, UseCoin } from "@/features/credits/Referral";
import { COST, CREDITS, PLAN_IDS, PLANS } from "@/lib/plans";
import { getSessionUser } from "@/services/session";
import { aiCredits, myReferral } from "@/services/subscription";

export const metadata: Metadata = { title: "TRADEON Credits — Aprender" };
export const dynamic = "force-dynamic";
const n = (v: number) => v.toLocaleString("pt-BR");
/** O que são os créditos, quanto a pessoa tem agora, como renovam e como ganhar Reset Coins indicando amigos. */
export default async function Creditos() {
  const user = await getSessionUser(), [c, r] = user ? await Promise.all([aiCredits(), myReferral()]) : [null, null], pct = c ? Math.max(0, Math.min(1, c.dayLeft / c.dayMax)) : 0, R = 70, L = 2 * Math.PI * R;
  return (<div className="cr-pg">
    <nav className="gd-crumb"><Link href="/aprender">Aprender</Link> <span aria-hidden>›</span> <span>TRADEON Credits</span></nav>
    <section className="cr-hero" data-testid="credits-hero">
      {c ? <><div className="cr-ring" role="img" aria-label={`${c.dayLeft} de ${c.dayMax} créditos hoje`}><svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r={R} /><circle cx="80" cy="80" r={R} className="v" strokeDasharray={`${L * pct} ${L}`} transform="rotate(-90 80 80)" /></svg><div><CreditCoin size={24} /><b className="num">{n(c.dayLeft)}</b><small>de {n(c.dayMax)} hoje</small></div></div>
        <div className="cr-ht"><h1>TRADEON Credits</h1><p>São eles que fazem a IA trabalhar para você.</p>{c.weekMax !== null && <div className="cr-w"><span>Na semana</span><b className="num">{n(c.weekLeft!)} de {n(c.weekMax)}</b><i><u style={{ width: `${(c.weekLeft! / c.weekMax) * 100}%` }} /></i></div>}</div></>
        : <div className="cr-ht"><CreditCoin size={56} /><h1>TRADEON Credits</h1><p>São eles que fazem a IA trabalhar para você. Toda conta grátis ganha {CREDITS.free.day} por dia.</p>{!user && <Link className="btn" href="/cadastro">Criar conta grátis</Link>}</div>}
    </section>
    <section><h2>Quanto custa usar a IA</h2><ul className="cr-cost"><li><b className="num">{COST.message}</b><div><b>Mensagem</b><span>Uma pergunta para a IA</span></div></li><li><b className="num">{COST.analysis}</b><div><b>Análise</b><span>Um gráfico ou uma busca de trade</span></div></li><li><b className="num">{COST.bot}</b><div><b>Robô</b><span>A IA monta e testa um robô para você</span></div></li></ul><p className="mt">Se a IA falhar, você não paga nada.</p></section>
    <section><h2>Quando eles voltam</h2><p>Os créditos do dia voltam à meia-noite. Os da semana voltam na segunda-feira, no horário de Brasília. O que sobra não acumula.</p></section>
    <section><h2>Quanto cada plano tem</h2><div className="card cr-pl"><table><thead><tr><th>Plano</th><th>Por dia</th><th>Por semana</th></tr></thead><tbody>{PLAN_IDS.map((p) => <tr key={p} className={c?.plan === p ? "on" : ""}><td>{PLANS[p].name}{c?.plan === p && <small>seu plano</small>}</td><td className="num">{n(CREDITS[p].day)}</td><td className="num">{CREDITS[p].week === null ? "sem teto" : `até ${n(CREDITS[p].week!)}`}</td></tr>)}</tbody></table></div>{c?.plan !== "max" && <Link className="btn s" href="/assinatura">Ver planos</Link>}</section>
    <section className="cr-rs" data-testid="reset-card"><CreditCoin size={60} reset /><div><h2>Reset Coin</h2><p>Uma moeda que enche seus créditos na hora, os do dia e os da semana. Ela não vence: guarde e use quando precisar.</p>{r && <p className="cr-have">Você tem <b className="num">{r.coins}</b> {r.coins === 1 ? "moeda" : "moedas"}</p>}{r && c && <UseCoin coins={r.coins} full={c.dayUsed === 0 && c.weekUsed === 0} />}</div></section>
    {r ? <ReferralCard r={r} /> : !user && <section><h2>Indique e ganhe</h2><p>Quando alguém que você indicou assina qualquer plano, você ganha 3 Reset Coins. Crie sua conta para pegar o seu código.</p></section>}
    <p className="src">Vale 1 prêmio por pessoa indicada, depois do primeiro pagamento confirmado. Se ela receber o dinheiro de volta, as moedas são retiradas. Créditos e moedas não valem dinheiro e não podem ser vendidos.</p>
  </div>);
}
