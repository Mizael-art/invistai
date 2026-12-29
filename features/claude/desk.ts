/** Dados e contas da aba Claude (mesa simulada). Sem rede. */
import { boxHref, type Method } from "@/lib/tradeBox";
export type Pos = { moeda: string; lado: 1 | -1; entrada: number; agora: number; stop: number; stop0: number; alvo: number | null; qtd: number; risco: number; setup: string; em: number; funding?: number };
export type Closed = Pos & { saida: number; saiuEm: number; pnl: number; r: number; motivo: string };
export type Acc = { caixa: number; abertas: Pos[]; fechadas: Closed[] };
export type Watch = { id: string; moeda: string; lado: 1 | -1; quando: { tipo: string; valor: number; tf: number | null }; invalida: number | null; criada: number; expira: number; nota: string; etapa: number; estado: string; fim?: string };
export type CallLog = { id: string; em: number; tipo: string; situacao: string; moeda?: string; lado?: 1 | -1; motivo?: string; leitura?: string; notas?: string[]; trade?: string; erro?: string };
export type ScalpTrade = { lado: 1 | -1; entrada: number; saida: number; em: number; saiuEm: number; motivo: string; bruto: number; pnl: { cfd: number; bybit: number } };
export type ScalpAcc = { inicio: number; caixa: number; topo: number; parado: boolean };
export type Scalp = { desde: number; contas: { cfd: ScalpAcc; bybit: ScalpAcc }; aberta: { lado: 1 | -1; entrada: number; stop: number; em: number; fim: number; agora?: number } | null; fechadas: ScalpTrade[] };
export type Desk = { /** só o que já terminou (planos sem acesso ao vivo) */ historico?: boolean; scalp?: Scalp | null; scalpB?: Scalp | null; atualizado: string | null; parada: unknown; ligada: boolean; saude: { ok: boolean; falhas: string[] } | null; contas: Record<string, Acc>; claude: { vigias: Watch[]; chamadas: CallLog[] } | null; sessoes: Record<string, string>; curva: [number, Record<string, number>][] };

/** Abre o gráfico com a caixa do trade (entrada, stop, alvo e saída). */
export const posHref = (p: Pos & Partial<Closed>, m?: Method) => boxHref(p.moeda, { side: p.lado > 0 ? "long" : "short", entry: p.entrada, stop: p.stop0 || p.stop, target: p.alvo, openedAt: p.em, exit: p.saida ?? null, closedAt: p.saiuEm ?? null, trail: p.saiuEm ? null : p.stop }, undefined, m);

const FEE = 0.00055;
/** Resultado de uma posição aberta se saísse no preço de agora, já com as taxas (mesma conta do motor). */
export const openPnl = (p: Pos) => p.lado * (p.agora - p.entrada) * p.qtd - FEE * p.qtd * (p.entrada + p.agora) - (p.funding ?? 0);
export const equity = (a: Acc) => a.caixa + a.abertas.reduce((s, p) => s + openPnl(p), 0);
export function stats(a: Acc) {
  const n = a.fechadas.length, w = a.fechadas.filter((x) => x.pnl > 0).length, start = a.caixa - a.fechadas.reduce((s, x) => s + x.pnl, 0), eq = equity(a);
  return { eq, start, pct: start ? (eq / start - 1) * 100 : 0, n, w, rate: n ? (w / n) * 100 : null };
}
export const coin = (m: string) => m.replace(/USDT$/, "");
export const sideText = (l: number) => (l > 0 ? "Compra" : "Venda");
const TF: Record<number, string> = { 15: "15 min", 60: "1h", 240: "4h" };
export function whenText(w: Watch, f: (n: number) => string) {
  const { tipo, valor, tf } = w.quando, dir = tipo.endsWith("acima") ? "acima de" : "abaixo de";
  return tipo.startsWith("fecha") ? `vela de ${TF[tf ?? 0] ?? "?"} fechar ${dir} ${f(valor)}` : `preço passar ${dir} ${f(valor)}`;
}
/** Resumo de uma conta do robô de scalp. */
export const scalpStats = (s: Scalp, k: "cfd" | "bybit") => { const c = s.contas[k], n = s.fechadas.length, w = s.fechadas.filter((x) => x.pnl[k] > 0).length; return { ...c, pct: (c.caixa / c.inicio - 1) * 100, n, w }; };
/** Situação geral em uma frase. Motor parado há mais de 15 min é problema e aparece como tal. */
export function health(d: Desk, now: number): { ok: boolean; text: string } {
  const min = d.atualizado ? Math.floor((now - Date.parse(d.atualizado)) / 6e4) : null;
  if (min === null || min > 15) return { ok: false, text: min === null ? "O bot ainda não rodou." : `O bot está sem atualizar há ${min} min.` };
  if (d.parada) return { ok: false, text: "Botão de emergência ligado: nenhuma entrada nova." };
  if (!d.ligada) return { ok: false, text: "O bot está vigiando, mas a Claude ainda não foi ligada a ele." };
  const last = d.claude?.chamadas.filter((c) => c.situacao !== "enviada").at(-1);
  if (last && last.situacao !== "respondida") return { ok: false, text: `O bot está vigiando, mas a última chamada à Claude falhou${last.erro ? ` (${last.erro})` : ""}.` };
  return { ok: true, text: `Bot vigiando. Última conferência ${min < 1 ? "agora mesmo" : `há ${min} min`}.` };
}
export const callsToday = (d: Desk, now: number) => { const day = Math.floor((now - 108e5) / 864e5); return (d.claude?.chamadas ?? []).filter((c) => Math.floor((c.em - 108e5) / 864e5) === day).length; };
