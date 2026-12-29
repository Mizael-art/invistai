"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Coin } from "@/components/ui/Coin";
import { Icon } from "@/components/ui/Icon";
import { IVS, ivOf, SCAN_IVS, type Iv } from "@/lib/chart/intervals";
import { cleanStrategy, COND, CONDS, PRESETS, type Strategy } from "@/lib/chart/strategy";
import { autoDp, pctTxt, price, read, useMarket, write } from "./market";

const KEY = "tdc:strats";
export interface Hit { symbol: string; dir: "long" | "short"; t: number; ago: number; price: number; last: number }
const DIR = { both: "Compra e venda", long: "Só compra", short: "Só venda" } as const;
const ago = (n: number, iv: Iv) => (n === 0 ? "na última vela fechada" : `há ${n} vela${n > 1 ? "s" : ""} de ${ivOf(iv).label}`);
/** Lista de estratégias do usuário e busca em todas as moedas. Clicar num resultado abre o gráfico já com a estratégia marcada. */
export function Strategies({ shown, onShow, onOpen, iv0 }: { shown: string | null; onShow: (s: Strategy | null) => void; onOpen: (symbol: string, iv: Iv, s: Strategy) => void; iv0: Iv }) {
  const { inst, tk, err } = useMarket(); const [mine, setMine] = useState<Strategy[]>([]), [sel, setSel] = useState(PRESETS[0].id), [edit, setEdit] = useState<Strategy | null>(null), [full, setFull] = useState(false);
  const [iv, setIv] = useState<Iv>(SCAN_IVS.includes(iv0) ? iv0 : "60"), [uni, setUni] = useState(100), [max, setMax] = useState(3);
  const [run, setRun] = useState<{ done: number; all: number; hits: Hit[]; failed: number; on: boolean; s: Strategy; iv: Iv; msg?: string } | null>(null); const stop = useRef(0);
  useEffect(() => { setMine(read<unknown[]>(KEY, []).flatMap((x) => cleanStrategy(x) ?? [])); return () => { stop.current++; }; }, []);
  const save = (l: Strategy[]) => { setMine(l); setFull(!write(KEY, l)); };
  const all = useMemo(() => [...mine, ...PRESETS], [mine]), cur = all.find((x) => x.id === sel) ?? all[0];
  const scan = async () => {
    const id = ++stop.current, s = cur, list = [...inst].sort((a, b) => (tk.get(b.symbol)?.turnover24h ?? 0) - (tk.get(a.symbol)?.turnover24h ?? 0)).slice(0, uni || undefined).map((x) => x.symbol), parts: string[][] = []; for (let i = 0; i < list.length; i += 25) parts.push(list.slice(i, i + 25));
    let st = { done: 0, all: list.length, hits: [] as Hit[], failed: 0, on: true, s, iv, msg: undefined as string | undefined }; setRun(st); const put = (p: Partial<typeof st>) => { if (id === stop.current) { st = { ...st, ...p }; setRun(st); } };
    await Promise.all([0, 1, 2].map(async () => { for (let p = parts.shift(); p && id === stop.current; p = parts.shift()) { try { const r = await fetch("/api/chart/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ strategy: s, interval: iv, max, symbols: p }) }); if (r.status === 429) { put({ failed: st.failed + p.length, msg: "Muitas buscas seguidas. Espere um minuto." }); parts.length = 0; break; } if (!r.ok) throw new Error(); const j = (await r.json()) as { hits: Hit[]; failed: number }; put({ done: st.done + p.length, failed: st.failed + j.failed, hits: [...st.hits, ...j.hits].sort((a, b) => a.ago - b.ago) }); } catch { put({ done: st.done + p.length, failed: st.failed + p.length }); } } }));
    put({ on: false });
  };
  if (edit) return <Editor s={edit} onCancel={() => setEdit(null)} onSave={(s) => { save(mine.some((x) => x.id === s.id) ? mine.map((x) => (x.id === s.id ? s : x)) : [s, ...mine]); setSel(s.id); setEdit(null); if (shown === s.id) onShow(s); }} />;
  const novo = () => setEdit({ id: `u-${Date.now().toString(36)}`, name: "", dir: "both", rules: [] });
  return (<div className="gx-st" data-testid="strategies">
    <div className="gx-st-h"><b>Estratégias</b><button type="button" className="gx-b pri" onClick={novo} data-testid="st-new"><Icon name="plus" size={15} />Criar</button></div>
    <div className="gx-st-l" role="radiogroup" aria-label="Escolha a estratégia">{all.map((s) => { const own = mine.includes(s), on = s.id === cur.id; return (<div key={s.id} className={`gx-st-i${on ? " on" : ""}`}>
      <button type="button" role="radio" aria-checked={on} onClick={() => setSel(s.id)}><b>{s.name}</b><small>{s.rules.map((r) => COND.get(r.c)?.n).join(" + ")}{s.dir !== "both" && ` · ${DIR[s.dir]}`}</small></button>
      {on && <span className="gx-st-a"><button type="button" className="gx-b" aria-pressed={shown === s.id} onClick={() => onShow(shown === s.id ? null : s)} data-testid="st-show">{shown === s.id ? "Tirar do gráfico" : "Marcar no gráfico"}</button><button type="button" className="gx-b" onClick={() => setEdit(own ? s : { ...s, id: `u-${Date.now().toString(36)}`, name: `${s.name} (minha)` })}>{own ? "Editar" : "Copiar e editar"}</button>{own && <button type="button" className="gx-b bad" onClick={() => { save(mine.filter((x) => x.id !== s.id)); if (shown === s.id) onShow(null); }}>Apagar</button>}</span>}
    </div>); })}</div>
    {full && <p className="gx-n" role="alert">Não consegui guardar neste aparelho. Libere espaço no navegador.</p>}
    <div className="gx-st-f"><label>Tempo<select value={iv} onChange={(e) => setIv(e.target.value as Iv)}>{IVS.filter((i) => SCAN_IVS.includes(i.k)).map((i) => <option key={i.k} value={i.k}>{i.label}</option>)}</select></label>
      <label>Moedas<select value={uni} onChange={(e) => setUni(+e.target.value)}><option value={50}>50 maiores</option><option value={100}>100 maiores</option><option value={300}>300 maiores</option><option value={0}>Todas{inst.length ? ` (${inst.length})` : ""}</option></select></label>
      <label>Aconteceu<select value={max} onChange={(e) => setMax(+e.target.value)}><option value={0}>na última vela</option><option value={3}>até 3 velas atrás</option><option value={10}>até 10 velas atrás</option><option value={30}>até 30 velas atrás</option></select></label></div>
    {run?.on ? <button type="button" className="btn gx-go" onClick={() => { stop.current++; setRun({ ...run, on: false }); }}>Parar ({run.done} de {run.all})</button> : <button type="button" className="btn gx-go" disabled={!inst.length} onClick={scan} data-testid="st-scan"><Icon name="search" size={16} />{inst.length ? "Procurar nas moedas" : err ? "Bybit fora do ar" : "Carregando moedas…"}</button>}
    {run?.on && <div className="gx-bar" role="progressbar" aria-valuemin={0} aria-valuemax={run.all} aria-valuenow={run.done}><i style={{ width: `${(100 * run.done) / Math.max(1, run.all)}%` }} /></div>}
    {run && <div className="gx-r" aria-live="polite" data-testid="st-results" data-on={run.on}>
      <p className="gx-n">{run.hits.length ? `${run.hits.length} moeda${run.hits.length > 1 ? "s" : ""} com ${run.s.name} no ${ivOf(run.iv).label}` : run.on ? "Procurando…" : `Nenhuma das ${run.done} moedas tem isso agora. Aumente o prazo ou troque o tempo.`}{run.failed > 0 && ` · ${run.failed} sem resposta`}{run.msg && ` · ${run.msg}`}</p>
      {run.hits.map((h) => { const now = tk.get(h.symbol)?.last ?? h.last, mv = ((now - h.price) / h.price) * 100; return (<button key={h.symbol} type="button" className="gx-hit" onClick={() => onOpen(h.symbol, run.iv, run.s)}><Coin symbol={h.symbol.replace(/USDT$/, "")} size={26} /><span><b>{h.symbol.replace(/USDT$/, "")}</b><small>{ago(h.ago, run.iv)}</small></span><em className={h.dir}>{h.dir === "long" ? "Compra" : "Venda"}</em><span className="num"><b>{price(now, autoDp(now))}</b><small className={mv >= 0 ? "up" : "dn"}>{pctTxt(mv)} desde então</small></span></button>); })}</div>}
    <p className="gx-n">A busca mostra onde as condições aconteceram, sempre em vela fechada. Não é recomendação de compra ou venda.</p>
  </div>);
}

function Editor({ s, onCancel, onSave }: { s: Strategy; onCancel: () => void; onSave: (s: Strategy) => void }) {
  const [v, setV] = useState(s), [add, setAdd] = useState(!s.rules.length), groups = [...new Set(CONDS.map((c) => c.group))], used = new Set(v.rules.map((r) => r.c));
  const put = (i: number, n: number) => setV({ ...v, rules: v.rules.map((r, k) => (k === i ? { ...r, n } : r)) });
  return (<div className="gx-st" data-testid="st-editor">
    <div className="gx-st-h"><button type="button" className="gx-b" onClick={onCancel}><Icon name="back" size={15} />Voltar</button><b>{s.name ? "Editar estratégia" : "Nova estratégia"}</b></div>
    <label className="gx-fl">Nome<input value={v.name} maxLength={60} placeholder="Ex.: BOS + FVG em tendência" onChange={(e) => setV({ ...v, name: e.target.value })} data-testid="st-name" /></label>
    <div className="gx-seg" role="group" aria-label="Direção">{(["both", "long", "short"] as const).map((d) => <button key={d} type="button" aria-pressed={v.dir === d} onClick={() => setV({ ...v, dir: d })}>{DIR[d]}</button>)}</div>
    <p className="gx-n">Todas as condições precisam valer juntas.</p>
    <div className="gx-rules">{v.rules.map((r, i) => { const c = COND.get(r.c)!; return (<div key={r.c} className="gx-rule"><div><b>{c.n}</b><small>{c.help}</small>{c.num && <label>{c.num.label}<input type="number" inputMode="decimal" min={c.num.min} max={c.num.max} step={c.id === "vol" ? 0.1 : 1} value={Number.isFinite(r.n) ? r.n : ""} onChange={(e) => put(i, e.target.value === "" ? NaN : +e.target.value)} /></label>}</div><button type="button" className="gx-i" aria-label={`Tirar ${c.n}`} onClick={() => setV({ ...v, rules: v.rules.filter((_, k) => k !== i) })}><Icon name="close" size={16} /></button></div>); })}</div>
    <button type="button" className="gx-b" aria-expanded={add} onClick={() => setAdd(!add)} data-testid="st-add"><Icon name="plus" size={15} />Condição</button>
    {add && <div className="gx-conds">{groups.map((g) => <div key={g}><small>{g}</small>{CONDS.filter((c) => c.group === g).map((c) => <button key={c.id} type="button" className="chip" disabled={used.has(c.id)} title={c.help} onClick={() => setV({ ...v, rules: [...v.rules, c.num ? { c: c.id, n: c.num.def } : { c: c.id }] })} data-testid={`cond-${c.id}`}>{c.n}</button>)}</div>)}</div>}
    <button type="button" className="btn gx-go" disabled={!v.rules.length} onClick={() => { const c = cleanStrategy({ ...v, name: v.name.trim() || v.rules.map((r) => COND.get(r.c)!.n).join(" + ") }); if (c) onSave(c); }} data-testid="st-save">Salvar estratégia</button>
  </div>);
}
