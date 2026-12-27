"use client";
import { useState } from "react";
import { Coin } from "@/components/ui/Coin";
import { Icon } from "@/components/ui/Icon";
import type { Month } from "@/lib/performance";

const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], SEM = [["D", "domingo"], ["S", "segunda"], ["T", "terça"], ["Q", "quarta"], ["Q", "quinta"], ["S", "sexta"], ["S", "sábado"]];
const nf = (v: number, d = 2) => Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }), zero = (v: number) => Math.abs(v) < 0.005, sg = (v: number) => (zero(v) ? "" : v < 0 ? "−" : "+"), usd = (v: number) => `${sg(v)}US$ ${nf(v)}`, tone = (v: number) => (zero(v) ? "" : v > 0 ? "up" : "dn");
/** Valor curto para caber no quadrinho: 8,51 · 182 · 1,2 mil. */
const curto = (v: number) => { const a = Math.abs(v); return sg(v) + (a < 99.995 ? nf(a) : a < 999.5 ? nf(a, 0) : a < 9950 ? `${nf(a / 1e3, 1)}k` : `${nf(a / 1e3, 0)}k`); };
/** Resultado de cada dia no calendário. Toque em um dia para ver as moedas dele. */
export function PnlCalendar({ months }: { months: Month[] }) {
  const [i, setI] = useState(0), m = months[Math.min(i, months.length - 1)], [sel, setSel] = useState<number | null>(m.days.at(-1)?.d ?? null), nome = MES[+m.key.slice(5) - 1], by = new Map(m.days.map((d) => [d.d, d])), s = sel === null ? null : by.get(sel) ?? { d: sel, pnl: 0, n: 0, coins: [] };
  const vai = (k: number) => { setI(k); setSel(months[k].days.at(-1)?.d ?? null); };
  return (<section className="card cal" data-testid="cal"><h2 className="cv-h">Calendário</h2>
    <div className="cal-n"><button type="button" className="ic" aria-label="Mês anterior" disabled={i >= months.length - 1} onClick={() => vai(i + 1)} data-testid="cal-prev"><Icon name="chevronDown" size={20} /></button><b aria-live="polite" data-testid="cal-name">{nome} de {m.key.slice(0, 4)}</b><button type="button" className="ic nx" aria-label="Próximo mês" disabled={!i} onClick={() => vai(i - 1)} data-testid="cal-next"><Icon name="chevronDown" size={20} /></button></div>
    <dl className="cal-t"><div><dt>Resultado do mês</dt><dd className={`num ${tone(m.total)}`} data-testid="cal-total">{usd(m.total)}</dd></div><div><dt>Sobre o saldo</dt><dd className={`num ${tone(m.total)}`}>{m.pct === null ? "—" : `${sg(m.pct)}${nf(m.pct)}%`}</dd></div></dl>
    <div className="cal-g">{SEM.map(([a, b], k) => <abbr key={k} title={b}>{a}</abbr>)}
      {Array.from({ length: m.size }, (_, k) => { const d = k + 1, x = by.get(d), fut = m.today !== null && d > m.today, st = k ? undefined : { gridColumnStart: m.first + 1 };
        return fut ? <span key={d} className="cal-f num" style={st}>{d}</span> : <button key={d} type="button" style={st} className={`cal-d num ${x ? tone(x.pnl) : ""}${sel === d ? " on" : ""}`} aria-pressed={sel === d} aria-label={`${d} de ${nome}${m.today === d ? ", hoje" : ""}: ${x ? `${usd(x.pnl)} em ${x.n} ${x.n === 1 ? "trade" : "trades"}` : "nenhum trade"}`} onClick={() => setSel(d)} data-testid={`cal-${d}`}><b className={m.today === d ? "hj" : ""}>{d}</b><small>{x ? curto(x.pnl) : "0"}</small></button>; })}</div>
    {s && <div className="cal-s" data-testid="cal-sel"><header><b>{s.d} de {nome}</b><span>{s.n ? `${s.n} ${s.n === 1 ? "trade fechado" : "trades fechados"}` : "Nenhum trade fechado"}</span>{s.n > 0 && <b className={`num ${tone(s.pnl)}`}>{usd(s.pnl)}</b>}</header>
      {s.n > 0 && <ul className="pfm-l">{s.coins.map((c) => <li key={c.symbol}><Coin symbol={c.symbol} size={28} /><div><b>{c.symbol.replace(/USDT$/, "")}</b><small>{c.n} {c.n === 1 ? "trade" : "trades"}</small></div><b className={`num ${tone(c.pnl)}`}>{usd(c.pnl)}</b></li>)}</ul>}</div>}
  </section>);
}
