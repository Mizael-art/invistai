import { SETUP_LABEL, type Setup } from "@/lib/trading/chartRead";
/** Entradas da IA 24h: as da leitura do gráfico e o movimento forte, que chega pronto do motor. */
export type Ai24Setup = Setup | "forte";
export const AI24_SETUP: Record<Ai24Setup, string> = { ...SETUP_LABEL, forte: "Movimento forte com contexto" };
