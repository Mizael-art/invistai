"use client";
import { secureFetch } from "@/features/security/secureFetch";
import { useEffect, useMemo, useRef, useState } from "react";
import { sizePosition } from "@/lib/trading/risk";
import type { ConnLite, Opportunity } from "./types";

const f = (n: number | null | undefined, d = 2) => (n === null || n === undefined || !Number.isFinite(n) ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
const p = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 });
const TRADE_URL = { bybit: (s: string, spot: boolean) => (spot ? `https://www.bybit.com/trade/spot/${s.replace(/USDT$/, "")}/USDT` : `https://www.bybit.com/trade/usdt/${s}`),
  binance: (s: string, spot: boolean) => (spot ? `https://www.binance.com/pt-BR/trade/${s.replace(/USDT$/, "")}_USDT` : `https://www.binance.com/pt-BR/futures/${s}`) } as const;

/** Tela de confirmação do trade: corretora/conta, ordem, tamanho, margem, perda no stop, custos e avisos.
 *  Envio direto (futuros) só com a conexão com envio ligado, a caixa de confirmação marcada e o clique em "Enviar ordem".
 *  O resultado mostrado é o que a CORRETORA respondeu: "executada" só quando ela confirma a execução. */
const ERRMSG: Record<string, string> = { trading_disabled: "Envio desligado nesta conexão.", trade_permission_required: "A chave não tem permissão de negociar futuros.", risk_limit: "A perda estimada passa do seu limite por ordem.",
  isolated_blocked: "O TRADEON só opera em margem isolada, e sua conta está em cruzada com posição ou ordem aberta. Feche ou mude para isolada na corretora.",
  leverage_limit: "Alavancagem acima do seu limite.", daily_limit: "Limite de ordens do dia atingido.", stop_crossed: "O preço já passou do stop — setup inválido agora.", stop_wrong_side: "Stop do lado errado.",
  below_min_qty: "Quantidade abaixo do mínimo do contrato.", below_min_notional: "Valor abaixo do mínimo da corretora.", symbol_unavailable: "Contrato indisponível nesta corretora.", price_far: "Preço limite muito longe do atual.",
  plan_required: "Envio de ordens na conta real é dos planos Pro e Max.", rate_limited: "Muitas ordens seguidas. Aguarde.", invalid_key: "A corretora recusou a chave.", withdraw_enabled: "A chave tem saque habilitado — bloqueado.", ip_not_allowed: "A corretora bloqueou o IP.",
  unavailable: "A corretora não respondeu. Nada foi confirmado — confira em Minha corretora antes de tentar de novo." };
