"use client";
import { useState } from "react";
import { PLAN_IDS, PLANS, brl, type PlanId } from "@/lib/plans";

type L = Record<string, string>;
type Lang = "pt" | "en";
type Cell = boolean | string;
/** Textos da tela de planos. Só recursos que existem hoje no app (o servidor é quem libera cada um). */
const T = {
  pt: {
    month: "Mensal", year: "Anual", save: "até 37% off", perMonth: "/mês", perYear: "/ano", eqMonth: "equivale a {v}/mês", saveYear: "economize {v} por ano",
    popular: "Recomendado", complete: "Completo", free: "Grátis para sempre", yearSoon: "Anual em breve",
    tag: { free: "Para treinar sem risco e ver como funciona", pro: "Para usar a IA, criar robôs e operar na sua corretora", max: "Para seguir as Calls VIP e deixar o automático trabalhar" },
    top: {
      free: ["Conta demo: preço real, dinheiro fictício", "50 créditos de IA por dia", "Robôs Grid, DCA e Combo na demo", "Mercado, gráficos, notícias e alertas", "Comunidade, aulas e histórico da IA 24h, Claude e Bot"],
      pro: ["Tudo do Free", "400 créditos de IA por dia, até 1.600 por semana", "TRADEON AI e IA do gráfico", "Oportunidades: a IA procura trades para você", "Sua Bybit ou Binance conectada, com ordens pelo app", "Crie robôs e use na demo ou na conta real", "A IA monta o robô para você: moeda, método e configuração", "Publique seus robôs na vitrine", "Histórico das Calls VIP"],
      max: ["Tudo do Pro", "800 créditos de IA por dia, até 4.000 por semana", "Calls VIP ao vivo: entrada, stop e alvo", "Calls VIP automáticas, na demo ou na conta real", "Bot, Claude e IA 24h operando na sua demo", "IA 24h ao vivo, com aviso de cada trade"],
    },
    cmpTitle: "Compare os planos", feature: "Recurso",
    rows: [
      ["Créditos de IA por dia", "30", "300", "500"], ["Créditos de IA por semana", "—", "até 1.200", "até 2.500"],
      ["Mercado, gráficos e notícias", true, true, true], ["Conta demo com ordens e robôs", true, true, true], ["Alertas de preço e notificações", true, true, true], ["Comunidade, ranking e aulas", true, true, true],
      ["TRADEON AI e IA do gráfico", true, true, true], ["Oportunidades IA", false, true, true], ["Conectar corretora (Bybit/Binance)", false, true, true], ["Ordens na conta real, com stop e alvo", false, true, true],
      ["Robôs Grid, DCA e Combo na conta real", false, true, true], ["Publicar robôs na vitrine", false, true, true], ["IA que monta robôs para você", false, true, true],
      ["Calls VIP", false, "Histórico", "Ao vivo"], ["Calls VIP automáticas (demo ou real)", false, false, true], ["IA 24h", "Histórico", "Histórico", "Ao vivo + avisos"], ["Claude e Bot", "Histórico", "Histórico", "Ao vivo"], ["Ligar Bot, Claude e IA 24h na sua demo", false, false, true],
    ] as [string, Cell, Cell, Cell][],
    trust: ["7 dias para desistir, com todo o dinheiro de volta", "Cancele quando quiser, sem multa", "Suas chaves de API ficam cifradas e sem saque", "Você continua com acesso até o fim do período pago"],
    faqTitle: "Perguntas frequentes",
    faq: [
      ["Posso testar antes de pagar?", "Sim. O plano Free tem conta demo completa: você define o saldo e usa ordens, robôs e a mesma tela da conta real, sem arriscar dinheiro."],
      ["Qual a diferença entre Pro e Max?", "O Pro é para analisar com a IA, criar robôs e operar na sua corretora. O Max tem mais créditos e libera as Calls VIP ao vivo, a cópia automática delas e o Bot, a Claude e a IA 24h operando na sua demo."],
      ["Como funcionam os créditos?", "Cada mensagem para a IA custa 10 créditos, cada análise custa 30 e um robô montado pela IA custa 50. Os créditos do dia voltam à meia-noite e os da semana na segunda-feira, no horário de Brasília. Se a IA falhar, você não paga. O que sobra não acumula."],
      ["O que opera sozinho?", "Só o que você ligar. Na conta real, hoje: Calls VIP automáticas (Max) e robôs Grid, DCA e Combo (Pro e Max). Bot, Claude e IA 24h ainda estão em teste e operam só na conta demo, no Max."],
      ["O TRADEON mexe no meu dinheiro?", "Não. O dinheiro fica na sua corretora. O app usa uma chave de API sem permissão de saque. Ordem manual pede sua confirmação, e automação só funciona se você ligar."],
      ["Como funciona o plano anual?", "Você paga um valor único com desconto (Pro R$ 299 e Max R$ 599 por ano, cerca de 37% a menos que pagar mês a mês) e renova depois de um ano."],
      ["Posso trocar de plano ou cancelar?", "Sim, quando quiser, em Gerenciar assinatura. O acesso continua até o fim do período pago. Se desistir em até 7 dias depois de assinar, devolvemos todo o valor."],
      ["O app garante lucro?", "Não. Operar com alavancagem é arriscado e resultado passado não garante resultado futuro. Veja o histórico real da IA em Desempenho."],
    ] as [string, string][],
  },
  en: {
    month: "Monthly", year: "Yearly", save: "up to 37% off", perMonth: "/mo", perYear: "/yr", eqMonth: "same as {v}/mo", saveYear: "save {v} a year",
    popular: "Recommended", complete: "Complete", free: "Free forever", yearSoon: "Yearly coming soon",
    tag: { free: "Practice risk-free and see how it works", pro: "Use the AI, build bots and trade on your exchange", max: "Follow the VIP Calls and let automation work" },
    top: {
      free: ["Demo account: real prices, play money", "50 AI credits a day", "Grid, DCA and Combo bots on demo", "Markets, charts, news and alerts", "Community, lessons and the 24/7 AI, Claude and Bot history"],
      pro: ["Everything in Free", "400 AI credits a day, up to 1,600 a week", "TRADEON AI and chart AI", "Opportunities: the AI looks for trades for you", "Your Bybit or Binance connected, with orders from the app", "Build bots and use them on demo or on the real account", "Publish your bots to the showcase", "VIP Calls history"],
      max: ["Everything in Pro", "800 AI credits a day, up to 4,000 a week", "Live VIP Calls: entry, stop and target", "Automatic VIP Calls, on demo or real account", "Bot, Claude and the 24/7 AI trading on your demo", "Live 24/7 AI, with an alert for each trade"],
    },
    cmpTitle: "Compare plans", feature: "Feature",
    rows: [
      ["AI credits a day", "30", "300", "500"], ["AI credits a week", "—", "up to 1,200", "up to 2,500"],
      ["Markets, charts and news", true, true, true], ["Demo account with orders and bots", true, true, true], ["Price alerts and notifications", true, true, true], ["Community, ranking and lessons", true, true, true],
      ["TRADEON AI and chart AI", true, true, true], ["AI Opportunities", false, true, true], ["Connect an exchange (Bybit/Binance)", false, true, true], ["Real-account orders with stop and target", false, true, true],
      ["Grid, DCA and Combo bots on the real account", false, true, true], ["Publish bots to the showcase", false, true, true],
      ["VIP Calls", false, "History", "Live"], ["Automatic VIP Calls (demo or real)", false, false, true], ["24/7 AI", "History", "History", "Live + alerts"], ["Claude and Bot", "History", "History", "Live"], ["Turn on Bot, Claude and 24/7 AI on your demo", false, false, true],
    ] as [string, Cell, Cell, Cell][],
    trust: ["7 days to change your mind, full refund", "Cancel anytime, no fees", "API keys encrypted, no withdrawals", "Access until the end of the paid period"],
    faqTitle: "FAQ",
    faq: [
      ["Can I try before paying?", "Yes. Free includes a full demo account: set your balance and use orders, bots and the same screen as the real account."],
      ["Pro vs Max?", "Pro is for analyzing with AI, building bots and trading on your exchange. Max has more credits and unlocks live VIP Calls, copying them automatically, and Bot, Claude and the 24/7 AI trading on your demo."],
      ["How do credits work?", "Each AI message costs 5 credits and each analysis costs 15. Daily credits renew at midnight and weekly credits on Monday (Brasília time). If the AI fails, you are not charged. Unused credits do not carry over."],
      ["What trades by itself?", "Only what you turn on. On the real account today: automatic VIP Calls (Max) and Grid, DCA and Combo bots (Pro and Max). Bot, Claude and the 24/7 AI are still in testing and only trade on demo, on Max."],
      ["Does TRADEON hold my money?", "No. Funds stay at your exchange. The app uses an API key without withdrawal permission. Manual orders need your confirmation, and automation only runs if you turn it on."],
      ["How does yearly billing work?", "One discounted payment (Pro R$ 299 and Max R$ 599 a year, about 37% less than monthly), renewed after a year."],
      ["Can I switch or cancel?", "Anytime in Manage subscription. If you cancel, access continues until the end of the paid period. Change your mind within 7 days of subscribing and we refund the full amount."],
      ["Is profit guaranteed?", "No. Leveraged trading is risky and past results do not guarantee future results. See the AI's real track record in Performance."],
    ] as [string, string][],
  },
};
const ICON: Record<PlanId, string> = { free: "M5 12.5l4.5 4.5L19 7.5", pro: "M4 8l4 3.5L12 5l4 6.5L20 8l-1.6 10H5.6z", max: "M13 2L4.5 13.5H11L10 22l8.5-11.5H12z" };
const Check = ({ v }: { v: Cell }) => typeof v === "string" ? <span className="pz-txt">{v}</span>
  : v ? <svg className="pz-yes" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-label="sim"><path d="M5 12l5 5L20 7" /></svg>
  : <span className="pz-no" aria-label="não">—</span>;

