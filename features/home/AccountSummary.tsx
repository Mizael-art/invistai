import Link from "next/link";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { listConnections, loadSnapshot } from "@/services/broker";
import { can } from "@/lib/plans";
import { clock, type Lang } from "@/lib/format";

const usd = (n: number | null) => (n === null ? "—" : `US$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const pnl = (n: number | null) => (n === null ? <span>—</span> : <b className={`num ${n > 0 ? "up" : n < 0 ? "dn" : ""}`}>{n > 0 ? "+" : ""}{n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>);
const px = (n: number | null) => (n === null ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 }));

/** Resumo da conta da corretora no Início (MAX, somente leitura): patrimônio, disponível, P&L aberto e realizado (separados),
 *  posições e ordens pendentes — direto da corretora, com origem e horário. Sem conexão: convite para conectar. */
export async function AccountSummary({ lang }: { lang: Lang }) {
  const ent = await getEntitlements().catch(() => null); if (!ent) return null;
  if (!can(ent.plan, "broker_api") && !(await isAdmin())) return null;
  const conns = ((await listConnections()) ?? []).filter((c) => c.status === "active");
  if (!conns.length) return (<section className="card acct acct-empty" data-testid="acct-connect"><div><span className="kicker">Sua conta</span><h2 style={{ margin: 0 }}>Conecte sua corretora</h2>
    <p className="mt" style={{ margin: "4px 0 0" }}>Veja patrimônio, P&L, posições e ordens da Bybit ou Binance aqui no Início. Chave só de leitura, sem permissão de saque.</p></div><Link href="/corretora" className="btn">Conectar</Link></section>);
  const c = conns[0]; const r = await loadSnapshot(ent.user.id, c.id);
  const name = c.exchange === "bybit" ? "Bybit" : "Binance";
  if (!r.ok) return (<section className="card acct" data-testid="acct-error"><div className="row sp"><b>{name}</b><span className="bd r">Sem leitura agora</span></div>
    <p className="note" role="alert" style={{ margin: "8px 0 0" }}>Não foi possível ler sua conta agora ({r.code}). <Link className="lnk" href="/corretora">Ver detalhes</Link></p></section>);
  const s = r.data;
  return (<section className="card acct" data-testid="acct-summary" aria-label="Resumo da conta">
    <div className="row sp"><div className="row" style={{ gap: 8 }}><span className="acct-dot" aria-hidden="true" /><b>{name}{c.label ? ` · ${c.label}` : ""}</b><span className="bd v">Conta real · leitura</span></div>
      <span className="src">Atualizado {clock(s.fetchedAt, lang)} · fonte: {name}</span></div>
    <div className="acct-k">
      <div><span>Patrimônio</span><b className="num">{usd(s.equityUsd)}</b></div>
      <div><span>Disponível</span><b className="num">{usd(s.availableUsd)}</b></div>
      <div><span>P&L não realizado</span>{pnl(s.unrealizedPnlUsd)}</div>
      <div><span>P&L realizado · 7 dias</span>{pnl(s.realizedPnl7dUsd)}</div>
      <div><span>Posições abertas</span><b className="num">{s.positions.length}</b></div>
      <div><span>Ordens pendentes</span><b className="num">{s.openOrders.length}</b></div>
    </div>
    {s.positions.length > 0 && <div className="tw"><table className="acct-t"><thead><tr><th>Ativo</th><th>Lado</th><th>Tamanho</th><th>Entrada</th><th>Atual</th><th>Stop / Alvo</th><th>P&L</th></tr></thead>
      <tbody>{s.positions.slice(0, 5).map((p) => <tr key={p.symbol + p.side}><td><b>{p.symbol}</b>{p.leverage ? <div className="src">{p.leverage}x</div> : null}</td><td><span className={`dirb ${p.side}`}>{p.side === "long" ? "Long" : "Short"}</span></td>
        <td className="num">{p.size}</td><td className="num">{px(p.entry)}</td><td className="num">{px(p.mark)}</td><td className="num">{px(p.sl)} / {px(p.tp)}</td><td>{pnl(p.pnl)}{p.pnlPct !== null && <div className="src">{p.pnlPct > 0 ? "+" : ""}{p.pnlPct.toFixed(2)}%</div>}</td></tr>)}</tbody></table></div>}
    {s.errors.length > 0 && <p className="src">Algumas seções não puderam ser lidas agora.</p>}
    <div className="row" style={{ gap: 8 }}><Link href={`/corretora?c=${c.id}`} className="btn s sm">Conta completa e histórico</Link><Link href="/oportunidades" className="btn sm">Oportunidades da IA</Link></div>
  </section>);
}
