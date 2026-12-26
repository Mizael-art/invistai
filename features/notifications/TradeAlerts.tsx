"use client";
import { useCallback, useEffect, useState } from "react";

/** Alertas de preço (como nas corretoras) + ativar notificações no celular deste aparelho. */
interface Alert { id: string; symbol: string; op: "above" | "below"; price: number; note: string | null; repeat: boolean; active: boolean; created_at: string; triggered_at: string | null }
const b64ToBytes = (b: string) => { const p = "=".repeat((4 - (b.length % 4)) % 4); const r = atob((b + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
const f = (v: number) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 2 : 8 });

export function TradeAlerts({ vapidKey, initialSymbol = "BTCUSDT", compact = false }: { vapidKey: string | null; initialSymbol?: string; compact?: boolean }) {
  const [list, setList] = useState<Alert[] | null>(null);
  const [sym, setSym] = useState(initialSymbol); const [op, setOp] = useState<"above" | "below">("below"); const [price, setPrice] = useState(""); const [note, setNote] = useState(""); const [repeat, setRepeat] = useState(false);
  const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [push, setPush] = useState<"unsupported" | "off" | "on" | "denied" | "ios">("off");
  const load = useCallback(async () => { const r = await fetch("/api/alerts", { cache: "no-store" }); const j = r.ok ? await r.json() : { alerts: [] }; setList(j.alerts); }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; const ios = /iPhone|iPad/.test(navigator.userAgent) && !(window.matchMedia("(display-mode: standalone)").matches);
    if (!ok) { setPush(ios ? "ios" : "unsupported"); return; } if (Notification.permission === "denied") { setPush("denied"); return; }
    navigator.serviceWorker.getRegistration("/sw.js").then(async (r) => setPush((await r?.pushManager.getSubscription()) ? "on" : "off")).catch(() => setPush("off"));
  }, []);
  // preço atual do contrato para facilitar
  useEffect(() => { if (!/^[A-Z0-9]{2,20}USDT$/.test(sym)) return; const t = setTimeout(() => { void fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: { symbol: string; mark: number | null; last: number | null }[] }) => { const x = j.tickers?.find((y) => y.symbol === sym); const v = x?.last ?? x?.mark; if (v && !price) setPrice(String(+v.toFixed(v >= 1000 ? 2 : v >= 1 ? 4 : 8))); }).catch(() => null); }, 300); return () => clearTimeout(t); }, [sym]); // eslint-disable-line react-hooks/exhaustive-deps
  async function enablePush() {
    if (!vapidKey) { setMsg("Notificações no celular ainda não configuradas no servidor."); return; }
    setBusy(true); setMsg(null);
    try {
      const perm = await Notification.requestPermission(); if (perm !== "granted") { setPush("denied"); setBusy(false); setMsg("Permissão negada no navegador. Libere nas configurações do site."); return; }
      const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapidKey) }));
      const r = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!r.ok) throw new Error(); setPush("on"); setMsg("Pronto: este aparelho vai receber ordens executadas, alvo, stop, robôs e alertas de preço.");
    } catch { setMsg("Não foi possível ativar neste aparelho."); }
    setBusy(false);
  }
  async function create() {
    const p = Number(price.replace(",", ".")); if (!(p > 0) || !/^[A-Z0-9]{2,20}USDT$/.test(sym)) { setMsg("Informe contrato e preço."); return; }
    setBusy(true); setMsg(null);
    const r = await fetch("/api/alerts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ symbol: sym, op, price: p, note: note || undefined, repeat }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (r.ok) { setMsg(`Alerta criado: ${sym.replace("USDT", "")} ${op === "above" ? "acima de" : "abaixo de"} ${f(p)}.`); setNote(""); void load(); } else setMsg(j.message ?? "Não foi possível criar.");
  }
  async function del(id: string) { await fetch(`/api/alerts?id=${id}`, { method: "DELETE" }); void load(); }
  return (<section className="card ta" aria-label="Alertas de preço" data-testid="trade-alerts">
    <div className="row sp"><h2 className="cv-h" style={{ margin: 0 }}>Alertas e avisos</h2>
      {push === "on" ? <span className="bd" data-testid="push-on">Celular: ativado</span>
        : push === "ios" ? <span className="src">No iPhone: adicione o TRADEON à Tela de Início para receber avisos.</span>
        : push === "unsupported" ? <span className="src">Este navegador não recebe push.</span>
        : <button className="btn s" disabled={busy} onClick={enablePush} data-testid="push-enable">{push === "denied" ? "Permissão bloqueada" : "Ativar avisos no celular"}</button>}</div>
    {!compact && <p className="mt" style={{ margin: "6px 0 10px", fontSize: 13 }}>Você é avisado aqui, no sino e no celular quando: uma ordem é executada, a posição bate alvo ou stop, um robô para, ou o preço cruza um alerta seu.</p>}
    <div className="ta-form">
      <input aria-label="Contrato" value={sym} onChange={(e) => { setSym(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")); setPrice(""); }} />
      <select aria-label="Condição" value={op} onChange={(e) => setOp(e.target.value as "above" | "below")}><option value="below">abaixo de</option><option value="above">acima de</option></select>
      <input aria-label="Preço do alerta" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
      <input aria-label="Nota" placeholder="Nota (opcional)" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} />
      <label className="ta-rep"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Repetir</label>
      <button className="btn" disabled={busy} onClick={create} data-testid="alert-create">Criar alerta</button>
    </div>
    {msg && <p className="src" role="status" data-testid="alert-msg">{msg}</p>}
    {list && list.length > 0 && <ul className="ta-list" data-testid="alert-list">{list.map((a) => (<li key={a.id} className={a.active ? "" : "off"}>
      <span><b>{a.symbol.replace("USDT", "")}</b> {a.op === "above" ? "acima de" : "abaixo de"} <b className="mono">{f(a.price)}</b>{a.repeat ? " · repete" : ""}{a.note ? <span className="mt"> · {a.note}</span> : null}</span>
      <span className="mt">{a.active ? "ativo" : a.triggered_at ? `disparou ${new Date(a.triggered_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "inativo"}</span>
      <button className="ic" aria-label={`Apagar alerta ${a.symbol}`} onClick={() => del(a.id)}>×</button></li>))}</ul>}
  </section>);
}
