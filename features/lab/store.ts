"use client";
import { useMemo, useSyncExternalStore } from "react";
import { cleanStrategy, type Strategy } from "@/lib/chart/strategy";
import { mergeDocs, type Doc, type DocKind } from "@/lib/lab/docs";
import { read, write } from "@/features/chart/market";
/** Guarda no aparelho na hora e na conta logo depois. Sem internet ou sem login, continua funcionando só no aparelho. */
const KEY = "tdc:docs", DIRTY = "tdc:dirty"; let docs: Doc[] | null = null, timer: ReturnType<typeof setTimeout> | null = null, state: "local" | "sync" | "saving" | "full" = "local"; const subs = new Set<() => void>(), empty: Doc[] = [];
const tell = () => subs.forEach((f) => f());
function boot(): Doc[] { if (docs) return docs; docs = read<Doc[]>(KEY, []); if (!Array.isArray(docs)) docs = []; if (!docs.some((d) => d.kind === "strategy")) { const old = read<unknown[]>("tdc:strats", []); if (Array.isArray(old)) for (const x of old) { const s = cleanStrategy(x); if (s) docs.push({ id: s.id, kind: "strategy", data: s, at: 1 }); } } void pull(); return docs; }
const keep = () => { if (!write(KEY, docs)) state = "full"; };
async function pull() { try { const r = await fetch("/api/pc/docs", { cache: "no-store" }); if (!r.ok) return; const j = (await r.json()) as { docs: Doc[] }, dirty = new Set(read<string[]>(DIRTY, [])), here = docs!, m = mergeDocs(here, j.docs); for (const d of here) { const s = j.docs.find((x) => x.id === d.id && x.kind === d.kind); if (!s || d.at > s.at) dirty.add(`${d.kind}:${d.id}`); } docs = m; write(DIRTY, [...dirty]); keep(); if (state !== "full") state = "sync"; tell(); if (dirty.size) later(); } catch { /* sem rede: segue no aparelho */ } }
const later = () => { if (timer) clearTimeout(timer); timer = setTimeout(push, 1200); };
async function push() { timer = null; const ids = read<string[]>(DIRTY, []), l = (docs ?? []).filter((d) => ids.includes(`${d.kind}:${d.id}`)).slice(0, 50); if (!l.length) return; state = "saving"; tell(); try { const r = await fetch("/api/pc/docs", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ docs: l }) }); if (r.ok) { const ok = new Set(l.map((d) => `${d.kind}:${d.id}`)), left = read<string[]>(DIRTY, []).filter((k) => !ok.has(k)); write(DIRTY, left); docs = docs!.filter((d) => !(d.del && ok.has(`${d.kind}:${d.id}`))); keep(); state = "sync"; if (left.length) later(); } else state = "local"; } catch { state = "local"; } tell(); }
export function putDoc(kind: DocKind, id: string, data: unknown, del = false) { const l = boot(), d: Doc = { id, kind, data: del ? null : data, at: Date.now(), ...(del ? { del: true } : {}) }; docs = [...l.filter((x) => !(x.id === id && x.kind === kind)), d]; write(DIRTY, [...new Set([...read<string[]>(DIRTY, []), `${kind}:${id}`])]); keep(); tell(); later(); }
export const dropDoc = (kind: DocKind, id: string) => putDoc(kind, id, null, true);
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function useDocs<T>(kind: DocKind): Doc<T>[] { const l = useSyncExternalStore(sub, boot, () => empty); return useMemo(() => l.filter((d) => d.kind === kind && !d.del).sort((a, b) => b.at - a.at) as Doc<T>[], [l, kind]); }
export const useStrategies = (): Strategy[] => { const l = useDocs<unknown>("strategy"); return useMemo(() => l.flatMap((d) => cleanStrategy(d.data) ?? []), [l]); };
export const useSaved = () => useSyncExternalStore(sub, () => state, () => "local" as const);
export const newId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
