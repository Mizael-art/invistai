"use client";
import { useSyncExternalStore } from "react";
/** Tarefas em segundo plano que a barra de estado mostra: nome, andamento e cancelar. */
export interface Task { id: number; name: string; done: number; all: number; cancel: () => void }
let l: Task[] = [], n = 0; const subs = new Set<() => void>(), none: Task[] = [], tell = () => subs.forEach((f) => f());
export function addTask(name: string, cancel: () => void) { const id = ++n; l = [...l, { id, name, done: 0, all: 0, cancel }]; tell(); return { step: (done: number, all: number) => { l = l.map((t) => (t.id === id ? { ...t, done, all } : t)); tell(); }, end: () => { l = l.filter((t) => t.id !== id); tell(); } }; }
export const useTasks = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => l, () => none);
