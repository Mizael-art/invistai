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
    tag: { free: "Para treinar sem risco e ver como funciona", pro: "Para analisar com a IA e operar você mesmo", max: "Para deixar a IA e os robôs trabalharem com você" },
    top: {
      free: ["Conta demo: preço real, dinheiro de mentira", "Robôs na demo", "1 análise da IA no gráfico por dia", "3 mensagens para a IA por dia", "Histórico da IA 24h"],
      pro: ["Tudo do Free", "Conecte sua Bybit ou Binance e opere a conta real", "10 análises de IA por dia, no gráfico ou em Oportunidades", "10 mensagens para a IA por dia", "Calls VIP"],
      max: ["Tudo do Pro", "Análises e mensagens sem limite diário", "IA 24h ao vivo, com avisos na hora", "Robôs Grid, DCA e Combo na conta real", "TRADEON Radar no PC", "Modo automático da IA (em breve)"],
    },
    cmpTitle: "Compare os planos", feature: "Recurso",
    rows: [
      ["Mercado, gráficos e notícias", true, true, true], ["Conta demo com ordens e robôs", true, true, true], ["Alertas de preço e notificações", true, true, true],
      ["Análises da IA", "1 por dia", "10 por dia", "Sem limite diário"], ["Mensagens para a IA", "3 por dia", "10 por dia", "Sem limite diário"], ["IA 24h", "Histórico", "Histórico", "Ao vivo + avisos"],
      ["Calls VIP", false, true, true], ["Oportunidades IA", false, true, true], ["Conectar corretora (Bybit/Binance)", false, true, true], ["Ordens na conta real, com stop e alvo", false, true, true],
      ["Robôs Grid, DCA e Combo na conta real", false, false, true], ["Publicar robôs na vitrine", false, false, true], ["TRADEON Radar (app do PC)", false, false, true], ["Modo automático da IA", false, false, "Em breve"],
    ] as [string, Cell, Cell, Cell][],
    trust: ["Cancele quando quiser, sem multa", "Pagamento seguro pela Stripe", "Suas chaves de API ficam cifradas e sem saque", "Você continua com acesso até o fim do período pago"],
    faqTitle: "Perguntas frequentes",
    faq: [
      ["Posso testar antes de pagar?", "Sim. O plano Free tem conta demo completa: você define o saldo e usa ordens, robôs e a mesma tela da conta real, sem arriscar dinheiro."],
      ["Qual a diferença entre Pro e Max?", "No Pro você analisa com a IA e faz os trades com a sua mão, na sua corretora, com 10 análises e 10 mensagens por dia. No Max a IA não tem limite diário e entra a automação: robôs na conta real, IA 24h ao vivo e o Radar no PC."],
      ["O que é \"sem limite diário\"?", "Você não tem uma conta de análises ou mensagens por dia. Existe só um teto alto contra abuso e um intervalo curto entre pedidos seguidos."],
      ["E o modo automático?", "Ainda não está disponível. Quando chegar, entra no Max sem custo extra. Hoje toda ordem da IA pede o seu toque."],
      ["O TRADEON mexe no meu dinheiro?", "Não. O dinheiro fica na sua corretora. O app usa uma chave de API sem permissão de saque e toda ordem real pede sua confirmação."],
      ["Como funciona o plano anual?", "Você paga um valor único com desconto (Pro R$ 299 e Max R$ 599 por ano, cerca de 37% a menos que pagar mês a mês) e renova depois de um ano."],
      ["Posso trocar de plano ou cancelar?", "Sim, a qualquer momento em Gerenciar assinatura. Ao cancelar, o acesso continua até o fim do período já pago."],
      ["O app garante lucro?", "Não. Operar com alavancagem é arriscado e resultado passado não garante resultado futuro. Veja o histórico real da IA em Desempenho."],
    ] as [string, string][],
  },
  en: {
    month: "Monthly", year: "Yearly", save: "up to 37% off", perMonth: "/mo", perYear: "/yr", eqMonth: "same as {v}/mo", saveYear: "save {v} a year",
    popular: "Recommended", complete: "Complete", free: "Free forever", yearSoon: "Yearly coming soon",
    tag: { free: "Practice risk-free and see how it works", pro: "Analyze with AI and trade it yourself", max: "Let the AI and bots work with you" },
    top: {
      free: ["Demo account: real prices, play money", "Bots on demo", "1 AI chart analysis a day", "3 AI messages a day", "24/7 AI history"],
      pro: ["Everything in Free", "Connect Bybit or Binance and trade your real account", "10 AI analyses a day, on the chart or in Opportunities", "10 AI messages a day", "VIP Calls"],
      max: ["Everything in Pro", "Analyses and messages with no daily limit", "Live 24/7 AI with instant alerts", "Grid, DCA and Combo bots on the real account", "TRADEON Radar on PC", "AI automatic mode (coming soon)"],
    },
    cmpTitle: "Compare plans", feature: "Feature",
    rows: [
      ["Markets, charts and news", true, true, true], ["Demo account with orders and bots", true, true, true], ["Price alerts and notifications", true, true, true],
      ["AI analyses", "1 a day", "10 a day", "No daily limit"], ["AI messages", "3 a day", "10 a day", "No daily limit"], ["24/7 AI", "History", "History", "Live + alerts"],
      ["VIP Calls", false, true, true], ["AI Opportunities", false, true, true], ["Connect an exchange (Bybit/Binance)", false, true, true], ["Real-account orders with stop and target", false, true, true],
      ["Grid, DCA and Combo bots on the real account", false, false, true], ["Publish bots to the showcase", false, false, true], ["TRADEON Radar (PC app)", false, false, true], ["AI automatic mode", false, false, "Soon"],
    ] as [string, Cell, Cell, Cell][],
    trust: ["Cancel anytime, no fees", "Secure payment by Stripe", "API keys encrypted, no withdrawals", "Access until the end of the paid period"],
    faqTitle: "FAQ",
    faq: [
      ["Can I try before paying?", "Yes. Free includes a full demo account: set your balance and use orders, bots and the same screen as the real account."],
      ["Pro vs Max?", "On Pro you analyze with AI and place the trades yourself on your exchange, with 10 analyses and 10 messages a day. Max has no daily AI limit and adds automation: bots on the real account, the live 24/7 AI and Radar on PC."],
      ["What about automatic mode?", "It is not available yet. When it ships, it joins Max at no extra cost. Today every AI order needs your tap."],
      ["Does TRADEON hold my money?", "No. Funds stay at your exchange. The app uses an API key without withdrawal permission and every real order needs your confirmation."],
      ["How does yearly billing work?", "One discounted payment (Pro R$ 299 and Max R$ 599 a year, about 37% less than monthly), renewed after a year."],
      ["Can I switch or cancel?", "Anytime in Manage subscription. If you cancel, access continues until the end of the paid period."],
      ["Is profit guaranteed?", "No. Leveraged trading is risky and past results do not guarantee future results. See the AI's real track record in Performance."],
    ] as [string, string][],
  },
};
const ICON: Record<PlanId, string> = { free: "M5 12.5l4.5 4.5L19 7.5", pro: "M4 8l4 3.5L12 5l4 6.5L20 8l-1.6 10H5.6z", max: "M13 2L4.5 13.5H11L10 22l8.5-11.5H12z" };
const Check = ({ v }: { v: Cell }) => typeof v === "string" ? <span className="pz-txt">{v}</span>
  : v ? <svg className="pz-yes" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-label="sim"><path d="M5 12l5 5L20 7" /></svg>
  : <span className="pz-no" aria-label="não">—</span>;

