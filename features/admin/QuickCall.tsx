"use client";
import { secureFetch } from "@/features/security/secureFetch";
import { METHODS } from "@/lib/tradeBox";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Coin } from "@/components/ui/Coin";
import { Chart, type Handle, type Level } from "@/features/terminal/Chart";
import { MarketPicker } from "@/features/terminal/MarketPicker";
import { useStream } from "@/features/terminal/useStream";
import { CallInput } from "@/lib/calls";
import { decimals, fmtCompact, type Instrument, type IntervalKey, type Ticker } from "@/lib/futures/market";
import { quickCall, RISK_AT_STOP, toTick, tpAtRR } from "@/lib/quickCall";

const LAST = "iv:call-symbol", AN = "iv:call-analyst"; const MAX_TP = 4;
const ls = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
const ERR: Record<string, string> = { source_closed: "Esse trade já foi encerrado pelo método. Atualize a página dele.", source_side: "O método está do outro lado (compra ou venda). Confira o stop.", source_used: "Já existe uma call ativa deste mesmo trade.", admin_required: "Sua conta não é administradora.", invalid_levels: "O preço mudou e os níveis deixaram de valer. Confira o stop e os alvos.", invalid_call: "Confira o stop e os alvos.", unavailable: "Banco indisponível. Tente novamente." };
type Slot = "stop" | "entry" | `tp${number}`;
const num = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && Number.isFinite(n) && n > 0 ? n : null; };

/** Nova call pelo gráfico: escolhe a moeda, o app traz preço e velas da Bybit, e o admin marca stop e alvos (toque ou arraste).
 *  Direção, entrada (preço atual) e alavancagem são automáticas e podem ser ajustadas antes de publicar. */
