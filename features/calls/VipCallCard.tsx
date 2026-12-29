import Link from "next/link";
import { Coin } from "@/components/ui/Coin";
import { Icon } from "@/components/ui/Icon";
import { clock, type Lang } from "@/lib/format";
import { curStop, movePct, targets, type VipCall } from "@/lib/calls";
import { METHODS } from "@/lib/tradeBox";
import { callBoxHref, callContract, tradeHref } from "@/lib/callView";
import { CallLive } from "./CallLive";
import { lv, sgn } from "./CallCard";

/** Há quanto tempo a call está aberta (ou quanto durou): "2d 10h", "5h 20min", "12min", "agora". */
export function spanText(from: string, to: number): string { const m = Math.max(0, Math.floor((to - Date.parse(from)) / 60e3)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}min` : m ? `${m}min` : "agora"; }

/** Call do assinante: fechada mostra o essencial (ROI, régua e preços); aberta explica onde entrar, onde parar e onde lucrar.
 *  Na lista ela abre no toque; na página da call (sem href) já vem aberta. */
export function VipCallCard({ c, l, lang, href }: { c: VipCall; l: Record<string, string>; lang: Lang; href?: string }) {
  const tps = targets(c), pt = lang === "pt", up = c.direction === "long", active = c.status === "active", go = active ? tradeHref(c) : null, see = callBoxHref(c), res = c.gross_result_pct ?? 0;
  const st = active ? ["live", pt ? "Ativa" : "Active"] : c.status === "canceled" ? ["cx", l["cv.st.canceled"]] : c.status === "draft" ? ["cx", l["cv.st.draft"]] : c.close_reason === "stop" ? ["neg", "Stop"] : [res > 0 ? "pos" : res < 0 ? "neg" : "cx", l["cv.st.closed"]];
  const span = spanText(c.published_at ?? c.created_at, active ? Date.now() : Date.parse(c.closed_at ?? c.updated_at));
  const head = <CallLive symbol={callContract(c)} direction={c.direction} entry={c.entry} stop={c.stop} trail={c.trail} tps={tps} hit={c.targets_hit} leverage={c.leverage} active={active} exit={c.status === "closed" ? c.exit_price : null} result={c.status === "closed" ? c.gross_result_pct : null} lang={lang}
    id={<><Coin symbol={c.symbol} size={40} /><span className="tc-i"><span className="tc-n"><b>{c.symbol.replace(/\/USDT$/, "").replace("/", "")}</b><em className={`bp-side ${up ? "l" : "s"}`}>{up ? "Long" : "Short"}</em></span><small><em className="tc-m m-vip">Call VIP</em> {active && pt && span !== "agora" ? "há " : ""}{span} · <span className={`tc-st ${st[0]}`} data-testid="cv-status">{st[1]}</span></small></span></>}
    tags={c.targets_hit > 0 ? <span className="cl-st pos">TP{c.targets_hit} ✓</span> : null} />;
  const body = (<div className="vc-b">
    <p className="mt vc-say">{l[`cv.m.${c.market}`]} · {clock(c.published_at ?? c.created_at, lang)}. {up ? (pt ? "Ganha se o preço subir." : "Gains if price rises.") : (pt ? "Ganha se o preço cair." : "Gains if price falls.")}</p>
    {href ? <dl className="tc-kv">
      <div><dt>{pt ? "Entrada" : "Entry"}</dt><dd>{lv(c.entry, lang)}</dd></div><div><dt>{c.trail && c.source ? (pt ? "Stop móvel" : "Trailing stop") : "Stop"}</dt><dd className={movePct(c, curStop(c)) > 0 ? "up" : movePct(c, curStop(c)) < 0 ? "dn" : ""}>{lv(curStop(c), lang)}<small>{sgn(movePct(c, curStop(c)), lang)}</small></dd></div>{!tps.length && <div><dt>{pt ? "Alvo" : "Target"}</dt><dd>{pt ? "Livre" : "Open"}<small>{pt ? "stop móvel" : "trailing stop"}</small></dd></div>}
      {tps.map((t, i) => <div key={i}><dt>{tps.length > 1 ? pt ? `Alvo ${i + 1}` : `Target ${i + 1}` : pt ? "Alvo" : "Target"}{c.targets_hit > i ? " ✓" : ""}</dt><dd className="up">{lv(t, lang)}<small>{sgn(movePct(c, t), lang)}</small></dd></div>)}
    </dl> : <dl className="vc-lv">
      <div className="en"><dt>{pt ? "Entrar em" : "Enter at"}</dt><dd className="num">{lv(c.entry, lang)}</dd></div>
      <div className="st"><dt>{movePct(c, curStop(c)) > 0 ? (pt ? "Stop (protege o lucro)" : "Stop (locks in profit)") : movePct(c, curStop(c)) === 0 ? (pt ? "Stop (na entrada)" : "Stop (at entry)") : pt ? "Stop (sai no prejuízo)" : "Stop (exit at a loss)"}</dt><dd className="num">{lv(curStop(c), lang)} <small>{sgn(movePct(c, curStop(c)), lang)}</small></dd></div>
      {tps.map((t, i) => <div key={i} className={`tp${c.targets_hit > i ? " ok" : ""}`}><dt>TP{i + 1}{i === 0 ? (pt ? " (sai no lucro)" : " (take profit)") : ""}{c.targets_hit > i ? (pt ? " ✓ atingido" : " ✓ hit") : ""}</dt><dd className="num">{lv(t, lang)} <small>{sgn(movePct(c, t), lang)}</small></dd></div>)}
    </dl>}
    {c.source && <p className="a24-set" data-testid="cv-source"><b>{METHODS[c.source]} {pt ? "cuida da saída." : "manages the exit."}</b> {active ? (pt ? "O stop acompanha o preço e a call fecha quando ele fechar." : "The stop follows the price and the call closes when it does.") : ""}</p>}
    {(go || see || href) && <div className="tc-a">{go && <Link href={go} className="btn" data-testid="cv-trade"><Icon name="candles" size={18} />{pt ? "Operar esta call" : "Trade this call"}</Link>}{see && <a href={see} className="btn s" data-testid="cv-chart">{pt ? "Ver no gráfico" : "See on chart"}</a>}{href && <Link href={href} className="btn s" data-testid="cv-open">{pt ? "Ver detalhes" : "Details"}</Link>}</div>}
  </div>);
  return href ? <details className={`vc tc ${c.direction}`} data-testid="cv-card" data-status={c.status}><summary>{head}</summary>{body}</details> : <article className={`vc tc ${c.direction}`} data-testid="cv-card" data-status={c.status}>{head}{body}</article>;
}
