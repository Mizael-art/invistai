/** Aparência do gráfico: tudo o que a pessoa pode mudar, com valores seguros. */
export type Dash = "solid" | "dashed" | "dotted";
export interface ChartLook { up: string; dn: string; /** cores próprias de borda e pavio; vazio = igual ao corpo */ upB: string; dnB: string; upW: string; dnW: string; body: boolean; border: boolean; wick: boolean; /** a cor compara com a abertura ou com o fechamento anterior */ prev: boolean; line: string; lineW: number; area: string; base: number | null; volUp: string; volDn: string; volA: number;
  bg: "theme" | "solid" | "grad"; bg1: string; bg2: string; gridH: boolean; gridV: boolean; grid: string; gridS: Dash; text: string; size: number; axisLine: string; axis: "right" | "left"; dec: number | null; cross: string; crossS: Dash; crossW: number; last: boolean; lastC: string; hilo: boolean; ohlc: boolean; chg: boolean; count: boolean; mark: boolean; pos: number }
export const DEF_LOOK: ChartLook = { up: "#20C997", dn: "#FF6474", upB: "", dnB: "", upW: "", dnW: "", body: true, border: true, wick: true, prev: false, line: "#2962FF", lineW: 2, area: "#2962FF", base: null, volUp: "#20C997", volDn: "#FF6474", volA: 0.4, bg: "theme", bg1: "#0B0F0D", bg2: "#07261B", gridH: true, gridV: true, grid: "", gridS: "solid", text: "", size: 11, axisLine: "", axis: "right", dec: null, cross: "", crossS: "dashed", crossW: 1, last: true, lastC: "", hilo: true, ohlc: true, chg: true, count: true, mark: false, pos: 10 };
export interface Theme { id: string; n: string; look: Partial<ChartLook> }
export const THEMES: Theme[] = [
  { id: "tradeon", n: "TRADEON", look: {} },
  { id: "neon", n: "Neon", look: { up: "#00E68A", dn: "#FF4D67", bg: "grad", bg1: "#050807", bg2: "#07261B", grid: "#00E68A14", text: "#C9D6D0", volUp: "#00E68A", volDn: "#FF4D67", line: "#00E68A", area: "#00E68A" } },
  { id: "classico", n: "Clássico escuro", look: { up: "#089981", dn: "#F23645", bg: "solid", bg1: "#131722", grid: "#363A4580", text: "#B2B5BE", volUp: "#089981", volDn: "#F23645" } },
  { id: "claro", n: "Claro", look: { up: "#089981", dn: "#F23645", bg: "solid", bg1: "#FFFFFF", grid: "#E0E3EB", text: "#131722", axisLine: "#D1D4DC", cross: "#6A6D78", volUp: "#089981", volDn: "#F23645" } },
  { id: "prata", n: "Prata", look: { up: "#FFFFFF", dn: "#0B0B0D", upB: "#0B0B0D", dnB: "#0B0B0D", upW: "#0B0B0D", dnW: "#0B0B0D", bg: "solid", bg1: "#AAADB9", gridH: false, gridV: false, text: "#131722", axisLine: "#8F93A1", cross: "#4A4E5C", lastC: "#0B0B0D", volUp: "#6B7080", volDn: "#3A3D49", line: "#131722", area: "#131722", hilo: false, ohlc: false, chg: false } },
  { id: "papel", n: "Papel", look: { up: "#2F6F5E", dn: "#A8483B", bg: "solid", bg1: "#F6F1E6", grid: "#E3DAC6", text: "#4A4234", axisLine: "#D8CCB3", cross: "#7A6E58", volUp: "#2F6F5E", volDn: "#A8483B" } },
  { id: "pb", n: "Preto e branco", look: { up: "#FFFFFF", dn: "#6B7280", upB: "#FFFFFF", dnB: "#9CA3AF", bg: "solid", bg1: "#000000", grid: "#1F1F1F", text: "#D1D5DB", volUp: "#FFFFFF", volDn: "#6B7280", line: "#FFFFFF", area: "#FFFFFF" } },
  { id: "azul", n: "Azul e laranja", look: { up: "#3B82F6", dn: "#F59E0B", bg: "solid", bg1: "#0B1220", grid: "#1E293B", text: "#CBD5E1", volUp: "#3B82F6", volDn: "#F59E0B" } },
  { id: "roxo", n: "Noite", look: { up: "#A78BFA", dn: "#FB7185", bg: "grad", bg1: "#0D0A1A", bg2: "#1D1233", grid: "#A78BFA1A", text: "#D6CFF2", volUp: "#A78BFA", volDn: "#FB7185" } },
];
const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i, DASH = ["solid", "dashed", "dotted"];
/** Só aceita valores conhecidos: vem do que está guardado no aparelho ou de um arquivo importado. */
export function cleanLook(x: unknown): ChartLook {
  const q = (x && typeof x === "object" ? x : {}) as Record<string, unknown>, o = { ...DEF_LOOK } as unknown as Record<string, unknown>, rng: Record<string, [number, number]> = { lineW: [1, 8], volA: [0.05, 1], size: [8, 18], crossW: [1, 4], pos: [0, 40] };
  for (const [k, d] of Object.entries(DEF_LOOK)) { const v = q[k]; if (v === undefined) continue; if (typeof d === "boolean") { if (typeof v === "boolean") o[k] = v; } else if (rng[k]) { if (typeof v === "number" && Number.isFinite(v)) o[k] = Math.min(rng[k][1], Math.max(rng[k][0], v)); } else if (k === "dec") o[k] = typeof v === "number" && v >= 0 && v <= 10 ? Math.round(v) : null; else if (k === "base") o[k] = typeof v === "number" && v > 0 ? v : null; else if (k === "bg") { if (v === "solid" || v === "grad") o[k] = v; } else if (k === "axis") { if (v === "left") o[k] = v; } else if (k === "gridS" || k === "crossS") { if (DASH.includes(v as string)) o[k] = v; } else if (typeof v === "string" && (HEX.test(v) || (v === "" && d === ""))) o[k] = v; }
  return o as unknown as ChartLook;
}
export const dashOf = (d: Dash) => ({ style: (d === "solid" ? "solid" : "dashed") as "solid" | "dashed", dashedValue: d === "dotted" ? [1, 3] : [5, 4] });
export const bgOf = (l: ChartLook) => (l.bg === "theme" ? "" : l.bg === "solid" ? l.bg1 : `linear-gradient(180deg,${l.bg1},${l.bg2})`);
