import { Coin } from "@/components/ui/Coin";
import Link from "next/link";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { activeAccount, loadSnapshot, EX_NAME } from "@/services/broker";
import { clock, type Lang } from "@/lib/format";
import { BrokerCard, BrokerCardEmpty } from "@/features/broker/BrokerCard";

const pnl = (n: number | null) => (n === null ? <span>—</span> : <b className={`num ${n > 0 ? "up" : n < 0 ? "dn" : ""}`}>{n > 0 ? "+" : ""}{n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>);
const px = (n: number | null) => (n === null ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 }));

/** Resumo da conta da corretora no Início (MAX, somente leitura): patrimônio, disponível, P&L aberto e realizado (separados),
 *  posições e ordens pendentes — direto da corretora, com origem e horário. Sem conexão: convite para conectar. */
export async function AccountSummary({ lang }: { lang: Lang }) {
  const ent = await getEntitlements().catch(() => null); if (!ent) return null;
  const acct = await activeAccount(ent.plan, await isAdmin()); if (!acct.realAllowed && acct.mode !== "demo") return null;
  const conns = acct.conns.filter((c) => c.status === "active");
  if (!conns.length) return (<section className="acct-wrap" data-testid="acct-connect" aria-label="Sua conta"><BrokerCardEmpty />
    <div className="card acct-side"><span className="kicker">Sua conta</span><h2 style={{ margin: 0 }}>Sua corretora como um cartão</h2>
      <p className="mt" style={{ margin: 0 }}>Conecte a Bybit ou a Binance e veja saldo, P&L, posições e ordens aqui no Início. A chave nunca tem permissão de saque.</p>
      <div><Link href="/corretora?c=new" className="btn">Conectar</Link></div></div></section>);
  const c = conns[0]; const r = await loadSnapshot(ent.user.id, c.id);
  const name = c.exchange === "demo" ? "Conta demo" : EX_NAME[c.exchange];
  const card = (s: { equityUsd: number | null; availableUsd: number | null; unrealizedPnlUsd: number | null } | null) => <BrokerCard exchange={c.exchange} label={c.label} keyHint={c.key_hint} env={c.env} holder={ent.user.name?.trim() || null}
    equity={s?.equityUsd ?? null} available={s?.availableUsd ?? null} upnl={s?.unrealizedPnlUsd ?? null} tradingEnabled={c.trading_enabled} ok={!!s} href={`/corretora?c=${c.id}`} />;
  if (!r.ok) return (<section className="acct-wrap" data-testid="acct-error">{card(null)}<div className="card acct-side"><div className="row sp"><b>{name}</b><span className="bd r">Sem leitura agora</span></div>
    <p className="note" role="alert" style={{ margin: 0 }}>Não foi possível ler sua conta agora ({r.code}). <Link className="lnk" href="/corretora">Ver detalhes</Link></p></div></section>);
  const s = r.data;
  return (<section className="acct-wrap" data-testid="acct-summary" aria-label="Resumo da conta">
    {card(s)}
    <div className="acct-side">
      <div className="row sp"><span className="kicker" style={{ margin: 0 }}>Sua conta</span><span className="src">Atualizado {clock(s.fetchedAt, lang)} · fonte: {name}</span></div>
      <div className="acct-k6">
        <div><span>P&L realizado · 7d</span>{pnl(s.realizedPnl7dUsd)}</div>
        <div><span>Posições abertas</span><b className="num">{s.positions.length}</b></div>
        <div><span>Ordens pendentes</span><b className="num">{s.openOrders.length}</b></div>
      </div>
      {s.positions.length > 0 && <div className="card" style={{ padding: 0 }}><div className="tw"><table className="acct-t"><thead><tr><th>Ativo</th><th>Lado</th><th>Tamanho</th><th>Entrada</th><th>Atual</th><th>Stop / Alvo</th><th>P&L</th></tr></thead>
        <tbody>{s.positions.slice(0, 5).map((p) => <tr key={p.symbol + p.side}><td><b className="coin-l"><Coin symbol={p.symbol} size={22} />{p.symbol}</b>{p.leverage ? <div className="src">{p.leverage}x</div> : null}</td><td><span className={`dirb ${p.side}`}>{p.side === "long" ? "Long" : "Short"}</span></td>
          <td className="num">{p.size}</td><td className="num">{px(p.entry)}</td><td className="num">{px(p.mark)}</td><td className="num">{px(p.sl)} / {px(p.tp)}</td><td>{pnl(p.pnl)}{p.pnlPct !== null && <div className="src">{p.pnlPct > 0 ? "+" : ""}{p.pnlPct.toFixed(2)}%</div>}</td></tr>)}</tbody></table></div></div>}
      {s.errors.length > 0 && <p className="src">Algumas seções não puderam ser lidas agora.</p>}
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><Link href={`/corretora?c=${c.id}`} className="btn s sm">Conta completa e histórico</Link><Link href="/oportunidades" className="btn sm">Oportunidades da IA</Link></div>
    </div>
  </section>);
}
