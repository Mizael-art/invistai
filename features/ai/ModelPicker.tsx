"use client";
import { useEffect, useState } from "react";

const KEY = "iv:ai-model";
/** IA escolhida pela pessoa (guardada no aparelho). Vazio = automático: usa a melhor disponível e troca sozinha quando uma acaba. */
export function useAiModel(local = false) {
  const [models, setModels] = useState<{ id: string; label: string }[]>([]); const [pick, setPick] = useState("");
  useEffect(() => { try { setPick(localStorage.getItem(KEY) ?? ""); } catch { /* */ } fetch("/api/ai/models").then((r) => (r.ok ? r.json() : null)).then((j) => j?.models && setModels(j.models)).catch(() => {}); }, []);
  const choose = (v: string) => { setPick(v); try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* */ } };
  const all = local ? [...models, { id: "local", label: "TRADEON (sem limite)" }] : models; const valid = all.some((m) => m.id === pick) ? pick : "";
  return { models: all, pick: valid, choose };
}
export function ModelPicker({ m, en = false }: { m: ReturnType<typeof useAiModel>; en?: boolean }) {
  if (m.models.length < 2) return null;
  return <label className="ai-pick"><span>{en ? "AI" : "IA"}</span><select value={m.pick} onChange={(e) => m.choose(e.target.value)} aria-label={en ? "Choose the AI" : "Escolher a IA"} data-testid="ai-model"><option value="">{en ? "Automatic" : "Automático"}</option>{m.models.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>;
}
