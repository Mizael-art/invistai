import Link from "next/link";

/** Conta da corretora em forma de cartão: corretora, apelido, final da chave (como número de cartão), ambiente,
 *  saldo e P&L vindos da corretora. Sem valores inventados: o que não foi lido aparece como "—". */
export interface BrokerCardProps {
  exchange: "bybit" | "binance" | "demo"; label: string; keyHint: string; env: "live" | "testnet"; holder: string | null;
  equity: number | null; available: number | null; upnl: number | null; tradingEnabled: boolean; ok: boolean; updated?: string | null; href?: string;
}
const usd = (n: number | null) => (n === null ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export function BrokerCard(p: BrokerCardProps) {
  const name = p.exchange === "bybit" ? "Bybit" : p.exchange === "demo" ? "TRADEON Demo" : "Binance";
  const last4 = p.keyHint.replace(/[^A-Za-z0-9]/g, "").slice(-4).toUpperCase() || "••••";
  const body = (<>
    <div className="bcard-top">
      <span className="bcard-ex">{name}{p.label ? <small> · {p.label}</small> : null}</span>
      <span className={`bcard-env ${p.exchange === "demo" ? "demo" : p.env}`}>{p.exchange === "demo" ? "DEMO" : p.env === "testnet" ? "TESTNET" : "CONTA REAL"}</span>
    </div>
    <div className="bcard-mid">
      <span className="bcard-chip" aria-hidden="true"><i /><i /><i /></span>
      <svg className="bcard-nfc" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 7.5a6 6 0 0 1 0 9M12 5a9.5 9.5 0 0 1 0 14M15.5 2.5a13 13 0 0 1 0 19" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
    </div>
    <div className="bcard-bal"><span className="bcard-k">Saldo (patrimônio)</span><b className="num" data-testid="bcard-equity">{p.equity === null ? "—" : `US$ ${usd(p.equity)}`}</b>
      <span className="bcard-sub num">Disponível {p.available === null ? "—" : `US$ ${usd(p.available)}`} · P&L <span className={p.upnl === null ? "" : p.upnl > 0 ? "up" : p.upnl < 0 ? "dn" : ""}>{p.upnl === null ? "—" : `${p.upnl > 0 ? "+" : ""}${usd(p.upnl)}`}</span></span></div>
    <div className="bcard-num num" aria-label={`Chave terminada em ${last4}`}>•••• •••• •••• {last4}</div>
    <div className="bcard-bot">
      <div><span className="bcard-k">Titular</span><span className="bcard-h">{(p.holder ?? "—").toUpperCase()}</span></div>
      <div className="bcard-st"><span className={`bcard-dot ${p.ok ? "" : "off"}`} />{!p.ok ? "Sem leitura" : p.tradingEnabled ? "Envio ligado" : "Só leitura"}</div>
    </div>
  </>);
  const cls = `bcard ${p.exchange}${p.env === "testnet" ? " test" : ""}`;
  return p.href ? <Link href={p.href} className={cls} data-testid="bcard" aria-label={`Cartão da conta ${name}`}>{body}</Link> : <div className={cls} data-testid="bcard" role="group" aria-label={`Cartão da conta ${name}`}>{body}</div>;
}
/** Cartão vazio (sem corretora conectada). */
export function BrokerCardEmpty({ href = "/corretora?c=new" }: { href?: string }) {
  return (<Link href={href} className="bcard empty" data-testid="bcard-empty" aria-label="Conectar corretora">
    <div className="bcard-top"><span className="bcard-ex">Sua corretora</span><span className="bcard-env">BYBIT · BINANCE</span></div>
    <div className="bcard-mid"><span className="bcard-chip" aria-hidden="true"><i /><i /><i /></span></div>
    <div className="bcard-bal"><b>Conecte sua corretora</b><span className="bcard-sub">Saldo, P&L e posições aqui, como um cartão. Sem permissão de saque.</span></div>
    <div className="bcard-bot"><span className="bcard-num num">•••• •••• •••• ••••</span><span className="btn sm">Conectar</span></div>
  </Link>);
}
