import type { Period } from "klinecharts";
/** Tempos do gráfico completo. `src` = quando a Bybit não tem o tempo pronto: `t` monta com negócios (segundos), ou o tempo menor que é juntado (45m e 8h). */
export const IVS = [
  { k: "S1", label: "1s", name: "1 segundo", ms: 1e3, p: { type: "second", span: 1 }, src: "t" }, { k: "S5", label: "5s", name: "5 segundos", ms: 5e3, p: { type: "second", span: 5 }, src: "t" }, { k: "S15", label: "15s", name: "15 segundos", ms: 15e3, p: { type: "second", span: 15 }, src: "t" }, { k: "S30", label: "30s", name: "30 segundos", ms: 30e3, p: { type: "second", span: 30 }, src: "t" },
  { k: "1", label: "1m", name: "1 minuto", ms: 60e3, p: { type: "minute", span: 1 } }, { k: "3", label: "3m", name: "3 minutos", ms: 180e3, p: { type: "minute", span: 3 } },
  { k: "5", label: "5m", name: "5 minutos", ms: 300e3, p: { type: "minute", span: 5 } }, { k: "15", label: "15m", name: "15 minutos", ms: 900e3, p: { type: "minute", span: 15 } },
  { k: "30", label: "30m", name: "30 minutos", ms: 1800e3, p: { type: "minute", span: 30 } }, { k: "45", label: "45m", name: "45 minutos", ms: 2700e3, p: { type: "minute", span: 45 }, src: "15" }, { k: "60", label: "1h", name: "1 hora", ms: 36e5, p: { type: "hour", span: 1 } },
  { k: "120", label: "2h", name: "2 horas", ms: 72e5, p: { type: "hour", span: 2 } }, { k: "240", label: "4h", name: "4 horas", ms: 144e5, p: { type: "hour", span: 4 } },
  { k: "360", label: "6h", name: "6 horas", ms: 216e5, p: { type: "hour", span: 6 } }, { k: "480", label: "8h", name: "8 horas", ms: 288e5, p: { type: "hour", span: 8 }, src: "240" }, { k: "720", label: "12h", name: "12 horas", ms: 432e5, p: { type: "hour", span: 12 } },
  { k: "D", label: "1D", name: "1 dia", ms: 864e5, p: { type: "day", span: 1 } }, { k: "W", label: "1S", name: "1 semana", ms: 6048e5, p: { type: "week", span: 1 } },
  { k: "M", label: "1M", name: "1 mês", ms: 24192e5, p: { type: "month", span: 1 } },
] as const satisfies readonly { k: string; label: string; name: string; ms: number; p: Period; src?: string }[];
export type Iv = (typeof IVS)[number]["k"];
export const isIv = (x: unknown): x is Iv => IVS.some((i) => i.k === x);
export const srcOf = (k: Iv): string | null => (IVS.find((i) => i.k === k) as { src?: string } | undefined)?.src ?? null;
export const isSec = (k: Iv) => srcOf(k) === "t";
export const ivOf = (k: Iv) => IVS.find((i) => i.k === k)!;
/** Tempos em que o buscador de estratégias trabalha. */
export const SCAN_IVS: Iv[] = ["5", "15", "30", "60", "120", "240", "D", "W"];
/** Tempos do laboratório (backtest e busca longa): os que têm histórico de verdade. */
export const LAB_IVS: Iv[] = ["1", "3", "5", "15", "30", "45", "60", "120", "240", "360", "480", "720", "D", "W"];
