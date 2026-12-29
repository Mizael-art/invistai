import type { ReactNode } from "react";
import { Coin } from "@/components/ui/Coin";

/** Cartão de trade igual para IA 24h, Claude e Bot: quem é, quanto está dando, os preços, a régua e o botão do gráfico. O texto de cada método entra como conteúdo. */
export interface TradeInfo {
  symbol: string; side: "long" | "short"; closed: boolean; /** "Stop móvel · há 5 h" ou "há 3 d" */ time: string; badge?: { text: string; warn?: boolean };
  entry: number; /** preço de agora ou de saída */ mark: number | null; stop0: number; /** stop que vale agora */ stop: number; target: number | null; targetLabel?: string;
  /** resultado em dinheiro; sem ele aparece só a variação do preço */ money: number | null; unit?: "USDT" | "US$"; margin?: number | null; lev?: number | null; risk?: number | null; chart: string;
}
const n2 = (v: number, d = 2) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
export const signed = (v: number, d = 2) => `${v >= 0 ? "+" : "−"}${n2(Math.abs(v), d)}`;
export const price = (v: number) => (v >= 100 ? n2(v) : v >= 1 ? n2(v, 4) : v.toLocaleString("pt-BR", { maximumSignificantDigits: 5 }));
export const ago = (t: string | number, now = Date.now()) => { const m = Math.max(0, Math.round((now - new Date(t).getTime()) / 60e3)); return m < 1 ? "agora" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };

export function TradeCard({ t, id, testid, chartTest = "ver-grafico", actions, children }: { t: TradeInfo; id?: string; testid?: string; chartTest?: string; actions?: ReactNode; children?: ReactNode }) {
  const L = t.side === "long", d = L ? 1 : -1, e = t.entry, r = t.mark ? ((t.mark - e) * d) / Math.abs(e - t.stop0) : null, res = t.money ?? r, tone = res === null ? "" : res >= 0 ? "up" : "dn", pc = (v: number) => `${signed(((v - e) / e) * 100)}%`, gain = t.mark ? (((t.mark - e) * d) / e) * 100 : null, moved = Math.abs(t.stop - t.stop0) > e * 1e-7;
  const end = t.target ?? e + d * 3 * Math.abs(e - t.stop0), lo = Math.min(t.stop0, end), hi = Math.max(t.stop0, end), at = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))}%`, cash = (v: number) => (t.unit === "US$" ? `${v >= 0 ? "+" : "−"}US$ ${n2(Math.abs(v))}` : `${signed(v)} USDT`), plain = (v: number) => (t.unit === "US$" ? `US$ ${n2(v)}` : `${n2(v)} USDT`);
  return <article className={`bp ${t.closed ? "closed" : ""}`} id={id} data-testid={testid}>
    <header className="bp-h"><span className="bp-sym"><Coin symbol={t.symbol} size={26} /><b>{t.symbol}</b><span className={`bp-side ${L ? "l" : "s"}`}>{L ? "Long" : "Short"}</span>{t.badge && <span className={`bd ${t.badge.warn ? "warnb" : ""}`}>{t.badge.text}</span>}</span><span className="mt bp-t">{t.time}</span></header>
    <div className="bp-pnl"><div><span className="mt">{t.closed ? "Resultado" : "Agora"}</span><b className={`mono ${tone}`} data-testid="tc-res">{t.money !== null ? cash(t.money) : gain === null ? "—" : `${signed(gain)}%`}</b></div>{t.money !== null && t.margin && t.margin > 0 ? <div className="bp-pr"><b className={`mono ${tone}`}>{signed((t.money / t.margin) * 100, 1)}%</b><small className="mt">da margem</small></div> : t.money !== null && gain !== null ? <div className="bp-pr"><b className={`mono ${gain >= 0 ? "up" : "dn"}`}>{signed(gain)}%</b><small className="mt">variação do preço</small></div> : <div className="bp-pr"><small className="mt">variação do preço</small></div>}</div>
    <dl className="bp-kv"><div><dt>Entrada</dt><dd className="mono">{price(e)}</dd></div><div><dt>{t.closed ? "Saída" : "Preço"}</dt><dd className="mono">{t.mark ? price(t.mark) : "—"}</dd></div><div><dt>{moved ? "Stop móvel" : "Stop"}</dt><dd className={`mono ${moved && d * (t.stop - e) > 0 ? "up" : "dn"}`}>{t.stop > 0 ? <>{price(t.stop)} <small>{pc(t.stop)}</small></> : "—"}</dd></div><div><dt>{t.targetLabel ?? "Alvo"}</dt>{t.target ? <dd className="mono up">{price(t.target)} <small>{pc(t.target)}</small></dd> : <dd>Stop móvel</dd>}</div>
      {t.risk ? <div><dt>Perde se bater no stop inicial</dt><dd className="mono">{plain(t.risk)}</dd></div> : null}{t.margin ? <div><dt>Margem{t.lev ? ` (${n2(t.lev, 0)}x)` : ""}</dt><dd className="mono">{plain(t.margin)}</dd></div> : null}</dl>
    {!t.closed && t.mark && <div className="bp-bar"><div className={`bp-track ${L ? "" : "s"}`}><i className="bp-ent" style={{ left: at(e) }} /><i className={`bp-now ${tone}`} style={{ left: at(t.mark) }} /></div></div>}
    {children}
    <div className="row a24-act"><a className="btn s sm" href={t.chart} data-testid={chartTest}>Ver no gráfico</a>{actions}</div>
  </article>;
}
export const NoTrades = ({ title, text }: { title: string; text: string }) => <div className="card empty"><b>{title}</b><span>{text}</span></div>;