export function QuickCall({ initial, from }: { initial: string; /** níveis de um trade que já existe */ from?: { stop: number | null; tp: number | null; lev: number | null; source?: { m: "claude" | "bot" | "ia24"; ref: string } | null } }) {
  const [symbol, setSymbol] = useState(initial); const [interval, setIntervalKey] = useState<IntervalKey>("60"); const [picker, setPicker] = useState(false);
  const [inst, setInst] = useState<Instrument[]>([]); const [tks, setTks] = useState<Map<string, Ticker>>(new Map());
  const [txt, setTxt] = useState<Record<string, string>>({}); const [nTp, setNTp] = useState(1); const [slot, setSlot] = useState<Slot>("stop"); const [limit, setLimit] = useState(false);
  const [lev, setLev] = useState(""), [marg, setMarg] = useState(3); const [notes, setNotes] = useState(""); const [analyst, setAnalyst] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const stream = useStream(symbol, interval); const info = inst.find((i) => i.symbol === symbol); const tick = info?.tickSize ?? 0.01; const dp = decimals(tick); const tk = stream.ticker ?? tks.get(symbol) ?? null;
  const live = tk?.last ?? null; const entry = limit ? num(txt.entry ?? "") : live; const base = info?.base ?? symbol.replace(/USDT$/, "");
  useEffect(() => {
    const s = ls.get(LAST); if (!new URLSearchParams(location.search).get("s") && s && /^[A-Z0-9]{2,30}USDT$/.test(s)) setSymbol(s); setAnalyst(ls.get(AN) ?? "");
    fetch("/api/futures/instruments").then((r) => r.json()).then((j: { instruments?: Instrument[] }) => setInst((j.instruments ?? []).filter((i) => i.quote === "USDT" && i.contractType === "LinearPerpetual"))).catch(() => null);
    const lt = () => fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: Ticker[] }) => j.tickers && setTks(new Map(j.tickers.map((t) => [t.symbol, t])))).catch(() => null);
    void lt(); const i = setInterval(() => document.visibilityState === "visible" && lt(), 15000); return () => clearInterval(i);
  }, []);
  const str = (v: number) => toTick(v, tick).toFixed(dp); const f = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: dp, maximumFractionDigits: dp }));
  const put = (k: Slot, v: number) => { setErr(null); setTxt((p) => ({ ...p, [k]: str(v) })); };
  // veio de um trade: preenche quando o passo de preço do contrato chega, para os níveis saírem redondos
  const filled = useRef(false); useEffect(() => { if (!info || filled.current || symbol !== initial) return; filled.current = true; if (from?.stop) { put("stop", from.stop); if (!from.source) setSlot("tp1"); } if (from?.tp) put("tp1", from.tp); if (from?.lev) setLev(String(Math.min(from.lev, info.maxLeverage))); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [info]);
  const pickSymbol = (s: string) => { setSymbol(s); ls.set(LAST, s); setPicker(false); setTxt({}); setNTp(1); setSlot("stop"); setLimit(false); setLev(""); setErr(null); };
  const tapped = (v: number) => { put(slot, v); if (slot === "stop" && !txt.tp1 && !src) setSlot("tp1"); };
  const [own, setOwn] = useState(false), src = !own && symbol === initial ? from?.source ?? null : null, who = src ? METHODS[src.m] : "";
  const stop = num(txt.stop ?? ""); const tps = Array.from({ length: nTp }, (_, i) => num(txt[`tp${i + 1}`] ?? ""));
  const q = quickCall({ entry, stop, tps, tick, maxLeverage: info?.maxLeverage ?? 20, leverage: num(lev), free: !!src });
  const levels = useMemo<Level[]>(() => [...(entry ? [{ price: entry, kind: "entry", label: "Entrada" } as Level] : []), ...(stop ? [{ price: stop, kind: "sl", label: "" } as Level] : []), ...tps.flatMap((t) => (t ? [{ price: t, kind: "tp", label: "" } as Level] : []))], [entry, stop, tps.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = (v: number | null) => (v && entry ? ((v - entry) / entry) * 100 : null); const sp = (n: number | null) => (n === null ? "" : `${n > 0 ? "+" : ""}${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`);
  const handles: Handle[] = [...(limit && entry ? [{ id: "entry", price: entry, label: "ENTRADA", tone: "entry" } as Handle] : []), ...(stop ? [{ id: "stop", price: stop, label: `STOP ${sp(pct(stop))}`, tone: "sl" } as Handle] : []), ...tps.flatMap((t, i) => (t ? [{ id: `tp${i + 1}`, price: t, label: `TP${nTp > 1 ? i + 1 : ""} ${sp(pct(t))}`, tone: "tp" } as Handle] : []))];
  const noFeed = !limit && (stream.feed === "down" || stream.feed === "stale"); const levBad = lev.trim() !== "" && (!num(lev) || num(lev)! < 1 || num(lev)! > Math.min(125, info?.maxLeverage ?? 125));
  const issue = noFeed ? "Sem preço ao vivo agora. Aguarde a conexão voltar." : q.issue ?? (levBad ? `Alavancagem entre 1x e ${Math.min(125, info?.maxLeverage ?? 125)}x.` : null);
  const slots: [Slot, string][] = [["stop", "Stop"], ...Array.from({ length: nTp }, (_, i): [Slot, string] => [`tp${i + 1}`, nTp > 1 ? `TP${i + 1}` : "TP"]), ...(limit ? [["entry", "Entrada"] as [Slot, string]] : [])];
  const dropTp = (i: number) => { setTxt((p) => { const n = { ...p }; for (let k = i; k < MAX_TP; k++) n[`tp${k}`] = p[`tp${k + 1}`] ?? ""; return n; }); setNTp((n) => n - 1); setSlot("stop"); };

  async function save(publish: boolean) {
    if (issue || !q.direction || !entry) { setErr(issue); return; }
    const call = { market: "crypto_futures", symbol: `${base}/USDT`, direction: q.direction, entry: toTick(entry, tick), stop, tp1: q.tps[0] ?? null, tp2: q.tps[1] ?? null, tp3: q.tps[2] ?? null, tp4: q.tps[3] ?? null, leverage: q.leverage, notes, analyst, ...(src ? { source: src.m, source_ref: src.ref } : { margin_pct: marg }) };
    if (!CallInput.safeParse(call).success) { setErr(base.length > 12 ? "O nome deste contrato é longo demais para uma call. Use o modo manual." : ERR.invalid_call); return; }
    setBusy(true); setErr(null); ls.set(AN, analyst.trim());
    try {
      const r = await secureFetch("/api/admin/calls", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ call, publish }) }); const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(ERR[j.error] ?? "Não foi possível salvar."); setBusy(false); return; }
      // navegação completa: push + refresh do Next às vezes não concluía e a tela ficava parada com a call já publicada
      window.location.assign(`/admin/calls/${j.id}?ok=${publish ? "published" : "draft"}`);
    } catch { setErr("Sem conexão. Tente novamente."); setBusy(false); }
  }
  const ch = tk?.change24hPct ?? null;
  return (<div className="qc" data-testid="quick-call">
    <section className="card qc-top">
      <button type="button" className="qc-sym" onClick={() => setPicker(true)} aria-haspopup="dialog" data-testid="qc-symbol"><Coin symbol={symbol} size={38} /><span><b>{base}<small>/USDT</small></b><small>Trocar moeda ▾</small></span></button>
      <div className="qc-px"><b className={`mono ${ch !== null && ch < 0 ? "dn" : "up"}`} data-testid="qc-price">{f(live)}</b><span className={`mono ${ch !== null && ch < 0 ? "dn" : "up"}`}>{ch === null ? "—" : `${ch >= 0 ? "+" : ""}${ch.toFixed(2)}% 24h`}</span></div>
      <dl className="qc-inf"><div><dt>Máx. 24h</dt><dd className="mono">{f(tk?.high24h)}</dd></div><div><dt>Mín. 24h</dt><dd className="mono">{f(tk?.low24h)}</dd></div><div><dt>Volume 24h</dt><dd className="mono">{fmtCompact(tk?.turnover24h)}</dd></div><div><dt>Funding</dt><dd className="mono">{tk?.fundingRate == null ? "—" : `${(tk.fundingRate * 100).toFixed(4)}%`}</dd></div></dl>
    </section>

    <section className="card qc-chart">
      <div className="qc-slots" role="group" aria-label="O que marcar no gráfico">{slots.map(([k, l]) => <button key={k} type="button" className={`chip ${k === "stop" ? "sl" : k === "entry" ? "en" : "tp"}`} aria-pressed={slot === k} onClick={() => setSlot(k)} data-testid={`qc-slot-${k}`}>{l}{txt[k] ? " ✓" : ""}</button>)}
        {nTp < MAX_TP && <button type="button" className="chip" onClick={() => { setNTp(nTp + 1); setSlot(`tp${nTp + 1}`); }} data-testid="qc-add-tp">+ TP</button>}</div>
      <p className="qc-hint" role="status">Toque no gráfico para marcar <b>{slots.find(([k]) => k === slot)?.[1]}</b>. Depois arraste a etiqueta para ajustar.</p>
      <Chart key={symbol} symbol={symbol} interval={interval} onInterval={setIntervalKey} tick={tick} last={stream.last} levels={levels} onPickPrice={tapped} handles={handles} onHandle={(id, p) => put(id as Slot, p)} />
    </section>

    <section className="card qc-form">
      <div className="row sp"><b>{q.direction ? <span className={`qc-dir ${q.direction}`} data-testid="qc-dir">{q.direction.toUpperCase()}</span> : <span className="mt">Direção automática pelo stop</span>}</b>
        <div className="seg sm qc-ent" role="group" aria-label="Entrada"><button type="button" aria-pressed={!limit} className={limit ? "" : "on"} onClick={() => { setLimit(false); setSlot("stop"); }}>Preço atual</button><button type="button" aria-pressed={limit} className={limit ? "on" : ""} onClick={() => { if (live) put("entry", live); setLimit(true); setSlot("entry"); }} data-testid="qc-limit">Definir entrada</button></div></div>
      {src && <div className="qc-src" data-testid="qc-source"><p><b>{who} cuida da saída.</b> O stop da call anda junto com o dele, e a call fecha quando ele fechar. Não precisa de alvo.</p><button type="button" className="lnk" onClick={() => setOwn(true)}>Prefiro cuidar eu mesmo</button></div>}
      <div className="qc-rows">
        <label className="qc-row en"><span>Entrada</span>{limit ? <input inputMode="decimal" value={txt.entry ?? ""} onChange={(e) => setTxt({ ...txt, entry: e.target.value })} data-testid="qc-entry" /> : <b className="mono" data-testid="qc-entry-live">{f(entry)}</b>}<em className="mt">{limit ? "" : "ao vivo"}</em></label>
        <label className="qc-row sl"><span>Stop</span><input inputMode="decimal" placeholder="Marque no gráfico" value={txt.stop ?? ""} onFocus={() => setSlot("stop")} onChange={(e) => setTxt({ ...txt, stop: e.target.value })} data-testid="qc-stop" /><em className="dn mono">{sp(pct(stop))}</em></label>
        {tps.map((t, i) => { const k = `tp${i + 1}` as Slot; return (<div key={k} className="qc-row tp"><label htmlFor={`qc-${k}`}>{nTp > 1 ? `TP${i + 1}` : "TP"}</label><input id={`qc-${k}`} inputMode="decimal" placeholder={src ? "Opcional" : "Marque no gráfico"} value={txt[k] ?? ""} onFocus={() => setSlot(k)} onChange={(e) => setTxt({ ...txt, [k]: e.target.value })} data-testid={`qc-${k}`} />
          <em className="up mono">{sp(pct(t))}{nTp > 1 && <button type="button" aria-label={`Remover TP${i + 1}`} onClick={() => dropTp(i + 1)}>×</button>}</em></div>); })}
      </div>
      {entry && stop && stop !== entry && <div className="qc-rr"><span className="mt">{slot.startsWith("tp") ? slots.find(([k]) => k === slot)?.[1] : "TP"} em</span>{[1, 2, 3].map((r) => <button key={r} type="button" className="chip sm" onClick={() => put(slot.startsWith("tp") ? slot : "tp1", tpAtRR(entry, stop, r, tick))} data-testid={`qc-rr-${r}`}>1:{r}</button>)}</div>}
      <dl className="qc-sum"><div><dt>Risco/retorno</dt><dd className="mono" data-testid="qc-rr">{q.rr.length ? q.rr.map((r) => `1:${r.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}`).join(" · ") : "—"}</dd></div>
        <div><dt>Alavancagem</dt><dd className="mono" data-testid="qc-lev">{q.leverage ? `${q.leverage}x${lev.trim() ? "" : " automática"}` : "—"}</dd></div></dl>
      {src ? <p className="src">Margem: a mesma % que {who} usou no trade, de 1% a 5% da conta de cada cliente.</p> : <div className="qc-rr"><span className="mt">Margem por cliente</span>{[1, 3, 5].map((m) => <button key={m} type="button" className="chip sm" aria-pressed={marg === m} onClick={() => setMarg(m)} data-testid={`qc-marg-${m}`}>{m}%</button>)}</div>}
      <details className="qc-more"><summary>Ajustes (opcional)</summary>
        <label className="af"><span>Alavancagem</span><input inputMode="decimal" value={lev} placeholder={q.autoLeverage ? `Automática: ${q.autoLeverage}x` : "Automática"} onChange={(e) => setLev(e.target.value)} data-testid="qc-lev-in" /><small className="mt">Na automática, o stop custa no máximo cerca de {RISK_AT_STOP}% da margem, com teto de 20x.</small></label>
        <label className="af"><span>Observações</span><textarea rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="qc-notes" /></label>
        <label className="af"><span>Responsável técnico <small className="mt">(nome e registro, se houver)</small></span><input maxLength={120} value={analyst} onChange={(e) => setAnalyst(e.target.value)} data-testid="qc-analyst" /></label>
      </details>
      <p className={err ? "note" : "src"} role={err ? "alert" : "status"} data-testid="qc-issue">{err ?? issue ?? (src && !q.tps.length ? `Pronta para publicar. ${who} vai fechar esta call.` : "Pronta para publicar. Os assinantes são avisados na hora.")}</p>
      <div className="qc-go"><button type="button" className="btn" disabled={busy || !!issue} onClick={() => save(true)} data-testid="qc-publish">{busy ? "Publicando…" : q.direction && !issue ? `Publicar ${q.direction.toUpperCase()} ${base}` : "Publicar call"}</button><button type="button" className="btn s" disabled={busy || !!issue} onClick={() => save(false)} data-testid="qc-draft">Rascunho</button></div>
      <Link href="/admin/calls/nova?modo=manual" className="lnk" data-testid="qc-manual">Forex, ações ou outro mercado: preencher à mão</Link>
    </section>
    {picker && <><div className="tt-scrim" onClick={() => setPicker(false)} /><MarketPicker instruments={inst} tickers={tks} current={symbol} onPick={pickSymbol} onClose={() => setPicker(false)} /></>}
  </div>);
}
