"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

const KEY = "iv:ai-model";
interface M { id: string; label: string; by: string }
/** Ainda não ligadas: aparecem na lista como "Em breve" e não podem ser escolhidas. */
const SOON: M[] = [{ id: "soon:gpt", label: "ChatGPT · GPT-6.3 Astra", by: "OpenAI" }, { id: "soon:opus", label: "Claude Opus 5.6", by: "Anthropic" }, { id: "soon:gemini", label: "Gemini 4 Carbon", by: "Google" }, { id: "soon:fable", label: "Claude Fable 5.2", by: "Anthropic" }, { id: "soon:sonnet", label: "Claude Sonnet 5.6", by: "Anthropic" }];
/** IA escolhida pela pessoa (guardada no aparelho). Vazio = TRADEON: usa a melhor IA livre e troca sozinha quando uma acaba. */
export function useAiModel() {
  const [models, setModels] = useState<M[]>([]); const [pick, setPick] = useState("");
  useEffect(() => { try { setPick(localStorage.getItem(KEY) ?? ""); } catch { /* */ } fetch("/api/ai/models").then((r) => (r.ok ? r.json() : null)).then((j) => j?.models && setModels(j.models)).catch(() => {}); }, []);
  const choose = (v: string) => { setPick(v); try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* */ } };
  return { models, pick: models.some((m) => m.id === pick) ? pick : "", choose };
}
export function ModelPicker({ m, en = false }: { m: ReturnType<typeof useAiModel>; en?: boolean }) {
  const [open, setOpen] = useState(false); const [fit, setFit] = useState({ down: false, h: 430 }); const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!open) return; const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }, esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } }; document.addEventListener("pointerdown", out); document.addEventListener("keydown", esc); box.current?.querySelector<HTMLElement>("[aria-checked=true]")?.focus({ preventScroll: true }); return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); }; }, [open]);
  if (!m.models.length) return null;
  const main: M = { id: "", label: "TRADEON", by: en ? "Uses the best AI available and never stops" : "Usa a melhor IA disponível e nunca para" }, cur = m.models.find((x) => x.id === m.pick) ?? main;
  const move = (e: React.KeyboardEvent) => { if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return; e.preventDefault(); const l = [...(box.current?.querySelectorAll<HTMLElement>("[role=menuitemradio]:not(:disabled)") ?? [])], i = l.indexOf(document.activeElement as HTMLElement); l[(i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length]?.focus(); };
  const row = (x: M, soon = false) => <button key={x.id} type="button" role="menuitemradio" aria-checked={!soon && x.id === m.pick} disabled={soon} className={`aip-i${x.id === "" ? " top" : ""}`} onClick={() => { m.choose(x.id); setOpen(false); btn.current?.focus(); }} data-testid={x.id === "" ? "ai-opt-tradeon" : "ai-opt"}>
    <span className="aip-d" aria-hidden="true" /><span className="aip-n"><b>{x.label}</b><small>{x.by}</small></span>{x.id === "" ? <em>{en ? "Recommended" : "Recomendada"}</em> : soon ? <em className="soon">{en ? "Soon" : "Em breve"}</em> : null}</button>;
  return <div className="aip" ref={box} onKeyDown={move}>
    <button ref={btn} type="button" className="aip-b" aria-haspopup="menu" aria-expanded={open} onClick={() => { const b = btn.current!.getBoundingClientRect(), up = b.top - 84, dn = window.innerHeight - b.bottom - (window.innerWidth < 900 ? 96 : 16); const down = up < 330 && dn > up; setFit({ down, h: Math.max(200, Math.min(430, down ? dn : up)) }); setOpen((v) => !v); }} aria-label={`${en ? "AI" : "IA"}: ${cur.label}`} data-testid="ai-model"><Icon name="sparkle" size={14} /><b>{cur.label}</b><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg></button>
    {open && <div className={`aip-m${fit.down ? " down" : ""}`} style={{ maxHeight: fit.h }} role="menu" aria-label={en ? "Choose the AI" : "Escolher a IA"}>{row(main)}<p>{en ? "Coming to TRADEON" : "Chegando ao TRADEON"}</p>{SOON.map((x) => row(x, true))}<p>{en ? "Available now" : "Disponíveis agora"}</p>{m.models.map((x) => row(x))}</div>}
  </div>;
}
