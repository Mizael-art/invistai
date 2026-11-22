"use client";
import { useEffect, useState } from "react";

type Prefs = { inapp: boolean; push: boolean; min_quality: number };
const b64ToBytes = (s: string) => { const p = (s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(p), (c) => c.charCodeAt(0)); };
const ab2b64u = (b: ArrayBuffer | null) => (b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "");

/** Preferências de aviso: no app (central de notificações) e no celular/navegador (Web Push). */
export function AlertsCard({ initial, vapidKey }: { initial: Prefs; vapidKey: string | null }) {
  const [p, setP] = useState<Prefs>(initial); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  const [env, setEnv] = useState<{ supported: boolean; ios: boolean; standalone: boolean; perm: NotificationPermission | "unsupported"; subscribed: boolean }>({ supported: false, ios: false, standalone: false, perm: "unsupported", subscribed: false });

  useEffect(() => {
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent); const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!supported) { setEnv({ supported, ios, standalone, perm: "unsupported", subscribed: false }); return; }
    navigator.serviceWorker.getRegistration("/sw.js").then(async (r) => {
      const sub = r ? await r.pushManager.getSubscription() : null;
      setEnv({ supported, ios, standalone, perm: Notification.permission, subscribed: !!sub });
    }).catch(() => setEnv({ supported, ios, standalone, perm: Notification.permission, subscribed: false }));
  }, []);

  async function save(next: Prefs) {
    const prev = p; setP(next); setBusy(true); setMsg(null);          // otimista: muda na hora e desfaz se o servidor recusar
    const r = await fetch("/api/finder/alerts", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(next) }).catch(() => null);
    setBusy(false); if (r?.ok) return true; setP(prev); setMsg("Não foi possível salvar agora."); return false;
  }
  async function enablePush() {
    if (!vapidKey) { setMsg("Notificações no celular ainda não configuradas no servidor."); return; }
    setBusy(true); setMsg(null);
    try {
      const perm = await Notification.requestPermission(); if (perm !== "granted") { setEnv((e) => ({ ...e, perm })); setMsg("Permissão negada. Libere as notificações da TRADEON nos ajustes do aparelho/navegador."); setBusy(false); return; }
      const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapidKey) }));
      const r = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: ab2b64u(sub.getKey("p256dh")), auth: ab2b64u(sub.getKey("auth")) } }) });
      if (!r.ok) throw new Error("save");
      setEnv((e) => ({ ...e, perm: "granted", subscribed: true })); setBusy(false); await save({ ...p, push: true }); setMsg("Pronto: este aparelho vai receber os alertas.");
    } catch { setBusy(false); setMsg("Não foi possível ativar neste aparelho."); }
  }
  async function disablePush() {
    setBusy(true);
    try { const reg = await navigator.serviceWorker.getRegistration("/sw.js"); const sub = await reg?.pushManager.getSubscription();
      if (sub) { await fetch("/api/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }); await sub.unsubscribe(); } } catch { /* segue */ }
    setEnv((e) => ({ ...e, subscribed: false })); setBusy(false); await save({ ...p, push: false });
  }
  const needInstall = env.ios && !env.standalone;
  return (<section className="card fd-alerts" data-testid="fd-alerts">
    <h2 className="cv-h">Avisos</h2>
    <label className="fd-sw"><input type="checkbox" checked={p.inapp} disabled={busy} onChange={(e) => save({ ...p, inapp: e.target.checked })} data-testid="fd-inapp" /> <span>Avisar na central de notificações do app</span></label>
    <div className="fd-row">
      <span>Notificação no celular</span>
      {p.push && env.subscribed ? <button type="button" className="btn s sm" disabled={busy} onClick={disablePush} data-testid="fd-push-off">Desativar neste aparelho</button>
        : <button type="button" className="btn sm" disabled={busy || !env.supported || needInstall} onClick={enablePush} data-testid="fd-push-on">Ativar neste aparelho</button>}
    </div>
    {needInstall && <p className="src" data-testid="fd-ios-hint">No iPhone: toque em Compartilhar → “Adicionar à Tela de Início”, abra a TRADEON pelo ícone e ative aqui.</p>}
    {!env.supported && !env.ios && <p className="src">Este navegador não suporta notificações.</p>}
    <label className="af fd-q"><span>Qualidade mínima para avisar</span>
      <select value={p.min_quality} disabled={busy} onChange={(e) => save({ ...p, min_quality: Number(e.target.value) })} data-testid="fd-minq">
        {[55, 60, 70, 80, 90].map((q) => <option key={q} value={q}>{q}{q === 60 ? " (padrão)" : ""}</option>)}</select></label>
    {msg && <p className="note" role="status" data-testid="fd-msg">{msg}</p>}
  </section>);
}
