"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { sizePosition } from "@/lib/trading/risk";
import type { ConnLite, Opportunity } from "./types";

const f = (n: number | null | undefined, d = 2) => (n === null || n === undefined || !Number.isFinite(n) ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
const p = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 });
const TRADE_URL = { bybit: (s: string, spot: boolean) => (spot ? `https://www.bybit.com/trade/spot/${s.replace(/USDT$/, "")}/USDT` : `https://www.bybit.com/trade/usdt/${s}`),
  binance: (s: string, spot: boolean) => (spot ? `https://www.binance.com/pt-BR/trade/${s.replace(/USDT$/, "")}_USDT` : `https://www.binance.com/pt-BR/futures/${s}`) } as const;

/** Tela de confirmação do trade: corretora/conta, ordem, tamanho, margem, perda no stop, custos e avisos.
 *  Nesta versão a TRADEON NÃO envia a ordem: o usuário copia os parâmetros ou abre a corretora. Nada é marcado como executado. */
export function TradeTicket({ op, conns, onClose }: { op: Opportunity; conns: ConnLite[]; onClose: () => void }) {
  const [conn, setConn] = useState(conns[0]?.id ?? ""); const [type, setType] = useState<"mercado" | "limite">(op.entryType);
  const [tp, setTp] = useState(op.targets.length - 1); const [risk, setRisk] = useState(op.riskUsd); const [ok, setOk] = useState(false); const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus(); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const s = useMemo(() => sizePosition({ side: op.side, entry: op.entry, stop: op.stop, riskUsd: risk, capitalUsd: null, maxLeverage: op.sizing.leverage, feeRate: op.feeRate, slipPct: type === "mercado" ? op.slipPct : 0, rules: op.rulesVerified ? { qtyStep: 0, minQty: 0, minNotional: 0, tickSize: 0, maxLeverage: null, verified: true } : null, market: op.market }), [op, risk, type]);
  const qty = risk === op.riskUsd ? op.sizing.qty : s.qty; const lev = op.sizing.leverage; const notional = qty * op.entry; const margin = op.market === "futures" ? notional / lev : notional;
  const loss = qty * Math.abs(op.entry - op.stop) + notional * op.feeRate * 2 + (type === "mercado" ? notional * op.slipPct / 100 : 0);
  const over = loss > op.riskUsd * 1.02;
  const c = conns.find((x) => x.id === conn) ?? null;
  const text = [`${op.display} ${op.side === "long" ? "LONG (compra)" : "SHORT (venda)"} — ${op.market === "futures" ? `futuros perpétuos, ${lev}x` : "spot"}`,
    `Ordem: ${type === "mercado" ? "a mercado" : `limitada em ${p(op.entry)}`}`, `Quantidade: ${qty}`, `Stop-loss: ${p(op.stop)}`, `Take-profit: ${p(op.targets[tp])}`,
    `Risco no stop (estimado, com custos): ${f(loss)} USDT`].join("\n");
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); } };
  return (<div className="tt-ov" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()}>
    <div className="tt" role="dialog" aria-modal="true" aria-labelledby="tt-h" tabIndex={-1} ref={box} data-testid="trade-ticket">
      <div className="row sp"><h2 id="tt-h">Confirmar trade</h2><button type="button" className="ic" aria-label="Fechar" onClick={onClose}>✕</button></div>
      <div className="tt-acc">
        <label className="field"><span>Corretora e conta de destino</span>
          {conns.length ? <select value={conn} onChange={(e) => setConn(e.target.value)}>{conns.map((x) => <option key={x.id} value={x.id}>{x.exchange === "bybit" ? "Bybit" : "Binance"}{x.label ? ` · ${x.label}` : ""}{x.canTrade ? "" : " (somente leitura)"}</option>)}</select>
            : <span className="src">Nenhuma corretora conectada. <a className="lnk" href="/corretora">Conectar</a></span>}</label>
        <span className="bd v">Conta real</span>
      </div>
      <dl className="tt-g">
        <div><dt>Ativo e direção</dt><dd><b>{op.display}</b> <span className={`dirb ${op.side}`}>{op.side === "long" ? "Long" : "Short"}</span></dd></div>
        <div><dt>Mercado</dt><dd>{op.market === "futures" ? "Futuros perpétuos USDT" : "Spot"}</dd></div>
        <div><dt>Tipo de ordem</dt><dd><div className="seg sm" role="group" aria-label="Tipo de ordem">{(["mercado", "limite"] as const).map((t) => <button key={t} type="button" className={type === t ? "on" : ""} aria-pressed={type === t} onClick={() => setType(t)}>{t === "mercado" ? "Mercado" : "Limitada"}</button>)}</div></dd></div>
        <div><dt>{type === "limite" ? "Preço limite" : "Preço de referência"}</dt><dd className="num">{p(type === "limite" ? op.entry : op.price ?? op.entry)}</dd></div>
        <div><dt>Quantidade</dt><dd className="num">{qty.toLocaleString("pt-BR", { maximumFractionDigits: 8 })}</dd></div>
        <div><dt>Stop-loss</dt><dd className="num dn">{p(op.stop)}</dd></div>
        <div><dt>Take-profit</dt><dd><select value={tp} onChange={(e) => setTp(+e.target.value)} aria-label="Alvo">{op.targets.map((t, i) => <option key={t} value={i}>Alvo {i + 1}: {p(t)}</option>)}</select></dd></div>
        {op.market === "futures" && <div><dt>Alavancagem</dt><dd className="num">{lev}x</dd></div>}
        <div><dt>{op.market === "futures" ? "Margem estimada" : "Valor da compra"}</dt><dd className="num">{f(margin)} USDT</dd></div>
        <div><dt>Perda estimada no stop</dt><dd className={`num ${over ? "dn" : ""}`}><b>{f(loss)} USDT</b></dd></div>
        <div><dt>Taxas estimadas (entrada + saída)</dt><dd className="num">{f(notional * op.feeRate * 2)} USDT</dd></div>
        <div><dt>Slippage potencial</dt><dd className="num">{type === "mercado" ? `${f(notional * op.slipPct / 100)} USDT` : "— (limitada)"}</dd></div>
        <div><dt>Risco máximo</dt><dd><input type="number" min={0.5} step={0.5} value={risk} onChange={(e) => setRisk(Math.max(0.5, +e.target.value || 0))} aria-label="Risco máximo em USDT" style={{ width: 110 }} /> USDT</dd></div>
      </dl>
      {risk !== op.riskUsd && <p className="src">Com risco de {f(risk)} USDT a quantidade passa a {s.qty}{s.ok ? "" : ` — ${s.reason}`}.</p>}
      <ul className="tt-w">
        {over && <li className="dn">A perda estimada passa do risco configurado — revise antes de operar.</li>}
        {op.funding && <li>{op.funding.note}</li>}
        {op.market === "futures" && <li>Alavancagem {lev}x: liquidação aproximada a ~{f(op.sizing.liqDistancePct, 1)}% da entrada (o stop está a {f(Math.abs(op.entry - op.stop) / op.entry * 100, 2)}%).</li>}
        {!op.rulesVerified && <li>Regras de quantidade/preço da corretora não verificadas — a corretora pode ajustar ou recusar.</li>}
        <li>Configure o stop-loss e o take-profit na própria corretora junto com a ordem. Este setup é análise técnica, não garantia.</li>
      </ul>
      <label className="tt-ok"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Revisei os valores e entendo os riscos desta operação.</label>
      <div className="tt-note" role="note"><b>Envio direto ainda não ativo.</b> Nesta versão a TRADEON não envia ordens para a corretora — nada foi enviado. Copie a ordem ou abra a corretora para executar você mesmo.</div>
      <div className="row" style={{ gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <button type="button" className="btn s" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn s" disabled={!ok} onClick={copy} data-testid="tt-copy">{copied ? "Copiado ✓" : "Copiar ordem"}</button>
        <a className={`btn${ok ? "" : " dis"}`} aria-disabled={!ok} href={ok ? TRADE_URL[c?.exchange ?? "bybit"](op.symbol, op.market === "spot") : undefined} target="_blank" rel="noopener noreferrer" onClick={(e) => !ok && e.preventDefault()} data-testid="tt-open">Abrir na {c?.exchange === "binance" ? "Binance" : "Bybit"} ↗</a>
      </div>
    </div>
  </div>);
}