type Sent = { status: string; error: string | null; exchangeOrderId: string | null; id: string; avgPrice?: number | null; filledQty?: number | null; protection?: string | null } | { fail: string };
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
export function TradeTicket({ op, conns, onClose }: { op: Opportunity; conns: ConnLite[]; onClose: () => void }) {
  const [conn, setConn] = useState(conns[0]?.id ?? ""); const [type, setType] = useState<"mercado" | "limite">(op.entryType);
  const [tp, setTp] = useState(op.targets.length - 1); const risk = op.riskUsd; const [ok, setOk] = useState(false); const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null); const clientId = useRef(newId()); const [busy, setBusy] = useState(false); const [sent, setSent] = useState<Sent | null>(null);
  useEffect(() => { box.current?.focus(); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const s = useMemo(() => sizePosition({ side: op.side, entry: op.entry, stop: op.stop, riskUsd: risk, capitalUsd: null, maxLeverage: op.sizing.leverage, feeRate: op.feeRate, slipPct: type === "mercado" ? op.slipPct : 0, rules: op.rulesVerified ? { qtyStep: 0, minQty: 0, minNotional: 0, tickSize: 0, maxLeverage: null, verified: true } : null, market: op.market }), [op, risk, type]);
  const c0 = conns.find((x) => x.id === conn) ?? null, velho = Math.floor((Date.now() - Date.parse(op.analyzedAt)) / 60_000);
  const qty = risk === op.riskUsd ? op.sizing.qty : s.qty; const lev = Math.max(1, c0?.tradingEnabled ? Math.min(op.sizing.leverage, c0.maxLeverage) : op.sizing.leverage); const notional = qty * op.entry; const margin = op.market === "futures" ? notional / lev : notional;
  const loss = qty * Math.abs(op.entry - op.stop) + notional * op.feeRate * 2 + (type === "mercado" ? notional * op.slipPct / 100 : 0);
  const over = loss > op.riskUsd * 1.02;
  const c = c0;
  const canSend = !!c && c.tradingEnabled && op.market === "futures";
  const overCap = !!c && c.tradingEnabled && loss > c.maxRiskUsd * 1.02;
  const sendOrder = async () => {
    if (!c || busy || sent) return; setBusy(true);
    try {
      const r = await secureFetch(`/api/broker/${c.id}/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId: clientId.current, symbol: op.symbol, side: op.side, type: type === "mercado" ? "market" : "limit",
        qty, price: type === "limite" ? op.entry : null, stopLoss: op.stop, takeProfit: op.targets[tp] ?? null, leverage: lev, confirmed: true }) });
      const j = await r.json().catch(() => ({})); setSent(r.ok ? j : { fail: j.error ?? "unavailable" });
    } catch { setSent({ fail: "unavailable" }); } finally { setBusy(false); }
  };
  const verify = async () => { if (!sent || "fail" in sent) return; setBusy(true); const r = await fetch(`/api/broker/orders/${sent.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: '{"action":"sync"}' }).catch(() => null); const j = r ? await r.json().catch(() => null) : null; if (r?.ok && j) setSent({ ...sent, ...j }); setBusy(false); };
  const text = [`${op.display} ${op.side === "long" ? "LONG (compra)" : "SHORT (venda)"} — ${op.market === "futures" ? `futuros perpétuos, ${lev}x` : "spot"}`,
    `Ordem: ${type === "mercado" ? "a mercado" : `limitada em ${p(op.entry)}`}`, `Quantidade: ${qty}`, `Stop-loss: ${p(op.stop)}`, `Take-profit: ${p(op.targets[tp])}`,
    `Risco no stop (estimado, com custos): ${f(loss)} USDT`].join("\n");
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); } };
  return (<div className="tt-ov" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()}>
    <div className="tt" role="dialog" aria-modal="true" aria-labelledby="tt-h" tabIndex={-1} ref={box} data-testid="trade-ticket">
      <div className="row sp"><h2 id="tt-h">Confirmar trade</h2><button type="button" className="ic" aria-label="Fechar" onClick={onClose}>✕</button></div>
      {velho > 10 && <p className="note warn" role="status" data-testid="tt-old">Este trade foi montado há {velho < 60 ? `${velho} min` : `${Math.floor(velho / 60)} h`}. Confira o preço de agora antes de enviar.</p>}
      <div className="tt-acc">
        <label className="field"><span>Corretora e conta de destino</span>
          {conns.length ? <select value={conn} onChange={(e) => setConn(e.target.value)}>{conns.map((x) => <option key={x.id} value={x.id}>{x.exchange === "demo" ? x.label || "Conta demo" : `${x.exchange === "bybit" ? "Bybit" : "Binance"}${x.label ? ` · ${x.label}` : ""}`}{x.env === "testnet" ? " (testnet)" : ""}{x.tradingEnabled ? " — envio ligado" : x.canTrade ? "" : " (somente leitura)"}</option>)}</select>
            : <span className="src">Nenhuma corretora conectada. <a className="lnk" href="/corretora">Conectar</a></span>}</label>
        {c?.exchange === "demo" ? <span className="bd" data-testid="tt-env">Dinheiro fictício</span> : c?.env === "testnet" ? <span className="bd" data-testid="tt-env">Testnet</span> : <span className="bd r" data-testid="tt-env">Conta real</span>}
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
        <div><dt>Risco definido pela IA</dt><dd className="num">{f(op.riskUsd)} USDT</dd></div>
      </dl>
      <ul className="tt-w">
        {over && <li className="dn">A perda estimada passa do risco configurado — revise antes de operar.</li>}
        {overCap && <li className="dn">A perda estimada ({f(loss)} USDT) passa do seu limite por ordem nesta conexão ({f(c!.maxRiskUsd)} USDT). Reduza o risco.</li>}
        {c?.tradingEnabled && op.sizing.leverage > c.maxLeverage && <li>Alavancagem ajustada para {lev}x (seu limite nesta conexão). O risco no stop não muda.</li>}
        {op.funding && <li>{op.funding.note}</li>}
        {op.market === "futures" && <li>Alavancagem {lev}x: liquidação aproximada a ~{f(op.sizing.liqDistancePct, 1)}% da entrada (o stop está a {f(Math.abs(op.entry - op.stop) / op.entry * 100, 2)}%).</li>}
        {!op.rulesVerified && <li>Regras de quantidade/preço da corretora não verificadas — a corretora pode ajustar ou recusar.</li>}
        <li>Configure o stop-loss e o take-profit na própria corretora junto com a ordem. Este setup é análise técnica, não garantia.</li>
      </ul>
      <label className="tt-ok"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Revisei os valores e entendo os riscos desta operação.</label>
      {canSend ? (<div className={`tt-note${c!.env === "live" ? " live" : ""}`} role="note">{c!.env === "live" ? <><b>Conta real.</b> Ao clicar em Enviar ordem, a TRADEON envia esta ordem à {c!.exchange === "binance" ? "Binance" : "Bybit"} com stop-loss{op.targets[tp] ? " e take-profit" : ""}. Dinheiro real em risco.</> : <><b>Testnet.</b> Ordem de teste, sem dinheiro real.</>}</div>)
        : <div className="tt-note" role="note"><b>Envio direto desligado.</b> {op.market === "spot" ? "Envio automático é só para futuros; no spot, " : c?.canTrade ? "Ligue o envio em Minha corretora → Envio de ordens, ou " : "Conecte uma chave com permissão de negociar (sem saque) e ligue o envio, ou "}copie a ordem / abra a corretora. Nada foi enviado.</div>}
      {sent && ("fail" in sent ? <p className="note" role="alert" data-testid="tt-result" data-status="error">{ERRMSG[sent.fail] ?? ERRMSG.unavailable}</p>
        : <div className={`tt-res ${sent.status}`} role="status" data-testid="tt-result" data-status={sent.status}>
          <b>{sent.status === "filled" ? "Ordem executada pela corretora." : sent.status === "partially_filled" ? "Ordem executada parcialmente." : sent.status === "accepted" ? "Ordem aceita pela corretora — aberta, aguardando execução." : sent.status === "rejected" ? "A corretora recusou a ordem." : sent.status === "cancelled" ? "Ordem cancelada." : "Sem confirmação da corretora."}</b>
          {sent.exchangeOrderId && <span className="src"> ID na corretora: {sent.exchangeOrderId}</span>}
          {sent.avgPrice ? <span className="src"> · preço médio {p(sent.avgPrice)}</span> : null}
          {sent.protection === "failed" && <div className="dn">O stop não foi aceito, então a entrada foi desfeita.</div>}
          {sent.error && sent.status !== "filled" && <div className="src">{sent.error}</div>}
          {sent.status === "unknown" && <div className="src">Não reenvie: confira o estado primeiro.</div>}
          <div className="row" style={{ gap: 8, marginTop: 8 }}>{(sent.status === "unknown" || sent.status === "accepted" || sent.status === "partially_filled") && <button type="button" className="btn s sm" disabled={busy} onClick={verify} data-testid="tt-verify">Verificar na corretora</button>}<a className="btn s sm" href="/corretora?o=1">Ver em Minha corretora</a></div>
        </div>)}
      <div className="row" style={{ gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <button type="button" className="btn s" onClick={onClose}>{sent && !("fail" in sent) ? "Fechar" : "Cancelar"}</button>
        <button type="button" className="btn s" disabled={!ok} onClick={copy} data-testid="tt-copy">{copied ? "Copiado ✓" : "Copiar ordem"}</button>
        {canSend ? <button type="button" className="btn" disabled={!ok || busy || overCap || !!(sent && !("fail" in sent))} onClick={sendOrder} data-testid="tt-send">{busy ? "Enviando…" : sent && !("fail" in sent) ? "Enviada" : c!.exchange === "demo" ? "Enviar ordem (demo)" : c!.env === "live" ? "Enviar ordem (conta real)" : "Enviar ordem (testnet)"}</button>
          : <a className={`btn${ok ? "" : " dis"}`} aria-disabled={!ok} href={ok ? TRADE_URL[c?.exchange === "binance" ? "binance" : "bybit"](op.symbol, op.market === "spot") : undefined} target="_blank" rel="noopener noreferrer" onClick={(e) => !ok && e.preventDefault()} data-testid="tt-open">Abrir na {c?.exchange === "binance" ? "Binance" : "Bybit"} ↗</a>}
      </div>
    </div>
  </div>);
}
