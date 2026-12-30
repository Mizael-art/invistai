/** Formato dos desenhos do gráfico: o que dá para configurar em cada um. Sem dependência da biblioteca, para poder testar. */
import { isIv, type Iv } from "./intervals";
export interface Level { v: number; c: string; on: boolean }
export type Ext = "none" | "left" | "right" | "both";
export interface Opt { /** níveis (Fibonacci, Gann) */ lv?: Level[]; ext?: Ext; /** o que escrever em cada nível */ lab?: "both" | "price" | "level" | "none"; side?: "left" | "right"; rev?: boolean; /** linha que liga os pontos */ base?: boolean; /** força do fundo entre os níveis, 0 a 1 */ bg?: number; fill?: string; /** força do preenchimento, 0 a 1 */ fa?: number; ts?: number; tc?: string; tb?: boolean; /** só aparece nestes tempos; vazio = todos */ ivs?: Iv[] }
export interface Extra { text?: string; o?: Opt }
export interface Draw { id: string; name: string; points: { timestamp?: number; value?: number }[]; styles?: unknown; lock?: boolean; visible?: boolean; text?: string; o?: Opt }
/** Marca pronta para virar desenho editável (feita pela IA ou por uma conta). */
export interface Mark { name: string; points: { timestamp?: number; value: number }[]; color?: string; size?: number; dash?: "solid" | "dashed" | "dotted"; text?: string; o?: Opt }
const lv = (a: [number, string, boolean?][]): Level[] => a.map(([v, c, on = true]) => ({ v, c, on }));
const G = "#9CA3AF", R = "#FF6474", Y = "#F5A623", T = "#20C997", C = "#22D3EE", B = "#2962FF", P = "#C084FC", K = "#F472B6";
export const LEVELS: Record<string, Level[]> = {
  fibRet: lv([[0, G], [0.236, R], [0.382, Y], [0.5, T], [0.618, C], [0.705, K, false], [0.786, B], [0.886, P, false], [1, G], [1.272, P, false], [1.414, K, false], [1.618, B, false], [2, Y, false], [2.618, R, false], [3.618, P, false], [4.236, K, false], [-0.27, T, false], [-0.618, C, false]]),
  fibExt: lv([[0, G], [0.236, R, false], [0.382, Y, false], [0.5, T, false], [0.618, C], [0.786, B, false], [1, G], [1.272, P], [1.414, K, false], [1.618, B], [2, Y, false], [2.618, R], [3.618, P, false], [4.236, K, false]]),
  fibFan: lv([[0, G], [0.25, P, false], [0.382, Y], [0.5, T], [0.618, C], [0.75, B, false], [1, G]]),
  fibCh: lv([[0, G], [0.236, R, false], [0.382, Y], [0.5, T], [0.618, C], [0.786, B, false], [1, G], [1.618, B], [2.618, R, false]]),
  fibCirc: lv([[0.236, R], [0.382, Y], [0.5, T], [0.618, C], [0.786, B], [1, G], [1.618, B], [2.618, R, false]]),
  fibTime: lv([[0, G], [1, B], [2, B], [3, B], [5, B], [8, B], [13, B], [21, B], [34, B], [55, B], [89, B, false]]),
  gannBox: lv([[0, G], [0.25, Y], [0.382, T], [0.5, C], [0.618, B], [0.75, P], [1, G]]),
};
const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i, num = (x: unknown, a: number, b: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : undefined), hex = (x: unknown) => (typeof x === "string" && HEX.test(x) ? x : undefined);
/** Aceita só valores válidos: vem do que está guardado no aparelho. */
export function cleanOpt(x: unknown): Opt | undefined {
  if (!x || typeof x !== "object") return undefined; const q = x as Opt, o: Opt = {}, put = <K extends keyof Opt>(k: K, v: Opt[K] | undefined) => { if (v !== undefined) o[k] = v; };
  if (Array.isArray(q.lv)) o.lv = q.lv.slice(0, 40).flatMap((l) => { const v = num(l?.v, -50, 1000), c = hex(l?.c); return v !== undefined && c ? [{ v, c, on: !!l.on }] : []; });
  put("ext", (["none", "left", "right", "both"] as const).find((k) => k === q.ext)); put("lab", (["both", "price", "level", "none"] as const).find((k) => k === q.lab)); put("side", (["left", "right"] as const).find((k) => k === q.side));
  for (const k of ["rev", "base", "tb"] as const) if (typeof q[k] === "boolean") o[k] = q[k]; put("bg", num(q.bg, 0, 1)); put("fa", num(q.fa, 0, 1)); put("ts", num(q.ts, 8, 72)); put("fill", hex(q.fill)); put("tc", hex(q.tc));
  if (Array.isArray(q.ivs)) { const l = q.ivs.filter(isIv); if (l.length) o.ivs = l; } return Object.keys(o).length ? o : undefined;
}
export const levelsOf = (name: string, o?: Opt): Level[] => (o?.lv?.length ? o.lv : LEVELS[name] ?? []);
/** `#RRGGBB` com transparência. */
export const tint = (hexColor: string, a: number) => `${hexColor.slice(0, 7)}${Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, "0")}`;
export const alphaOf = (c: string) => (c.length === 9 ? parseInt(c.slice(7), 16) / 255 : 1);
/** Preço da reta de dois pontos em um instante (para alerta em linha inclinada). */
export function lineAt(a: { timestamp?: number; value?: number }, b: { timestamp?: number; value?: number } | undefined, t: number): number | null { if (a.value === undefined) return null; if (!b || b.value === undefined || a.timestamp === undefined || b.timestamp === undefined || a.timestamp === b.timestamp) return a.value; return a.value + ((b.value - a.value) / (b.timestamp - a.timestamp)) * (t - a.timestamp); }