/** Tela de planos: alternância mensal/anual, cartões FREE/PRO/MAX, comparação, garantias e perguntas. O servidor decide tudo; aqui só se inicia o fluxo. */
export function PlanCards({ current, configured, hasCustomer, labels, lang = "pt", yearly = { pro: false, max: false } }: { current: PlanId; configured: boolean; hasCustomer: boolean; labels: L; lang?: Lang; yearly?: Record<"pro" | "max", boolean> }) {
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
    {hasCustomer && current !== "free" && <div className="row" style={{ marginTop: 14, gap: 12 }}><button type="button" className="btn" disabled={!configured || !!busy} onClick={() => go("/api/billing/portal", undefined, "portal")} data-testid="portal">{busy === "portal" ? labels["pl.redirecting"] : labels["pl.manage"]}</button><span className="src" style={{ flex: 1, minWidth: 200 }}>{labels["pl.manageHint"]}</span></div>}
    <ul className="pz-trust">{t.trust.map((x) => <li key={x}>{x}</li>)}</ul>
    <section className="card pz-cmp" aria-labelledby="pz-cmp-h"><h2 id="pz-cmp-h">{t.cmpTitle}</h2>
      <div className="pz-tw"><table data-testid="plan-compare"><thead><tr><th>{t.feature}</th>{PLAN_IDS.map((p) => <th key={p} className={p === current ? "cur" : ""}>{PLANS[p].name}</th>)}</tr></thead>
        <tbody>{t.rows.map(([f, ...v]) => <tr key={f}><td>{f}</td>{v.map((c, i) => <td key={i}><Check v={c} /></td>)}</tr>)}</tbody></table></div>
    </section>
    <section className="pz-faq" aria-labelledby="pz-faq-h"><h2 id="pz-faq-h">{t.faqTitle}</h2>
      {t.faq.map(([q, a]) => <details key={q} className="card"><summary>{q}</summary><p className="mt">{a}</p></details>)}</section>
  </div>);
}
