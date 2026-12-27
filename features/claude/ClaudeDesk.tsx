import Link from "next/link";
import { Coin } from "@/components/ui/Coin";
import { AutoRefresh } from "./AutoRefresh";
import { MethodCard, type MethodOn } from "@/features/methods/MethodCard";
import { callsToday, coin, health, openPnl, sideText, stats, whenText, type CallLog, type Desk } from "./desk";

const usd = (n: number) => `${n < 0 ? "−" : ""}US$ ${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pc = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const px = (n: number) => n.toLocaleString("pt-BR", { maximumSignificantDigits: 6 });
const when = (t: number) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(t);
const tone = (n: number) => (n < 0 ? "dn" : n > 0 ? "up" : "");
const KIND: Record<string, string> = { fixa: "Análise do horário", vigia: "Vigia disparou", radar: "Sinal no radar", grupo: "Ideia de grupo" };
const NAMES: Record<string, string> = { bot: "Bot" };
const status = (c: CallLog) => (c.situacao === "respondida" ? "Respondeu" : c.situacao === "enviada" ? "Analisando" : c.situacao === "falhou" ? "Falhou" : "Sem resposta");

/** Aba Claude: como está a mesa, o que ela vigia, o que decidiu e por quê. Só leitura; tudo simulado. */
export function ClaudeDesk({ d, now, on = null }: { d: Desk; now: number; on?: MethodOn }) {
  const mesa = d.contas.mesa ?? { caixa: 0, abertas: [], fechadas: [] }, s = stats(mesa), h = health(d, now);
  const watch = (d.claude?.vigias ?? []).filter((w) => w.estado === "ativa"), calls = (d.claude?.chamadas ?? []).slice(-6).reverse(), closed = [...mesa.fechadas].sort((a, b) => b.saiuEm - a.saiuEm).slice(0, 20);
  const curve = d.curva.map((c) => c[1].mesa).filter((v) => typeof v === "number"), others = Object.entries(d.contas).filter(([k]) => NAMES[k]);
  return (<div className="cld" data-testid="claude-desk">
    <AutoRefresh />
    <MethodCard id="claude" on={on} ok={h.ok} checked={h.ok ? h.text.replace("Bot vigiando. Última conferência", "Funcionando, conferida") : "Com problema agora"} equity={s.eq} start={s.start} curve={curve} copy={!d.historico} stats={d.historico ? [{ k: "Fechados", v: String(s.n), s: s.n ? `${s.w} com lucro` : undefined }, { k: "Acerto", v: s.rate === null ? "—" : `${Math.round(s.rate)}%` }] : [{ k: "Abertos", v: String(mesa.abertas.length) }, { k: "Fechados", v: String(s.n), s: s.n ? `${s.w} com lucro` : undefined }, { k: "Análises hoje", v: String(callsToday(d, now)) }]} />
    {!h.ok && <p className="note warn" role="status" data-testid="cld-health">{h.text}</p>}
    <p className="src" data-testid="cld-sim">Conta simulada: preços reais, dinheiro fictício.</p>
    {d.historico && <section className="card a24-lock" data-testid="cld-locked"><h2>Você está vendo o histórico</h2><p className="mt">Os trades abertos, o que a Claude está vigiando, as análises e a cópia para a sua conta são do plano Max.</p><Link className="btn" href="/assinatura">Ver planos</Link></section>}
    {!d.historico && <><section className="card"><h2 className="cv-h">Trades abertos</h2>{!mesa.abertas.length ? <p className="mt">Nenhum trade aberto. A Claude só entra depois de confirmar numa segunda análise.</p> : mesa.abertas.map((p) => { const r = openPnl(p); return (
      <article key={p.moeda} className="cld-item"><div className="cld-top"><Coin symbol={coin(p.moeda)} /><div><b>{coin(p.moeda)}</b><span className="src">{sideText(p.lado)} · {when(p.em)}</span></div><b className={`num ${tone(r)}`}>{usd(r)}</b></div>
        <dl className="cld-lv"><div><dt>Entrada</dt><dd>{px(p.entrada)}</dd></div><div><dt>Agora</dt><dd>{px(p.agora)}</dd></div><div><dt>Stop</dt><dd>{px(p.stop)}</dd></div><div><dt>Alvo</dt><dd>{p.alvo ? px(p.alvo) : "Stop móvel"}</dd></div></dl><p className="mt">{p.setup}</p></article>); })}</section>
    <section className="card"><h2 className="cv-h">O que ela está esperando</h2>{!watch.length ? <p className="mt">Nada no momento. Ela procura de novo na próxima análise.</p> : watch.map((w) => (
      <article key={w.id} className="cld-item"><div className="cld-top"><Coin symbol={coin(w.moeda)} /><div><b>{coin(w.moeda)}: {sideText(w.lado).toLowerCase()}</b><span className="src">{w.etapa > 1 ? "Falta a confirmação" : "Primeira análise"} · vale até {when(w.expira)}</span></div></div>
        <p>Chamar a Claude quando {whenText(w, px)}{w.invalida ? `. Desiste se passar de ${px(w.invalida)}` : ""}.</p><p className="mt">{w.nota}</p></article>))}</section>
    <section className="card"><h2 className="cv-h">Últimas análises</h2>{!calls.length ? <p className="mt">Nenhuma análise ainda.</p> : calls.map((c) => (
      <article key={c.id} className="cld-item"><div className="cld-top"><div><b>{KIND[c.tipo] ?? c.tipo}{c.moeda ? `: ${coin(c.moeda)}` : ""}</b><span className="src">{when(c.em)}</span></div><span className={`src ${c.situacao === "falhou" || c.situacao === "sem resposta" ? "dn" : ""}`}>{status(c)}</span></div>
        {c.leitura && <p>{c.leitura}</p>}{c.trade && <p><b>Trade {c.trade}</b></p>}{c.erro && <p className="mt">{c.erro}</p>}{!!c.notas?.length && <ul className="cld-notes">{c.notas.map((n, i) => <li key={i}>{n}</li>)}</ul>}
        {d.sessoes[c.id]?.startsWith("https://claude.ai/") && <a href={d.sessoes[c.id]} target="_blank" rel="noopener noreferrer">Ver a análise completa</a>}</article>))}</section></>}
    {!closed.length && d.historico && <section className="card"><h2 className="cv-h">Trades fechados</h2><p className="mt">Nenhum trade fechado ainda.</p></section>}
    {!!closed.length && <section className="card"><h2 className="cv-h">Trades fechados</h2><div className="tw"><table><thead><tr><th>Moeda</th><th>Resultado</th><th>Saída</th><th>Quando</th></tr></thead><tbody>{closed.map((x) => <tr key={`${x.moeda}${x.saiuEm}`}><td>{coin(x.moeda)} <span className="src">{sideText(x.lado)}</span></td><td className={`num ${tone(x.pnl)}`}>{usd(x.pnl)}</td><td>{x.motivo}</td><td>{when(x.saiuEm)}</td></tr>)}</tbody></table></div></section>}
    {!!others.length && <section className="card"><h2 className="cv-h">O bot, para comparar</h2><div className="tw"><table data-testid="cld-others"><thead><tr><th>Conta</th><th>Saldo</th><th>Total</th><th>Abertos</th><th>Fechados</th></tr></thead><tbody>{others.map(([k, a]) => { const t = stats(a); return <tr key={k}><td>{NAMES[k]}</td><td className="num">{usd(t.eq)}</td><td className={`num ${tone(t.pct)}`}>{pc(t.pct)}</td><td>{a.abertas.length}</td><td>{t.n}{t.n ? ` (${t.w} com lucro)` : ""}</td></tr>; })}</tbody></table></div></section>}
    <p className="src">Teste em andamento. Se perder 10% no mês, a conta fecha tudo e volta no mês seguinte. Resultado passado, ainda mais simulado, não garante resultado futuro.</p>
  </div>);
}

