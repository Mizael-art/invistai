import Link from "next/link";
import { TestLink } from "@/features/backtest/TestLink";
import { Coin } from "@/components/ui/Coin";
import { LineChart } from "@/components/ui/LineChart";
import { AutoRefresh } from "@/features/claude/AutoRefresh";
import { coin, openPnl, sideText, stats, type Desk } from "@/features/claude/desk";
import { botHealth, monthPct, type BotAcc } from "./botView";

const usd = (n: number) => `${n < 0 ? "−" : ""}US$ ${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pc = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const px = (n: number) => n.toLocaleString("pt-BR", { maximumSignificantDigits: 6 });
const when = (t: number) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(t);
const WHY: Record<string, string> = { stop: "Stop", "stop movel": "Stop móvel", tempo: "Prazo", "meta do mes": "Meta do mês", "stop do mes": "Stop do mês" };
const tone = (n: number) => (n < 0 ? "dn" : n > 0 ? "up" : "");

/** O Bot em conta simulada, só leitura. MAX vê os trades abertos; os outros planos, só o histórico. */
export function BotDesk({ d, now, owner = false }: { d: Desk; now: number; owner?: boolean }) {
  const a = d.contas.bot as BotAcc | undefined, h = botHealth(d, now);
  if (!a) return <p className="note" role="status" data-testid="bot-none">O bot ainda não rodou. Ele aparece aqui depois do primeiro ciclo.</p>;
  const s = stats(a), m = monthPct(a, s.eq), curve = d.curva.map((c) => c[1].bot).filter((v) => typeof v === "number"), from = d.curva.find((c) => typeof c[1].bot === "number"), closed = [...a.fechadas].sort((x, y) => y.saiuEm - x.saiuEm).slice(0, 30);
  return (<div className="cld" data-testid="bot-desk">
    <AutoRefresh />
    <div className="page-h"><h1>Bot TRADEON</h1><TestLink m="bot" /></div>
    <p className="mt" style={{ margin: 0 }} data-testid="bot-sim">Conta simulada: preços reais, dinheiro de teste. Nenhuma ordem vai para a corretora.{owner && " Você recebe um aviso no celular quando ele abre um trade."}</p>
    {d.historico && <section className="card a24-lock" data-testid="bot-locked"><h2>Você está vendo o histórico</h2><p className="mt">Os trades abertos do Bot e a cópia para a sua conta são do plano Max.</p><Link className="btn" href="/assinatura">Ver planos</Link></section>}
    <p className={`note${h.ok ? "" : " warn"}`} role="status" data-testid="bot-health">{h.text}</p>
    {a.mes?.parado && <p className="note" role="status" data-testid="bot-month">{a.mes.por === "meta do mes" ? "O mês bateu +10%. O bot guardou o ganho e volta a operar no mês que vem." : "O mês caiu 10%. O bot parou para proteger a conta e volta no mês que vem."}</p>}
    <div className="cv-kpis">
      <div className="card cv-kpi"><span className="src">Saldo</span><b className="num">{usd(s.eq)}</b><small className={`src ${tone(s.eq - s.start)}`}>{pc(s.pct)} desde o início</small></div>
      <div className="card cv-kpi"><span className="src">Neste mês</span><b className={`num ${tone(m)}`}>{pc(m)}</b><small className="src">Para em +10%</small></div>
      {!d.historico && <div className="card cv-kpi"><span className="src">Trades abertos</span><b className="num">{a.abertas.length} de 3</b><small className="src">Resultado aberto {usd(a.abertas.reduce((x, p) => x + openPnl(p), 0))}</small></div>}
      <div className="card cv-kpi"><span className="src">Trades fechados</span><b className="num">{s.n}</b><small className="src">{s.rate === null ? "Ainda sem histórico" : `${s.w} com lucro (${Math.round(s.rate)}%)`}</small></div>
    </div>
    {curve.length > 1 && from && <section className="card"><h2 className="cv-h">Saldo ao longo do tempo</h2><LineChart values={curve} height={180} label={`Saldo do bot, de ${usd(curve[0])} a ${usd(curve[curve.length - 1])}`} labels={{ max: usd(Math.max(...curve)), min: usd(Math.min(...curve)), start: when(from[0] * 1e3), end: "agora" }} /></section>}
    {!d.historico && <section className="card"><h2 className="cv-h">Trades abertos</h2>{!a.abertas.length ? <p className="mt">Nenhum trade aberto. O bot procura a cada 4 horas e só entra nos melhores sinais, então pode passar dias sem operar.</p> : a.abertas.map((p) => { const r = openPnl(p); return (
      <article key={p.moeda} className="cld-item"><div className="cld-top"><Coin symbol={coin(p.moeda)} /><div><b>{coin(p.moeda)}</b><span className="src">{sideText(p.lado)}{p.alav ? ` · ${p.alav}x` : ""} · {when(p.em)}</span></div><b className={`num ${tone(r)}`}>{usd(r)}</b></div>
        <dl className="cld-lv"><div><dt>Entrada</dt><dd>{px(p.entrada)}</dd></div><div><dt>Agora</dt><dd>{px(p.agora)}</dd></div><div><dt>Stop</dt><dd>{px(p.stop)}</dd></div><div><dt>Margem</dt><dd>{p.margem ? usd(p.margem) : "–"}</dd></div></dl></article>); })}</section>}
    {!closed.length && d.historico && <section className="card"><h2 className="cv-h">Trades fechados</h2><p className="mt">Nenhum trade fechado ainda.</p></section>}
    {!!closed.length && <section className="card"><h2 className="cv-h">Trades fechados</h2><div className="tw"><table><thead><tr><th>Moeda</th><th>Resultado</th><th>Saída</th><th>Quando</th></tr></thead><tbody>{closed.map((x) => <tr key={`${x.moeda}${x.saiuEm}`}><td>{coin(x.moeda)} <span className="src">{sideText(x.lado)}</span></td><td className={`num ${tone(x.pnl)}`}>{usd(x.pnl)}</td><td>{WHY[x.motivo] ?? x.motivo}</td><td>{when(x.saiuEm)}</td></tr>)}</tbody></table></div></section>}
    <p className="src">Teste em andamento. Resultado simulado não garante resultado futuro.</p>
  </div>);
}
