import type { Metadata } from "next";
import Link from "next/link";
import { getPrefs } from "@/lib/i18n/server";
import { dict } from "@/lib/i18n/dictionary";
import { Icon } from "@/components/ui/Icon";
import { getEntitlements } from "@/services/subscription";
import { getSupabase } from "@/lib/supabase/server";
import { can } from "@/lib/plans";
import { Paywall } from "@/features/calls/Paywall";
import { latestRelease, type Release } from "@/services/radar";

export const metadata: Metadata = { title: "TRADEON Radar" };
export const dynamic = "force-dynamic";

const T = {
  pt: {
    sub: "App de desktop para Windows, exclusivo do plano Max.",
    f: [
      ["radar", "Varredura do mercado em 2 estágios", "Filtra todos os perpétuos USDT (volume, volatilidade, funding) e analisa em detalhe só os melhores, em vários timeframes."],
      ["market", "Gráfico profissional em tempo real", "Indicadores sem limite (inclusive scripts próprios), ferramentas de desenho, estrutura de mercado, FVG e Order Blocks."],
      ["refresh", "Replay e conta demo", "Volte no tempo, avance candle a candle e opere com saldo fictício para testar sua leitura, sem risco."],
      ["vip", "Estratégias validadas", "Cada estratégia passa por walk-forward e por um período final intocado. Só as aprovadas geram sinais \"APROVADO\"."],
    ],
    dl: "Baixar para Windows", ver: "Versão", size: "Tamanho", sha: "SHA-256", notes: "Novidades",
    none: "A primeira versão ainda está sendo publicada. Volte em breve — você será avisado.",
    login: "Entre na sua conta para baixar", loginBtn: "Entrar",
    how: "Como instalar", steps: ["Baixe o arquivo .zip e extraia em uma pasta (ex.: Documentos\\TRADEON Radar).", "Abra o TRADEON Radar.exe. Se o Windows exibir um aviso do SmartScreen, clique em \"Mais informações\" → \"Executar assim mesmo\".", "Entre com o mesmo e-mail e senha da TRADEON. O app confere sua assinatura e libera tudo."],
    req: "Requisitos: Windows 10 ou 11 (64 bits), Microsoft Edge ou Google Chrome instalado e internet para os dados de mercado. O app revalida a assinatura a cada 6 h e funciona até 72 h sem internet.",
    shots: "Telas (modo demonstração, dados sintéticos)",
    risk: "O TRADEON Radar não envia ordens à corretora: ele mostra análises e planos para você decidir. Resultados de backtest não garantem resultados futuros; operações alavancadas podem gerar perdas maiores que o capital. A TRADEON não é instituição autorizada pela CVM ou pelo Banco Central.",
  },
  en: {
    sub: "Windows desktop app, exclusive to PRO and MAX subscribers.",
    f: [
      ["radar", "Two-stage market scan", "Filters every USDT perpetual (volume, volatility, funding) and analyzes only the best ones in detail, across timeframes."],
      ["market", "Real-time professional chart", "Unlimited indicators (including your own scripts), drawing tools, market structure, FVG and Order Blocks."],
      ["refresh", "Replay and demo account", "Go back in time, step candle by candle and trade a paper balance to test your reading, risk-free."],
      ["vip", "Validated strategies", "Every strategy goes through walk-forward and an untouched final period. Only approved ones produce \"APPROVED\" signals."],
    ],
    dl: "Download for Windows", ver: "Version", size: "Size", sha: "SHA-256", notes: "What's new",
    none: "The first version is still being published. Check back soon — you will be notified.",
    login: "Sign in to download", loginBtn: "Sign in",
    how: "How to install", steps: ["Download the .zip file and extract it to a folder (e.g. Documents\\TRADEON Radar).", "Open TRADEON Radar.exe. If Windows SmartScreen shows a warning, click \"More info\" → \"Run anyway\".", "Sign in with your TRADEON email and password. The app checks your subscription and unlocks everything."],
    req: "Requirements: Windows 10 or 11 (64-bit), Microsoft Edge or Google Chrome installed and internet for market data. The app re-checks the subscription every 6 h and works up to 72 h offline.",
    shots: "Screens (demo mode, synthetic data)",
    risk: "TRADEON Radar does not send orders to any broker: it shows analyses and plans for you to decide. Backtest results do not guarantee future results; leveraged trades may lose more than the capital. TRADEON is not an institution authorized by CVM or the Central Bank of Brazil.",
  },
} as const;

const mb = (b: number | null) => (b ? `${(b / 1024 / 1024).toFixed(0)} MB` : "—");

/** Página do TRADEON Radar: descrição pública; download só para MAX (a API e o Storage repetem a checagem). */
export default async function RadarPage() {
  const { lang } = await getPrefs(); const l = dict[lang] as unknown as Record<string, string>; const t = T[lang];
  const ent = await getEntitlements();
  const allowed = !!ent && can(ent.plan, "radar");
  let rel: Release | null = null;
  if (ent) { const sb = await getSupabase(); if (sb) rel = await latestRelease(sb).catch(() => null); }
  return (<>
    <div className="page-h"><div><h1>TRADEON Radar</h1><p className="mt" style={{ margin: "6px 0 0" }}>{t.sub}</p></div></div>
    <div className="th-feats">{t.f.map(([ic, h, p]) => (
      <div key={h} className="card th-feat"><span className="plan-ic" aria-hidden="true"><Icon name={ic} size={20} /></span><div><b>{h}</b><p className="mt">{p}</p></div></div>))}
    </div>

    {!ent ? (
      <section className="card th-dl" data-testid="th-login"><b>{t.login}</b><Link href="/login?next=%2Fvip%2Fradar" className="btn">{t.loginBtn}</Link></section>
    ) : !allowed ? (
      <Paywall l={l} feature="radar" />
    ) : rel ? (
      <section className="card th-dl" data-testid="th-download">
        <div className="th-meta"><span>{t.ver} <b>{rel.version}</b></span><span>{t.size} <b>{mb(rel.size_bytes)}</b></span>
          {rel.sha256 && <span className="th-sha">{t.sha} <code>{rel.sha256}</code></span>}</div>
        <a href="/api/radar/download" className="btn" data-testid="th-download-btn" rel="nofollow">{t.dl}</a>
        {rel.notes && <details><summary>{t.notes}</summary><p className="mt" style={{ whiteSpace: "pre-wrap" }}>{rel.notes}</p></details>}
      </section>
    ) : (
      <p className="note" data-testid="th-none">{t.none}</p>
    )}

    <section className="card th-how"><h2>{t.how}</h2><ol>{t.steps.map((s) => <li key={s}>{s}</li>)}</ol><p className="mt">{t.req}</p></section>
    <h2 className="th-h2">{t.shots}</h2>
    <div className="th-shots">
      <img src="/radar/mercado.webp" alt="TRADEON Radar — Mercado" loading="lazy" width={1600} height={960} />
      <img src="/radar/grafico.webp" alt="TRADEON Radar — Gráfico" loading="lazy" width={1600} height={960} />
    </div>
    <p className="note">{t.risk}</p>
  </>);
}
