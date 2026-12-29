import Link from "next/link";
import { AutoRefresh } from "@/features/claude/AutoRefresh";
import { DeskTabs } from "@/features/methods/DeskTabs";
import { PosCard } from "@/features/methods/PosCard";
import { NoTrades } from "@/features/methods/TradeCard";
import { stats, type Desk } from "@/features/claude/desk";
import { MethodCard, type MethodOn } from "@/features/methods/MethodCard";
import { botHealth, monthPct, type BotAcc } from "./botView";

const pc = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const tone = (n: number) => (n < 0 ? "dn" : n > 0 ? "up" : "");

/** O Bot em conta simulada, só leitura. MAX vê os trades abertos; os outros planos, só o histórico. */
export function BotDesk({ d, now, owner = false, on = null }: { d: Desk; now: number; owner?: boolean; on?: MethodOn }) {
  const a = d.contas.bot as BotAcc | undefined, h = botHealth(d, now);
  if (!a) return <p className="note" role="status" data-testid="bot-none">O bot ainda não rodou. Ele aparece aqui depois do primeiro ciclo.</p>;
  const s = stats(a), m = monthPct(a, s.eq), curve = d.curva.map((c) => c[1].bot).filter((v) => typeof v === "number"), closed = [...a.fechadas].sort((x, y) => y.saiuEm - x.saiuEm).slice(0, 30);
  return (<div className="cld" data-testid="bot-desk">
    <AutoRefresh />
    <MethodCard id="bot" on={on} ok={h.ok} checked={h.ok ? h.text.replace("Bot ligado. Última conferência", "Funcionando, conferido") : "Com problema agora"} equity={s.eq} start={s.start} curve={curve} copy={!d.historico} stats={[{ k: "Este mês", v: pc(m), tone: tone(m) }, d.historico ? { k: "Acerto", v: s.rate === null ? "—" : `${Math.round(s.rate)}%` } : { k: "Abertos", v: `${a.abertas.length} de 3` }, { k: "Fechados", v: String(s.n), s: s.n ? `${s.w} com lucro` : undefined }]} />
    {!h.ok && <p className="note warn" role="status" data-testid="bot-health">{h.text}</p>}
    <p className="src" data-testid="bot-sim">Conta simulada: preços reais, dinheiro fictício.{owner && " Você recebe um aviso no celular quando ele abre um trade."}</p>
    {d.historico && <section className="card a24-lock" data-testid="bot-locked"><h2>Você está vendo o histórico</h2><p className="mt">Os trades abertos do Bot e a cópia para a sua conta são do plano Max.</p><Link className="btn" href="/assinatura">Ver planos</Link></section>}
    {a.mes?.parado && <p className="note" role="status" data-testid="bot-month">{a.mes.por === "meta do mes" ? "O mês bateu +10%. O bot guardou o ganho e volta a operar no mês que vem." : "O mês caiu 10%. O bot parou para proteger a conta e volta no mês que vem."}</p>}
    <DeskTabs tabs={[...(d.historico ? [] : [{ id: "open", label: `Abertos (${a.abertas.length})`, body: a.abertas.length ? <div className="bp-list">{a.abertas.map((p, i) => <PosCard open={i === 0} m="bot" admin={owner} key={p.moeda} p={p} now={now} />)}</div> : <NoTrades title="Nenhum trade aberto agora." text="O bot procura a cada 4 horas e só entra nos melhores sinais, então pode passar dias sem operar." /> }]),
      { id: "closed", label: `Encerrados (${a.fechadas.length})`, body: closed.length ? <div className="bp-list">{closed.map((x) => <PosCard m="bot" admin={owner} key={`${x.moeda}${x.saiuEm}`} p={x} now={now} />)}</div> : <NoTrades title="Nenhum trade encerrado ainda." text="Cada trade aparece aqui quando o stop, o prazo ou a meta do mês encerrar." /> }]} />
    <p className="src">Teste em andamento. Resultado simulado não garante resultado futuro.</p>
  </div>);
}
