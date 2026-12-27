"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Block } from "@/lib/ai/tools";
import type { Lang } from "@/lib/format";
import { COST, creditsOut, type Credits } from "@/lib/plans";
import { Markdown } from "./Markdown";
import { Blocks } from "./Blocks";
import { UpgradeModal } from "./UpgradeModal";
import { Icon } from "@/components/ui/Icon";
import { ModelPicker, useAiModel } from "./ModelPicker";
import { tellCredits } from "@/features/credits/CreditsPill";

type L = Record<string, string>;
export interface Msg { id: string; role: "user" | "assistant"; content: string; blocks: Block[]; saved: boolean; created_at: string; pending?: boolean; by?: string; switched?: boolean }
export interface Conv { id: string; title: string; updated_at: string }
const SUGGEST = ["ai.s1", "ai.s2", "ai.s3", "ai.s4"];
const SUGGEST_IC = ["M4 19h16M7 15.5v-4M12 15.5V6.5M17 15.5v-7", "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01"];

/** Chat da TRADEON AI. O servidor decide créditos, plano e dados; aqui só se envia a pergunta e se exibe a resposta em blocos. */
export function AiChat(p: { lang: Lang; l: L; configured: boolean; billingConfigured: boolean; credits: Credits | null; convs: Conv[]; conv: { id: string; messages: Msg[] } | null; ask?: string | null; name?: string | null }) {
  const { l, lang } = p;
  const [convs, setConvs] = useState(p.convs); const [convId, setConvId] = useState<string | null>(p.conv?.id ?? null);
  const [msgs, setMsgs] = useState<Msg[]>(p.conv?.messages ?? []); const [credits, setCredits] = useState(p.credits);
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [lock, setLock] = useState(false); const [menu, setMenu] = useState(false);
  const log = useRef<HTMLDivElement>(null); const ta = useRef<HTMLTextAreaElement>(null);
  const ai = useAiModel();
  const exhausted = !!credits && credits.left < COST.message;
  useEffect(() => { const e = log.current; if (e && msgs.length) e.scrollTo({ top: e.scrollHeight, behavior: "smooth" }); }, [msgs.length, busy]);
  // Teclado do celular aberto: a tela acompanha a parte visível (altura e deslocamento), e a caixa de texto fica logo acima dele.
  // No iPhone o Safari empurra a vista para cima ao focar o campo; sem acompanhar o deslocamento, a caixa sai da tela.
  useEffect(() => {
    const v = window.visualViewport, d = document.documentElement; if (!v) return;
    let raf = 0;
    const f = () => {
      const kb = window.innerHeight - v.height > 140 && v.scale < 1.05 && document.activeElement === ta.current;
      if (window.scrollY) window.scrollTo({ top: 0, behavior: "instant" });
      if (!kb) { delete d.dataset.kb; d.style.removeProperty("--vvh"); d.style.removeProperty("--vvt"); return; }
      const opened = !d.dataset.kb; d.dataset.kb = "1"; d.style.setProperty("--vvh", `${Math.round(v.height)}px`); d.style.setProperty("--vvt", `${Math.max(0, Math.round(v.offsetTop))}px`);
      const e = log.current; if (opened && e?.querySelector(".ai-msg")) e.scrollTop = e.scrollHeight;
    };
    const q = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(f); };
    f(); v.addEventListener("resize", q); v.addEventListener("scroll", q); window.addEventListener("scroll", q); document.addEventListener("focusin", q); document.addEventListener("focusout", q);
    return () => { cancelAnimationFrame(raf); v.removeEventListener("resize", q); v.removeEventListener("scroll", q); window.removeEventListener("scroll", q); document.removeEventListener("focusin", q); document.removeEventListener("focusout", q); delete d.dataset.kb; d.style.removeProperty("--vvh"); d.style.removeProperty("--vvt"); };
  }, []);
  // Vindo do botão "Analisar com TRADEON AI": envia a pergunta uma vez (ou só preenche, se a IA não estiver conectada).
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !p.ask || p.conv) return; asked.current = true;
    history.replaceState(null, "", "/ia");
    if (p.configured) send(p.ask); else { setText(p.ask); setErr(l["ai.notConfigured"]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Mantém a conversa atual no topo da lista (criada agora ou já existente) e na URL. */
  function track(id: string, firstMsg: string) {
    const now = new Date().toISOString();
    setConvs((c) => { const cur = c.find((x) => x.id === id); return [cur ? { ...cur, updated_at: now } : { id, title: firstMsg.slice(0, 60), updated_at: now }, ...c.filter((x) => x.id !== id)]; });
    if (id !== convId) { setConvId(id); history.replaceState(null, "", `/ia?c=${id}`); }
  }
  async function send(q: string) {
    const msg = q.trim(); if (!msg || busy) return;
    if (!p.configured) { setErr(l["ai.notConfigured"]); return; }
    if (exhausted) { setLock(true); return; }
    setErr(null); setBusy(true); setText(""); if (ta.current) ta.current.style.height = "";
    const tmp: Msg = { id: `tmp-${Date.now()}`, role: "user", content: msg, blocks: [], saved: false, created_at: new Date().toISOString(), pending: true };
    setMsgs((m) => [...m, tmp]);
    try {
      const r = await fetch("/api/ai/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: msg, ...(convId ? { conversationId: convId } : {}), ...(ai.pick ? { model: ai.pick } : {}) }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setMsgs((m) => [...m.map((x) => (x.id === tmp.id ? { ...x, id: j.userMessage.id, pending: false } : x)), j.message]);
        if (j.credits) { setCredits(j.credits); tellCredits(j.credits.left); }
        track(j.conversationId, msg);
      } else {
        setMsgs((m) => m.filter((x) => x.id !== tmp.id)); setText(msg);
        if (r.status === 402) { if (j.credits) { setCredits(j.credits); tellCredits(j.credits.left); } setLock(true); }
        else setErr(j.error === "rate_limited" ? l["ai.rate"] : j.error === "ai_not_configured" ? l["ai.notConfigured"] : r.status === 401 ? l["ai.session"] : l["ai.fail"]);
        if (j.conversationId) track(j.conversationId, msg);
      }
    } catch { setMsgs((m) => m.filter((x) => x.id !== tmp.id)); setText(msg); setErr(l["ai.fail"]); }
    setBusy(false); ta.current?.focus();
  }
  async function toggleSave(m: Msg) {
    const r = await fetch(`/api/ai/messages/${m.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ saved: !m.saved }) });
    if (r.ok) setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, saved: !m.saved } : x)));
  }
  async function remove(id: string) {
    const r = await fetch(`/api/ai/conversations/${id}`, { method: "DELETE" });
    if (r.ok) { setConvs((c) => c.filter((x) => x.id !== id)); if (id === convId) { setConvId(null); setMsgs([]); history.replaceState(null, "", "/ia"); } }
  }
  const newChat = () => { setConvId(null); setMsgs([]); setErr(null); setMenu(false); history.replaceState(null, "", "/ia"); ta.current?.focus(); };

  return (<div className={`ai-wrap${msgs.length ? "" : " fresh"}`}>
    <aside className={`ai-side card ${menu ? "open" : ""}`} aria-label={l["ai.history"]}>
      <button type="button" className="btn" style={{ width: "100%" }} onClick={newChat} data-testid="ai-new">+ {l["ai.new"]}</button>
      <Link href="/ia?view=saved" className="ai-saved-link">★ {l["ai.saved"]}</Link>
      <p className="ai-side-h">{l["ai.history"]}</p>
      {convs.length === 0 ? <p className="mt src">{l["ai.noConvs"]}</p> : <ul className="ai-convs">{convs.map((c) => <li key={c.id} className={c.id === convId ? "on" : ""}>
        <a href={`/ia?c=${c.id}`} title={c.title}>{c.title}</a>
        <button type="button" className="ic sm" aria-label={`${l["ai.delete"]}: ${c.title}`} onClick={() => remove(c.id)} data-testid="ai-del">×</button></li>)}</ul>}
    </aside>
    <section className="ai-main" aria-label="TRADEON AI">
      <div className="ai-head">
        <button type="button" className="ic ai-menu-btn" aria-expanded={menu} aria-label={l["ai.history"]} onClick={() => setMenu((v) => !v)}>☰</button>
        <h1>TRADEON <span>AI</span></h1>
        <button type="button" className="ic ai-plus" aria-label={l["ai.new"]} onClick={newChat}><Icon name="plus" size={19} /></button>
      </div>
      {!p.configured && <p className="note" role="status" data-testid="ai-off">{l["ai.notConfigured"]}</p>}
      <div className="ai-log" aria-live="polite" ref={log}>
        {msgs.length === 0 && <div className="ai-hi"><span className="ai-orb" aria-hidden="true" /><h2>{lang === "en" ? (p.name ? `Hi, ${p.name}.` : "Hi.") : p.name ? `Olá, ${p.name}.` : "Olá."}</h2><p>{lang === "en" ? "What do you want to know about the market?" : "O que você quer saber do mercado?"}</p></div>}
        {msgs.length === 0 && <div className="ai-sug" data-testid="ai-suggestions">{SUGGEST.map((k, i) => <button key={k} type="button" className="ai-sug-i" disabled={busy} onClick={() => send(l[k])}>
          <span className="ai-sug-ic" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={SUGGEST_IC[i]} /></svg></span>{l[k]}</button>)}
          <Link href="/robos?ia=1" className="ai-sug-i ai-sug-w" data-testid="ai-sug-bot"><span className="ai-sug-ic" aria-hidden="true"><Icon name="bot" size={16} /></span>{lang === "en" ? "Build a trading bot for me" : "Monte um robô de trade para mim"}</Link></div>}
        {msgs.map((m) => m.role === "user"
          ? <div key={m.id} className="ai-msg u" data-testid="ai-user"><p>{m.content}</p></div>
          : <article key={m.id} className="ai-msg a" data-testid="ai-answer">
              <div className="ai-av" aria-hidden="true"><Icon name="sparkle" size={17} /></div>
              <div className="ai-body"><Markdown text={m.content} /><Blocks blocks={m.blocks} l={l} lang={lang} />
                <div className="row ai-acts"><button type="button" className={`chip sm ${m.saved ? "on" : ""}`} aria-pressed={m.saved} onClick={() => toggleSave(m)} data-testid="ai-save">{m.saved ? `★ ${l["ai.savedOne"]}` : `☆ ${l["ai.save"]}`}</button>{m.by && <span className="src" data-testid="ai-by">{m.by}{m.switched ? (lang === "en" ? " · your pick was unavailable" : " · a escolhida estava sem limite") : ""}</span>}</div>
              </div></article>)}
        {busy && <div className="ai-msg a" data-testid="ai-busy"><div className="ai-av" aria-hidden="true"><Icon name="sparkle" size={17} /></div><div className="ai-body"><p className="mt ai-dots">{l["ai.thinking"]}</p></div></div>}
      </div>
      {err && <p className="note" role="alert" data-testid="ai-err">{err}</p>}
      <div className="ai-foot">
        <form className="ai-form" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <label htmlFor="ai-in" className="sr">{l["ai.placeholder"]}</label>
          <textarea id="ai-in" ref={ta} rows={1} maxLength={2000} value={text} placeholder={l["ai.placeholder"]}
            onChange={(e) => { setText(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`; }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }} data-testid="ai-input" />
          <div className="ai-row2"><ModelPicker m={ai} en={lang === "en"} />
          <button type="submit" className="btn ai-send" aria-label={l["ai.send"]} disabled={busy || !text.trim()} data-testid="ai-send">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z" /></svg></button></div>
        </form>
        {credits && <div className="ai-quota" data-testid="ai-quota"><div className="row sp"><span>{l["ai.freeQuota"].replace("{left}", credits.left.toLocaleString("pt-BR")).replace("{limit}", String(credits.dayMax))}{credits.weekMax !== null && <> · {l["ai.unlimited"].replace("{left}", credits.weekLeft!.toLocaleString("pt-BR")).replace("{limit}", credits.weekMax.toLocaleString("pt-BR"))}</>}</span>{exhausted && <button type="button" className="lnk" onClick={() => setLock(true)}>{l["pl.compare"]}</button>}</div>
              <div className="ai-bar"><i style={{ width: `${Math.min(100, (credits.left / credits.dayMax) * 100)}%` }} /></div></div>}
        <p className="src ai-disc">{l["ai.disclaimer"]}</p>
      </div>
    </section>
    {lock && <UpgradeModal l={l} why={credits ? creditsOut(credits, "message", lang === "en") : ""} plan={credits?.plan} billingConfigured={p.billingConfigured} onClose={() => setLock(false)} />}
  </div>);
}
