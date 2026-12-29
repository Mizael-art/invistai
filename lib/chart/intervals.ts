import type { Period } from "klinecharts";
/** Tempos do gráfico completo, todos nativos da Bybit. `min` = menor duração possível (o mês varia). */
export const IVS = [
  { k: "1", label: "1m", name: "1 minuto", ms: 60e3, p: { type: "minute", span: 1 } }, { k: "3", label: "3m", name: "3 minutos", ms: 180e3, p: { type: "minute", span: 3 } },
  { k: "5", label: "5m", name: "5 minutos", ms: 300e3, p: { type: "minute", span: 5 } }, { k: "15", label: "15m", name: "15 minutos", ms: 900e3, p: { type: "minute", span: 15 } },
  { k: "30", label: "30m", name: "30 minutos", ms: 1800e3, p: { type: "minute", span: 30 } }, { k: "60", label: "1h", name: "1 hora", ms: 36e5, p: { type: "hour", span: 1 } },
  { k: "120", label: "2h", name: "2 horas", ms: 72e5, p: { type: "hour", span: 2 } }, { k: "240", label: "4h", name: "4 horas", ms: 144e5, p: { type: "hour", span: 4 } },
  { k: "360", label: "6h", name: "6 horas", ms: 216e5, p: { type: "hour", span: 6 } }, { k: "720", label: "12h", name: "12 horas", ms: 432e5, p: { type: "hour", span: 12 } },
  { k: "D", label: "1D", name: "1 dia", ms: 864e5, p: { type: "day", span: 1 } }, { k: "W", label: "1S", name: "1 semana", ms: 6048e5, p: { type: "week", span: 1 } },
  { k: "M", label: "1M", name: "1 mês", ms: 24192e5, p: { type: "month", span: 1 } },
] as const satisfies readonly { k: string; label: string; name: string; ms: number; p: Period }[];
export type Iv = (typeof IVS)[number]["k"];
export const isIv = (x: unknown): x is Iv => IVS.some((i) => i.k === x);
export const ivOf = (k: Iv) => IVS.find((i) => i.k === k)!;
/** Tempos em que o buscador de estratégias trabalha. */
export const SCAN_IVS: Iv[] = ["5", "15", "30", "60", "120", "240", "D", "W"];
