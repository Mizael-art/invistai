import Link from "next/link";
import { Coin } from "@/components/ui/Coin";
import { Icon } from "@/components/ui/Icon";
import { clock, type Lang } from "@/lib/format";
import { movePct, targets, type VipCall } from "@/lib/calls";
import { callContract, tradeHref } from "@/lib/callView";
import { CallLive } from "./CallLive";
import { lv, sgn, StatusPill } from "./CallCard";

/** Call do assinante, em linguagem direta: onde entrar, onde sair no prejuízo e onde sair no lucro, com o preço de agora. */
export function VipCallCard({ c, l, lang, href }: { c: VipCall; l: Record<string, string>; lang: Lang; href?: string }) {
  const tps = targets(c); const pt = lang === "pt"; const up = c.direction === "long"; const active = c.status === "active"; const go = active ? tradeHref(c) : null;
  return (<article className={`card vc ${c.direction}`} data-testid="cv-card" data-status={c.status}>
    <header className="vc-h"><Coin symbol={c.symbol} size={42} />
      <div className="vc-id"><b>{c.symbol}</b><span className="src">{l[`cv.m.${c.market}`]} · {clock(c.published_at ?? c.created_at, lang)}</span></div><StatusPill c={c} l={l} lang={lang} /></header>
    <div className="vc-dir"><span className={`vc-side ${c.direction}`}>{up ? "▲ LONG" : "▼ SHORT"}</span><span>{up ? (pt ? "Ganha se o preço subir" : "Gains if price rises") : (pt ? "Ganha se o preço cair" : "Gains if price falls")}</span>{c.leverage ? <span className="vc-lev num">{lv(c.leverage, lang)}x</span> : null}</div>
    <CallLive symbol={callContract(c)} direction={c.direction} entry={c.entry} stop={c.stop} tps={tps} hit={c.targets_hit} leverage={c.leverage} active={active} exit={c.status === "closed" ? c.exit_price : null} lang={lang} />
    <dl className="vc-lv">
      <div className="en"><dt>{pt ? "Entrar em" : "Enter at"}</dt><dd className="num">{lv(c.entry, lang)}</dd></div>
      <div className="st"><dt>{pt ? "Stop (sai no prejuízo)" : "Stop (exit at a loss)"}</dt><dd className="num">{lv(c.stop, lang)} <small>{sgn(movePct(c, c.stop), lang)}</small></dd></div>
      {tps.map((t, i) => <div key={i} className={`tp${c.targets_hit > i ? " ok" : ""}`}><dt>TP{i + 1}{i === 0 ? (pt ? " (sai no lucro)" : " (take profit)") : ""}{c.targets_hit > i ? (pt ? " ✓ atingido" : " ✓ hit") : ""}</dt><dd className="num">{lv(t, lang)} <small>{sgn(movePct(c, t), lang)}</small></dd></div>)}
    </dl>
    {(go || href) && <div className="vc-a">{go && <Link href={go} className="btn" data-testid="cv-trade"><Icon name="candles" size={18} />{pt ? "Operar esta call" : "Trade this call"}</Link>}{href && <Link href={href} className="btn s" data-testid="cv-open">{pt ? "Ver detalhes" : "Details"}</Link>}</div>}
  </article>);
}