/** Tela de planos: alternância mensal/anual, cartões FREE/PRO/MAX, comparação, garantias e perguntas. O servidor decide tudo; aqui só se inicia o fluxo. */
export function PlanCards({ current, configured, hasCustomer, canCancel = false, labels, lang = "pt", yearly = { pro: false, max: false } }: { current: PlanId; configured: boolean; hasCustomer: boolean; canCancel?: boolean; labels: L; lang?: Lang; yearly?: Record<"pro" | "max", boolean> }) {
  const t = T[lang] ?? T.pt; const [busy, setBusy] = useState<string | null>(null); const [msg, setMsg] = useState<string | null>(null);
  const [iv, setIv] = useState<"month" | "year">("month");
  async function go(path: string, body?: object, key = path) {
    setBusy(key); setMsg(null);
    try {
      const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({}));
      if (r.ok && typeof j.url === "string" && j.url.startsWith("https://")) { window.location.assign(j.url); return; }
      setMsg(j.error === "billing_not_configured" ? labels["pl.notConfigured"] : j.error === "email_not_confirmed" ? labels["pl.emailFirst"] : j.error === "has_subscription" ? labels["pl.hasSub"] : j.error === "interval_unavailable" ? t.yearSoon : labels["pl.fail"]);
    } catch { setMsg(labels["pl.fail"]); }
    setBusy(null);
  }
  return (<div className="pz">
    <div className="pz-toggle" role="radiogroup" aria-label={`${t.month} / ${t.year}`}>
      {(["month", "year"] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={iv === k} className={iv === k ? "on" : ""} onClick={() => setIv(k)} data-testid={`iv-${k}`}>{k === "month" ? t.month : <>{t.year} <span className="pz-save">{t.save}</span></>}</button>)}
    </div>
    <div className="plan-grid pz-grid">
      {PLAN_IDS.map((p) => {
        const cur = p === current, paid = p !== "free"; const P = PLANS[p]; const yr = iv === "year" && paid;
        const canYear = paid && yearly[p as "pro" | "max"]; const disabled = !configured || !!busy || (yr && !canYear);
        return (<section key={p} className={`card plan pz-card ${cur ? "cur" : ""} ${p === "pro" ? "hl" : ""} ${p === "max" ? "pz-max" : ""}`} data-plan={p} aria-label={P.name}>
          {p === "pro" && <span className="pz-ribbon">{t.popular}</span>}{p === "max" && <span className="pz-ribbon alt">{t.complete}</span>}
          <div className="row sp"><div className="row" style={{ gap: 10 }}><span className="plan-ic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[p]} /></svg></span><h2 style={{ margin: 0, fontSize: 20 }}>{P.name}</h2></div>
            {cur && <span className="bd">{labels["pl.current"]}</span>}</div>
          <p className="src pz-tag">{t.tag[p]}</p>
          <div className="pz-price" data-testid={`price-${p}`}>
            {!paid ? <><b className="num">{brl(0)}</b><span className="mt">{t.free}</span></>
              : yr ? <><b className="num">{brl(P.yearCents)}</b><span className="mt">{t.perYear}</span>
                  <small className="pz-sub">{t.eqMonth.replace("{v}", brl(Math.round(P.yearCents / 12)))} · <span className="up">{t.saveYear.replace("{v}", brl(P.priceCents * 12 - P.yearCents))}</span></small></>
              : <><b className="num">{brl(P.priceCents)}</b><span className="mt">{t.perMonth}</span><small className="pz-sub">{t.year}: {brl(P.yearCents)}{t.perYear} (−{Math.round((1 - P.yearCents / (P.priceCents * 12)) * 100)}%)</small></>}
          </div>
          <ul className="ck">{t.top[p].map((f, i) => <li key={i}>{f}</li>)}</ul>
          {!paid ? <a className="btn s" style={{ width: "100%" }} href="/corretora">{lang === "pt" ? "Começar grátis com a demo" : "Start free with demo"}</a>
            : !cur && (current === "free" || !hasCustomer
              ? <button type="button" className={`btn ${p === "pro" ? "" : "s"}`} style={{ width: "100%" }} disabled={disabled} onClick={() => go("/api/billing/checkout", { plan: p, ...(yr ? { interval: "year" } : {}) }, p)} data-testid={`subscribe-${p}`}>{busy === p ? labels["pl.redirecting"] : yr && !canYear ? t.yearSoon : labels["pl.subscribe"].replace("{plan}", P.name)}</button>
              : <button type="button" className="btn s" style={{ width: "100%" }} disabled={!configured || !!busy} onClick={() => go("/api/billing/portal", undefined, "portal")} data-testid={`change-${p}`}>{labels["pl.manage"]}</button>)}
        </section>);
      })}
    </div>
    <div aria-live="polite">{msg && <p className="note" role="alert" style={{ marginTop: 12 }} data-testid="billing-msg">{msg}</p>}</div>
    {hasCustomer && current !== "free" && <div className="row" style={{ marginTop: 14, gap: 12 }}><button type="button" className="btn" disabled={!configured || !!busy} onClick={() => go("/api/billing/portal", undefined, "portal")} data-testid="portal">{busy === "portal" ? labels["pl.redirecting"] : labels["pl.manage"]}</button><span className="src" style={{ flex: 1, minWidth: 200 }}>{labels["pl.manageHint"]}</span>{canCancel && <a className="lnk" href="/assinatura/cancelar" data-testid="cancel-link">{lang === "pt" ? "Cancelar assinatura" : "Cancel subscription"}</a>}</div>}
    <p className="src" data-testid="plan-renew">{lang === "pt" ? <>A assinatura renova sozinha até você cancelar. Ao assinar, você aceita os <a href="/termos">Termos de uso</a>. Operar envolve risco de perder dinheiro.</> : <>Subscriptions renew until you cancel. By subscribing you accept the <a href="/termos">Terms of use</a>. Trading involves the risk of losing money.</>}</p>
    <ul className="pz-trust">{t.trust.map((x) => <li key={x}>{x}</li>)}</ul>
    <section className="card pz-cmp" aria-labelledby="pz-cmp-h"><h2 id="pz-cmp-h">{t.cmpTitle}</h2>
      <div className="pz-tw"><table data-testid="plan-compare"><thead><tr><th>{t.feature}</th>{PLAN_IDS.map((p) => <th key={p} className={p === current ? "cur" : ""}>{PLANS[p].name}</th>)}</tr></thead>
        <tbody>{t.rows.map(([f, ...v]) => <tr key={f}><td>{f}</td>{v.map((c, i) => <td key={i}><Check v={c} /></td>)}</tr>)}</tbody></table></div>
    </section>
    <section className="pz-faq" aria-labelledby="pz-faq-h"><h2 id="pz-faq-h">{t.faqTitle}</h2>
      {t.faq.map(([q, a]) => <details key={q} className="card"><summary>{q}</summary><p className="mt">{a}</p></details>)}</section>
  </div>);
}
