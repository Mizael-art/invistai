import type { Candle } from "@/lib/engine/types";
export function fromPath(path: number[], t0: number, tfMs: number, wick?: number): Candle[];
export function zz(n: number, start: number, up: number, dn: number, step: number): number[];
export function longScenario(opts?: { trigger?: boolean; deep?: boolean; ob?: boolean; now?: number }): { c4: Candle[]; c1: Candle[]; c15: Candle[]; now: number };
export function sweepScenario(opts?: { choch?: boolean; now?: number }): { c4: Candle[]; c1: Candle[]; c15: Candle[]; now: number; ref: number };
export function mirror(cs: Candle[]): Candle[];
export function rangeScenario(opts?: { fail?: boolean; now?: number }): { c4: Candle[]; c1: Candle[]; c15: Candle[]; now: number; top: number };
