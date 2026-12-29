"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Coin } from "@/components/ui/Coin";
import { MoveStop } from "@/features/admin/MoveStop";
import { RepostCall } from "@/features/admin/RepostCall";
import { secureFetch } from "@/features/security/secureFetch";
import { METHODS } from "@/lib/tradeBox";
import { callContract, callNow } from "@/lib/callView";
import { targets, type VipCall } from "@/lib/calls";

type Count = { open: number; closing: number; closed: number; fail: number };
const px = (v: number) => v.toLocaleString("pt-BR", { maximumSignificantDigits: 6 }), pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`, contas = (n: number) => `${n} ${n === 1 ? "conta" : "contas"}`;
/** Calls ativas com o preço de agora, a distância do stop e quem está no automático. Fechar aqui vale para todos. */
export function LiveCalls({ calls, counts }: { calls: VipCall[]; counts: Record<string, Count> }) {
  const [px1, setPx] = useState<Record<string, number>>({}), [off, setOff] = useState(false);
  useEffect(() => { let on = true; const go = () => { if (document.visibilityState !== "visible") return; fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: { symbol: string; last: number | null }[] }) => { if (!on || !j.tickers) return; setOff(false); setPx(Object.fromEntries(j.tickers.filter((t) => t.last).map((t) => [t.symbol, t.last!]))); }).catch(() => { if (on) setOff(true); }); }; go(); const t = setInterval(go, 10_000); return () => { on = false; clearInterval(t); }; }, []);
  if (!calls.length) return <div className="ad-empty"><b>Nenhuma call ativa</b><span>Publique uma call para ela aparecer aqui com o preço ao vivo.</span><Link className="btn sm" href="/admin/calls/nova">Nova call</Link></div>;
  return (<><ul className="ad-calls">{calls.map((c) => <Row key={c.id} c={c} now={px1[callContract(c) ?? ""] ?? null} n={counts[c.id]} />)}</ul>{off && <p className="src" role="status">Preço ao vivo fora do ar. Tentando de novo.</p>}</>);
}
function Row({ c, now, n }: { c: VipCall; now: number | null; n?: Count }) {
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), v = callNow({ ...c, tps: targets(c) }, now), res = v.move === null ? null : v.move * (c.leverage ?? 1), cripto = !!callContract(c);
  async function fecha() { if (!now) return; setBusy(true); setErr(null); const r = await secureFetch(`/api/admin/calls/${c.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "close", reason: "manual", exit: now }) }).catch(() => null); setBusy(false); setSure(false); if (r?.ok) window.location.reload(); else setErr("Não foi possível fechar. A call continua aberta."); }
  return (<li data-testid="ad-call"><div className="ad-c1"><Coin symbol={c.symbol.split("/")[0]} size={34} /><span className="cm-rt"><b>{c.symbol}</b><small>{c.direction === "long" ? "Compra" : "Venda"}{c.leverage ? ` ${c.leverage}x` : ""}</small></span><span className="ad-res"><b className={`num ${res === null ? "" : res >= 0 ? "up" : "dn"}`}>{res === null ? "—" : pct(res)}</b><small className="num">{now ? px(now) : cripto ? "carregando" : "sem preço ao vivo"}</small></span></div>
    <div className="ad-rule" aria-hidden="true"><i className="en" style={{ left: `${v.entryAt}%` }} />{v.tpsAt.map((t, i) => <i key={i} className="tp" style={{ left: `${t}%` }} />)}{v.nowAt !== null && <i className={`now ${v.move! >= 0 ? "up" : "dn"}`} style={{ left: `${v.nowAt}%` }} />}</div>
    <div className="ad-lv"><span>Stop <b className="num">{px(c.trail ?? c.stop)}</b></span><span>Entrada <b className="num">{px(c.entry)}</b></span><span>Alvo <b className="num">{targets(c).length ? px(targets(c).at(-1)!) : c.source ? METHODS[c.source] : "—"}</b></span></div>
    <div className="ad-c2"><small>{n ? [n.open && `${contas(n.open)} no automático com posição`, n.closing && `${contas(n.closing)} fechando`, n.fail && `${contas(n.fail)} não abriram`].filter(Boolean).join(" · ") || "Nenhuma posição aberta no automático" : "Ninguém entrou pelo automático"}</small>
      <div className="row">{sure ? <><button type="button" className="btn d sm" disabled={busy} onClick={fecha} data-testid="ad-sim">{busy ? "Fechando…" : `Fechar tudo a ${now ? px(now) : ""}`}</button><button type="button" className="btn s sm" disabled={busy} onClick={() => setSure(false)}>Voltar</button></> : <><button type="button" className="btn d sm" disabled={!now} onClick={() => setSure(true)} data-testid="ad-fecha">Fechar agora</button><Link className="btn s sm" href={`/admin/calls/${c.id}`}>Gerenciar</Link></>}</div></div><div className="ad-more"><MoveStop c={c} now={now} /><RepostCall c={c} now={now} /></div>{err && <p className="note" role="alert">{err}</p>}</li>);
}
