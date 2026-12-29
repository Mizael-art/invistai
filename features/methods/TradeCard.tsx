import type { ReactNode } from "react";
import { Coin } from "@/components/ui/Coin";
import { METHODS, type Method } from "@/lib/tradeBox";

/** Cartão de trade igual para IA 24h, Claude e Bot (as Calls VIP usam o mesmo visual). O texto de cada método entra como conteúdo. */
export interface TradeInfo {
  symbol: string; side: "long" | "short"; closed: boolean; /** "Stop móvel · há 5 h" ou "há 3 d" */ time: string; method: Method; /** ex.: "só observação" */ badge?: string;
  entry: number; /** preço de agora ou de saída */ mark: number | null; stop0: number; /** stop que vale agora */ stop: number; target: number | null; targetLabel?: string;
  /** resultado em dinheiro; sem ele aparece só a variação do preço */ money: number | null; unit?: "USDT" | "US$"; margin?: number | null; lev?: number | null; risk?: number | null; chart: string;
}
const n2 = (v: number, d = 2) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
export const signed = (v: number, d = 2) => `${v >= 0 ? "+" : "−"}${n2(Math.abs(v), d)}`;
export const price = (v: number) => (v >= 100 ? n2(v) : v >= 1 ? n2(v, 4) : v.toLocaleString("pt-BR", { maximumSignificantDigits: 5 }));
export const ago = (t: string | number, now = Date.now()) => { const m = Math.max(0, Math.round((now - new Date(t).getTime()) / 60e3)); return m < 1 ? "agora" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };

/** Fechado, o cartão mostra o essencial em uma linha e a régua do stop ao alvo; no toque, abre preços, motivo e botões. */
export function TradeCard({ t, id, testid, chartTest = "ver-grafico", open = false, actions, children }: { t: TradeInfo; id?: string; testid?: string; chartTest?: string; open?: boolean; actions?: ReactNode; children?: ReactNode }) {
  const L = t.side === "long", d = L ? 1 : -1, e = t.entry, gain = t.mark ? (((t.mark - e) * d) / e) * 100 : null, res = t.money ?? gain, tone = res === null ? "" : res >= 0 ? "up" : "dn", pc = (v: number) => `${signed(((v - e) / e) * 100)}%`, moved = Math.abs(t.stop - t.stop0) > e * 1e-7;
  const end = t.target ?? e + d * 3 * Math.abs(e - t.stop0), at = (v: number) => Math.min(100, Math.max(0, ((v - t.stop0) / (end - t.stop0)) * 100)), pe = at(e), pm = t.mark ? at(t.mark) : pe, plain = (v: number) => (t.unit === "US$" ? `US$ ${n2(v)}` : `${n2(v)} USDT`), cash = (v: number) => `${v >= 0 ? "+" : "−"}${plain(Math.abs(v))}`;
  const main = t.money !== null ? cash(t.money) : gain === null ? "—" : `${signed(gain)}%`, sub = t.money !== null && t.margin ? `${signed((t.money / t.margin) * 100, 1)}% da margem` : t.money !== null && gain !== null ? `${signed(gain)}% no preço` : "variação do preço";
  return <details className={`tc${t.closed ? " closed" : ""}`} id={id} data-testid={testid} open={open || undefined}>
    <summary className="tc-s"><span className="tc-h"><Coin symbol={t.symbol} size={40} /><span className="tc-i"><span className="tc-n"><b>{t.symbol.replace(/USDT$/, "")}</b><em className={`bp-side ${L ? "l" : "s"}`}>{L ? "Long" : "Short"}</em></span><small><em className={`tc-m m-${t.method}`}>{METHODS[t.method]}</em> {t.time}{t.badge ? ` · ${t.badge}` : ""}</small></span><span className="tc-r"><b className={`num ${tone}`} data-testid="tc-res">{main}</b><small>{sub}</small></span></span>
      {t.stop0 > 0 && <span className="tc-bar" role="img" aria-label={`Régua do stop ao ${t.target ? "alvo" : "ganho"}: entrada ${price(e)}${t.mark ? `, ${t.closed ? "saída" : "preço"} ${price(t.mark)}` : ""}`}><i className={tone} style={{ left: `${Math.min(pe, pm)}%`, width: `${Math.abs(pm - pe)}%` }} /><u style={{ left: `${pe}%` }} /></span>}</summary>
    <div className="tc-b"><dl className="tc-kv"><div><dt>Entrada</dt><dd>{price(e)}</dd></div><div><dt>{t.closed ? "Saída" : "Agora"}</dt><dd>{t.mark ? price(t.mark) : "—"}</dd></div><div><dt>{moved ? "Stop móvel" : "Stop"}</dt><dd className={moved && d * (t.stop - e) > 0 ? "up" : "dn"}>{t.stop > 0 ? <>{price(t.stop)}<small>{pc(t.stop)}</small></> : "—"}</dd></div><div><dt>{t.targetLabel ?? "Alvo"}</dt>{t.target ? <dd className="up">{price(t.target)}<small>{pc(t.target)}</small></dd> : <dd>Livre<small>stop móvel</small></dd>}</div>
      {t.risk ? <div className="w"><dt>Perde se bater no stop inicial</dt><dd>{plain(t.risk)}</dd></div> : null}{t.margin ? <div className="w"><dt>Margem{t.lev ? ` (${n2(t.lev, 0)}x)` : ""}</dt><dd>{plain(t.margin)}</dd></div> : null}</dl>
      {children}
      <div className="tc-a"><a className="btn" href={t.chart} data-testid={chartTest}>Ver no gráfico</a>{actions}</div></div>
  </details>;
}
export const NoTrades = ({ title, text }: { title: string; text: string }) => <div className="card empty"><b>{title}</b><span>{text}</span></div>;
