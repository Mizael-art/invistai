import { Coin } from "@/components/ui/Coin";
import { LineChart } from "@/components/ui/LineChart";
import { AutoRefresh } from "./AutoRefresh";
import { callsToday, coin, health, openPnl, scalpStats, sideText, stats, whenText, type CallLog, type Desk, type Scalp } from "./desk";

const usd = (n: number) => `${n < 0 ? "−" : ""}US$ ${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pc = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const px = (n: number) => n.toLocaleString("pt-BR", { maximumSignificantDigits: 6 });
const when = (t: number) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(t);
const tone = (n: number) => (n < 0 ? "dn" : n > 0 ? "up" : "");
const KIND: Record<string, string> = { fixa: "Análise do horário", vigia: "Vigia disparou", radar: "Sinal no radar" };
const NAMES: Record<string, string> = { trader: "Trader completo", conservador: "Conservador", meta: "Meta", meta3: "Meta 3% (risco alto)", daytrade: "Day trade" };
const status = (c: CallLog) => (c.situacao === "respondida" ? "Respondeu" : c.situacao === "enviada" ? "Analisando" : c.situacao === "falhou" ? "Falhou" : "Sem resposta");

/** Aba Claude: como está a mesa, o que ela vigia, o que decidiu e por quê. Só leitura; tudo simulado. */
export function ClaudeDesk({ d, now }: { d: Desk; now: number }) {
  const mesa = d.contas.mesa ?? { caixa: 0, abertas: [], fechadas: [] }, s = stats(mesa), h = health(d, now);
  const watch = (d.claude?.vigias ?? []).filter((w) => w.estado === "ativa"), calls = (d.claude?.chamadas ?? []).slice(-15).reverse(), closed = [...mesa.fechadas].sort((a, b) => b.saiuEm - a.saiuEm).slice(0, 20);
  const curve = d.curva.map((c) => c[1].mesa).filter((v) => typeof v === "number"), others = Object.entries(d.contas).filter(([k]) => NAMES[k]);
  return (<div className="cld" data-testid="claude-desk">
    <AutoRefresh />
    <div className="page-h"><h1>Claude</h1></div>
    <p className="mt" style={{ margin: 0 }} data-testid="cld-sim">Conta simulada: preços reais, dinheiro de teste. Nenhuma ordem vai para a corretora.</p>
    <p className={`note${h.ok ? "" : " warn"}`} role="status" data-testid="cld-health">{h.text}</p>
    <div className="cv-kpis">
      <div className="card cv-kpi"><span className="src">Saldo da Claude</span><b className="num">{usd(s.eq)}</b><small className={`src ${tone(s.eq - s.start)}`}>{pc(s.pct)} desde o início</small></div>
      <div className="card cv-kpi"><span className="src">Trades abertos</span><b className="num">{mesa.abertas.length}</b><small className="src">Resultado aberto {usd(mesa.abertas.reduce((x, p) => x + openPnl(p), 0))}</small></div>
      <div className="card cv-kpi"><span className="src">Trades fechados</span><b className="num">{s.n}</b><small className="src">{s.rate === null ? "Ainda sem histórico" : `${s.w} com lucro (${Math.round(s.rate)}%)`}</small></div>
      <div className="card cv-kpi"><span className="src">Chamadas hoje</span><b className="num">{callsToday(d, now)} de 8</b><small className="src">3 fixas e até 5 quando algo dispara</small></div>
    </div>
    {curve.length > 1 && <section className="card"><h2 className="cv-h">Saldo ao longo do tempo</h2><LineChart values={curve} height={180} label={`Saldo da Claude, de ${usd(curve[0])} a ${usd(curve[curve.length - 1])}`} labels={{ max: usd(Math.max(...curve)), min: usd(Math.min(...curve)), start: when(d.curva[0][0] * 1e3), end: "agora" }} /></section>}
    <section className="card"><h2 className="cv-h">Trades abertos</h2>{!mesa.abertas.length ? <p className="mt">Nenhum trade aberto. A Claude só entra depois de confirmar numa segunda análise.</p> : mesa.abertas.map((p) => { const r = openPnl(p); return (
      <article key={p.moeda} className="cld-item"><div className="cld-top"><Coin symbol={coin(p.moeda)} /><div><b>{coin(p.moeda)}</b><span className="src">{sideText(p.lado)} · {when(p.em)}</span></div><b className={`num ${tone(r)}`}>{usd(r)}</b></div>
        <dl className="cld-lv"><div><dt>Entrada</dt><dd>{px(p.entrada)}</dd></div><div><dt>Agora</dt><dd>{px(p.agora)}</dd></div><div><dt>Stop</dt><dd>{px(p.stop)}</dd></div><div><dt>Alvo</dt><dd>{p.alvo ? px(p.alvo) : "Stop móvel"}</dd></div></dl><p className="mt">{p.setup}</p></article>); })}</section>
    <section className="card"><h2 className="cv-h">O que o bot está vigiando para ela</h2>{!watch.length ? <p className="mt">Nenhuma vigia ativa.</p> : watch.map((w) => (
      <article key={w.id} className="cld-item"><div className="cld-top"><Coin symbol={coin(w.moeda)} /><div><b>{coin(w.moeda)}: {sideText(w.lado).toLowerCase()}</b><span className="src">{w.etapa > 1 ? "Falta a confirmação" : "Primeira análise"} · vale até {when(w.expira)}</span></div></div>
        <p>Chamar a Claude quando {whenText(w, px)}{w.invalida ? `. Desiste se passar de ${px(w.invalida)}` : ""}.</p><p className="mt">{w.nota}</p></article>))}</section>
    <section className="card"><h2 className="cv-h">Diário das análises</h2>{!calls.length ? <p className="mt">Nenhuma análise ainda.</p> : calls.map((c) => (
      <article key={c.id} className="cld-item"><div className="cld-top"><div><b>{KIND[c.tipo] ?? c.tipo}{c.moeda ? `: ${coin(c.moeda)}` : ""}</b><span className="src">{when(c.em)}</span></div><span className={`src ${c.situacao === "falhou" || c.situacao === "sem resposta" ? "dn" : ""}`}>{status(c)}</span></div>
        {c.leitura && <p>{c.leitura}</p>}{c.trade && <p><b>Trade {c.trade}</b></p>}{c.erro && <p className="mt">{c.erro}</p>}{!!c.notas?.length && <ul className="cld-notes">{c.notas.map((n, i) => <li key={i}>{n}</li>)}</ul>}
        {d.sessoes[c.id]?.startsWith("https://claude.ai/") && <a href={d.sessoes[c.id]} target="_blank" rel="noopener noreferrer">Ver a análise completa</a>}</article>))}</section>
    {!!closed.length && <section className="card"><h2 className="cv-h">Trades fechados</h2><div className="tw"><table><thead><tr><th>Moeda</th><th>Resultado</th><th>Saída</th><th>Quando</th></tr></thead><tbody>{closed.map((x) => <tr key={`${x.moeda}${x.saiuEm}`}><td>{coin(x.moeda)} <span className="src">{sideText(x.lado)}</span></td><td className={`num ${tone(x.pnl)}`}>{usd(x.pnl)}</td><td>{x.motivo}</td><td>{when(x.saiuEm)}</td></tr>)}</tbody></table></div></section>}
    {d.scalpB && <ScalpBox s={d.scalpB} id="b" title="Robô do Nasdaq: deixa correr" text="Só por regra, sem IA. Entra na primeira hora de Nova York (9h30 às 10h30) e sai no stop ou às 15h55. Foi a melhor versão nos testes, mas ainda é experimento." />}
    {d.scalp && <ScalpBox s={d.scalp} id="a" title="Robô do Nasdaq: até 30 minutos" text="Mesma entrada, das 9h30 às 11h30 de Nova York, e no máximo 30 minutos em cada trade. Nos testes o ganho foi pequeno e some com taxa alta." />}
    <section className="card"><h2 className="cv-h">Robôs por regra, para comparar</h2><div className="tw"><table data-testid="cld-others"><thead><tr><th>Conta</th><th>Saldo</th><th>Total</th><th>Abertos</th><th>Fechados</th></tr></thead><tbody>{others.map(([k, a]) => { const t = stats(a); return <tr key={k}><td>{NAMES[k]}</td><td className="num">{usd(t.eq)}</td><td className={`num ${tone(t.pct)}`}>{pc(t.pct)}</td><td>{a.abertas.length}</td><td>{t.n}{t.n ? ` (${t.w} com lucro)` : ""}</td></tr>; })}</tbody></table></div><p className="src">Teste em andamento. Resultado passado, ainda mais simulado, não garante resultado futuro.</p></section>
  </div>);
}

/** Uma versão do robô de scalp, com as duas contas (custo baixo e taxa da Bybit). */
function ScalpBox({ s, id, title, text }: { s: Scalp; id: string; title: string; text: string }) {
  return (<section className="card" data-testid={`cld-scalp-${id}`}><h2 className="cv-h">{title}</h2><p className="mt">{text}</p>
    <div className="cv-kpis">{([["cfd", "Com custo baixo (0,02%)"], ["bybit", "Com a taxa da Bybit (0,12%)"]] as const).map(([k, t]) => { const x = scalpStats(s, k); return <div key={k} className="card cv-kpi"><span className="src">{t}</span><b className="num">{usd(x.caixa)}</b><small className={`src ${tone(x.caixa - x.inicio)}`}>{pc(x.pct)}{x.parado ? " · parado pelo freio de 30%" : ""}</small></div>; })}
      <div className="card cv-kpi"><span className="src">Trades</span><b className="num">{s.fechadas.length}</b><small className="src">{s.fechadas.length ? `${scalpStats(s, "cfd").w} com lucro no custo baixo` : `Desde ${when(s.desde)}`}</small></div></div>
    {s.aberta && <p>Aberto agora: <b>{sideText(s.aberta.lado)}</b> em {px(s.aberta.entrada)}, stop {px(s.aberta.stop)}.</p>}
    {!!s.fechadas.length && <div className="tw"><table><thead><tr><th>Quando</th><th>Lado</th><th>Custo baixo</th><th>Taxa Bybit</th><th>Saída</th></tr></thead><tbody>{s.fechadas.slice(-10).reverse().map((x) => <tr key={x.em}><td>{when(x.em)}</td><td>{sideText(x.lado)}</td><td className={`num ${tone(x.pnl.cfd)}`}>{usd(x.pnl.cfd)}</td><td className={`num ${tone(x.pnl.bybit)}`}>{usd(x.pnl.bybit)}</td><td>{x.motivo}</td></tr>)}</tbody></table></div>}
  </section>);
}
