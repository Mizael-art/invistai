import { f, sg } from "@/features/pc/viz";
import type { Market } from "@/lib/cfd/markets";
import type { Costs, Num, Trust } from "@/lib/cfd/types";
import type { Light } from "@/lib/cfd/engine";
export const m = (v: number | null | undefined, d = 2) => (v === null || v === undefined ? "Desconhecido" : `US$ ${f(v, d)}`);
export const mg = (v: number | null | undefined) => (v === null || v === undefined ? "Incompleto" : `US$ ${sg(Math.abs(v) < 0.005 ? 0 : v)}`);
/** Custos pequenos precisam de 3 casas: o spread de 0,05 lote é US$ 0,045. */
export const mc = (v: number | null | undefined) => m(v, v && Math.abs(v) < 0.1 ? 3 : 2);
export const num = (s: string) => { const v = Number(s.trim().replace(/\s/g, "").replace(",", ".")); return s.trim() && Number.isFinite(v) ? v : NaN; };
export const TRUST: Record<Trust, string> = { confirmed: "Confirmado", variable: "Varia com o mercado", estimated: "Estimado", pending: "Falta confirmar", edited: "Editado por você" };
export const Tag = ({ t }: { t: Trust }) => <span className="nq-tg" data-t={t}>{TRUST[t]}</span>;
export const LIGHT: Record<Light, [string, string]> = { green: ["Abaixo de US$ 1", "Dentro do seu limite de custo."], yellow: ["Entre US$ 1 e US$ 2", "Passa do seu limite de custo."], red: ["US$ 2 ou mais", "Muito acima do seu limite de custo."], unknown: ["Cálculo incompleto", "Falta um custo. Não dá para aprovar."] };
export const Lamp = ({ l, short }: { l: Light; short?: boolean }) => <span className="nq-lt" data-l={l}><i aria-hidden="true" />{LIGHT[l][0]}{!short && <small>{LIGHT[l][1]}</small>}</span>;
export const Row = ({ n, v, c = "", s }: { n: string; v: React.ReactNode; c?: string; s?: string }) => <div className="nq-r"><dt>{n}{s && <small>{s}</small>}</dt><dd className={`num ${c}`}>{v}</dd></div>;
export const CostRows = ({ c, nights, M }: { c: Costs; nights: number; M: Market }) => <><Row n="Spread" s={c.spreadPts === null ? undefined : `${f(c.spreadPts / M.u, M.u < 1 ? 1 : 2)} ${M.un[1]}`} v={mc(c.spread)} /><Row n="Comissão de entrada" v={mc(c.commIn)} /><Row n="Comissão de saída" v={mc(c.commOut)} /><Row n="Bolsa, NFA e clearing" v={mc(c.fees)} /><Row n="Slippage estimado" v={mc(c.slip)} />{nights > 0 && <Row n={`${nights} ${nights === 1 ? "noite" : "noites"}`} v={mc(c.swap)} />}</>;
export const Src = ({ x }: { x: Pick<Num, "src"> }) => (x.src ? <a href={x.src} target="_blank" rel="noreferrer noopener">Fonte</a> : null);
