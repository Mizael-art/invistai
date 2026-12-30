"use client";
import type { Mark } from "@/lib/chart/draw";
import type { Iv } from "@/lib/chart/intervals";
import type { Strategy } from "@/lib/chart/strategy";
import type { ScriptRef } from "@/features/chart/ProChart";
import type { TradeMark } from "@/features/chart/register";
/** Passa algo de um módulo para outro: scanner → gráfico, gráfico → laboratório, descobridor → editor. */
export interface OpenChart { symbol?: string; iv?: Iv; strat?: Strategy | null; script?: ScriptRef | null; trades?: TradeMark[] | null; at?: number; marks?: Mark[] }
export interface OpenLab { tab: string; symbol?: string; iv?: Iv; strategy?: Strategy; script?: string; run?: boolean }
const K = { chart: "tdc:open", lab: "tdc:lab" };
export function send(where: "chart", x: OpenChart): string; export function send(where: "lab", x: OpenLab): string;
export function send(where: "chart" | "lab", x: OpenChart | OpenLab) { try { sessionStorage.setItem(K[where], JSON.stringify(x)); } catch { /* abre sem o pacote */ } window.dispatchEvent(new Event(`tdc:open-${where}`)); return where === "chart" ? "/grafico" : "/lab"; }
export function take<T extends OpenChart | OpenLab>(where: "chart" | "lab"): T | null { try { const v = sessionStorage.getItem(K[where]); if (!v) return null; sessionStorage.removeItem(K[where]); return JSON.parse(v) as T; } catch { return null; } }
