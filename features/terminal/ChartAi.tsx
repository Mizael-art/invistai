"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { CLAUDE, CLAUDE_ERR, ModelPicker, useAiModel } from "@/features/ai/ModelPicker";
import { Markdown } from "@/features/ai/Markdown";
import { decimals, type IntervalKey } from "@/lib/futures/market";
import { ideaState, LIVE, phases, SETUP_LABEL, TF_LABEL, type ChartRead, type TfView } from "@/lib/trading/chartRead";
import { historyText, type History } from "@/lib/trading/chartHistory";
import type { Overlay } from "./Chart";
import type { Prefill } from "./OrderForm";

type Msg = { id: number; k: "user"; text: string } | { id: number; k: "read"; read: ChartRead; hist: History | null; view?: { text: string; by: string } | null; clock: { t: number } } | { id: number; k: "text"; text: string; by?: string; switched?: boolean } | { id: number; k: "err"; text: string; plan?: boolean };
const ERR: Record<string, string> = { analysis_quota: "Suas análises de hoje acabaram. Elas voltam à meia-noite.", message_quota: "Suas mensagens de hoje acabaram. Elas voltam à meia-noite.", unauthorized: "Entre na sua conta para usar a IA.", rate_limited: "Muitas análises seguidas. Aguarde um minuto.", unavailable: "Os dados de mercado não responderam agora.",
  insufficient_data: "Este contrato ainda tem poucas velas neste tempo. Tente um tempo menor.", };
/** "analise meu gráfico", "me dá um trade", "desenha a entrada": pedido de análise, não pergunta. */
const isRun = (q: string) => /^(ia[, ]+)?(por favor[, ]+)?(re)?(analis|desenh|marqu|marca\b|refa[zç])/i.test(q) || /\b(me d[aáeê]|quero|manda|acha|encontr\w*) (um |uma )?(trade|entrada|setup|ideia)/i.test(q);

export type ChartAi = ReturnType<typeof useChartAi>;
/** Conversa + desenhos da IA do gráfico. A leitura vem pronta do servidor (dados reais); a tela só encena a marcação. */
export function useChartAi(symbol: string, interval: IntervalKey, onOpen: () => void) {
  const [msgs, setMsgs] = useState<Msg[]>([]); const [overlay, setOverlay] = useState<Overlay | null>(null); const [busy, setBusy] = useState<"read" | "ask" | null>(null);
  const key = `${symbol}:${interval}`, cur = useRef(key); cur.current = key; const last = useRef<ChartRead | null>(null); const model = useAiModel(); const chartRef = useRef<HTMLDivElement>(null); const seq = useRef(0); const lock = useRef(false);
  const [quota, setQuota] = useState<{ remaining: number | null; limit: number | null } | null>(null);
  useEffect(() => { fetch("/api/ai/quota", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j?.analyses && setQuota(j.analyses)).catch(() => undefined); }, []);
  useEffect(() => { setMsgs([]); }, [symbol]);
  useEffect(() => { setOverlay((o) => { if (o) o.clock.t = 1e9; return null; }); last.current = null; }, [symbol, interval]);
  const post = async (body: object) => { try { const r = await fetch("/api/trading/chart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (j.quota) setQuota(j.quota); model.setCredits(j.credits); return r.ok ? j : { error: j.error ?? "x" }; } catch { return { error: "net" }; } };
  const add = (m: Msg) => setMsgs((v) => [...v.slice(-30), m]); const id = () => ++seq.current;
  const fail = (e: string) => add({ id: id(), k: "err", text: ERR[e] ?? CLAUDE_ERR[e] ?? (e === "net" ? "Sem conexão com o servidor." : "Não foi possível analisar agora."), plan: e.endsWith("_quota") });
  async function read(): Promise<boolean> {
    const k = key; setBusy("read"); const j = await post({ symbol, interval, ...(model.pick === CLAUDE ? { model: CLAUDE } : {}) }); if (cur.current !== k) return false; if (j.error) { fail(j.error); return false; }
    // sempre ao vivo, mesmo com "reduzir movimento" no aparelho: ver a IA marcar o gráfico é a função pedida; quem quiser toca em "Pular animação"
    const clock = { t: -500 }, who = model.pick === CLAUDE ? model.claude?.label : model.models.find((x) => x.id === model.pick)?.label, tag = who ? `TRADEON + ${who}` : "IA TRADEON"; last.current = j.read; setOverlay((o) => { if (o) o.clock.t = 1e9; return { read: j.read, clock, hist: j.history, tag }; }); const mid = id(); add({ id: mid, k: "read", read: j.read, hist: j.history ?? null, clock });
    // o parecer da IA é escrito enquanto ela desenha
    post({ symbol, interval, comment: true, asOf: j.read.asOf, ...(j.ticket ? { ticket: j.ticket } : {}), ...(j.spend ? { spend: j.spend, model: CLAUDE } : model.pick && model.pick !== CLAUDE ? { model: model.pick } : {}) }).then((v) => { if (v.failed) fail("claude_failed"); setMsgs((all) => all.map((x) => (x.id === mid && x.k === "read" ? { ...x, view: v.answer ? { text: v.answer, by: v.by } : null } : x))); });
    if (window.innerWidth < 861) chartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); return true;
  }
  async function ask(text: string) {
    const q = text.trim().slice(0, 500); if (!q || lock.current) return; lock.current = true; onOpen(); add({ id: id(), k: "user", text: q }); const k = key;
    try {
      const run = isRun(q); if (run || !last.current) { if (!(await read()) || run) return; }
      setBusy("ask"); const r = last.current!; const history = msgs.filter((m) => m.k === "user" || m.k === "text").slice(-6).map((m) => ({ role: m.k === "user" ? "user" : "assistant", content: (m as { text: string }).text }));
      const j = await post({ symbol, interval, question: q, asOf: r.asOf, history, ...(model.pick ? { model: model.pick } : {}) }); if (cur.current !== k) return; if (j.error) fail(j.error); else add({ id: id(), k: "text", text: j.answer, by: j.by, switched: j.switched });
    } finally { lock.current = false; setBusy(null); }
  }
  const clear = useCallback(() => setOverlay((o) => { if (o) o.clock.t = 1e9; return null; }), []);
  const show = (r: ChartRead) => setOverlay({ read: r, clock: { t: 1e9 } });
  return { quota, model, msgs, overlay, busy, ask, clear, show, chartRef, interval, hasRead: msgs.some((m) => m.k === "read") };
}

/** Barra "Pergunte à IA sobre este gráfico", embaixo do gráfico. */
export function AskBar({ ai }: { ai: ChartAi }) {
  const [q, setQ] = useState(""); const send = (t: string) => { if (ai.busy) return; ai.ask(t); setQ(""); };
  const chips = ai.hasRead ? ["Analisar de novo", "Por que esse stop?", "O que é contra?", "Explique a liquidez"] : ["Onde está a liquidez?", "Tem FVG aberto?", "É hora de esperar?"];
  return (
    <div className="aic-ask">
      <div className="aic-top"><ModelPicker m={ai.model} />{!ai.hasRead && <button type="button" className="aic-run" onClick={() => send("Analise meu gráfico e desenhe uma ideia de trade")} disabled={!!ai.busy} data-testid="ai-run"><Icon name="sparkle" size={15} />{ai.busy === "read" ? "Analisando…" : "Analisar meu gráfico"}</button>}</div>
      {ai.model.pick === CLAUDE && ai.model.claude ? <p className="aic-q mt" data-testid="ai-left">{ai.model.claude.label}: {ai.model.claude.credits.left.toLocaleString("pt-BR")} Claude Credits. Cada análise usa {ai.model.claude.credits.analysis} e cada pergunta, {ai.model.claude.credits.chat}.</p> : ai.quota?.limit != null && <p className="aic-q mt" data-testid="ai-left">{ai.quota.remaining ? `${ai.quota.remaining} de ${ai.quota.limit} ${ai.quota.limit === 1 ? "análise" : "análises"} hoje` : <>Análises de hoje usadas. Voltam à meia-noite. <a href="/assinatura">Ver planos</a></>}</p>}
      <div className="aic-chips">{chips.map((c) => <button key={c} type="button" className="chip" disabled={!!ai.busy} onClick={() => send(c)}>{c}</button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); send(q); }}><Icon name="sparkle" size={17} /><input value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} placeholder="Pergunte à IA sobre este gráfico" aria-label="Pergunte à IA sobre este gráfico" data-testid="ai-ask" enterKeyHint="send" />
        <button type="submit" disabled={!q.trim() || !!ai.busy} aria-label="Enviar" data-testid="ai-send"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg></button></form>
    </div>
  );
}

/** No celular a conversa fica abaixo do gráfico: esta etiqueta mostra, sobre ele, o que a IA está marcando. */
export function LiveStep({ ai }: { ai: ChartAi }) {
  const o = ai.overlay; const [k, setK] = useState(-1);
  useEffect(() => { if (!o) return setK(-1); const P = phases(o.read, o.hist); const f = () => { const t = o.clock.t; const n = P.findLastIndex((p) => t >= p.at); setK(n >= P.length - 1 ? -1 : n); }; f(); const i = setInterval(() => { f(); if (o.clock.t > LIVE.over + 2000) clearInterval(i); }, 120); return () => clearInterval(i); }, [o]);
  return ai.busy === "read" ? <p className="aic-live"><i />Buscando as velas…</p> : o && k >= 0 ? <p className="aic-live"><i />{phases(o.read, o.hist)[k].label}…</p> : null;
}

/** Mapa dos tempos: o maior manda; tempo menor contra ele aparece como micro. */
function TfMap({ tfs, now }: { tfs: TfView[]; now: string }) {
  const k = tfs.filter((t) => t.dir), top = k[0]; if (!top) return null;
  return <ul className="aic-tfs" data-testid="ai-tfs" aria-label="Direção em cada tempo gráfico">{k.map((t, i) => { const micro = i > 0 && t.dir !== top.dir; return <li key={t.tf} data-dir={t.dir} data-now={t.tf === now}><b>{TF_LABEL[t.tf]}</b><span>{t.dir === "up" ? "Alta" : "Baixa"}</span><small>{i === 0 ? "Macro" : micro ? "Micro, recuo" : t.phase === "recuo" ? "Em recuo" : "Alinhado"}</small></li>; })}</ul>;
}

function ReadMsg({ m, latest, price, onUse, ai }: { m: Extract<Msg, { k: "read" }>; latest: boolean; price: number | null; onUse: (p: Prefill) => void; ai: ChartAi }) {
  const r = m.read, P = phases(r, m.hist), end = P[P.length - 1].at, full = end + r.sections.length * 420, ht = m.hist ? historyText(m.hist, TF_LABEL[r.interval]) : null; const [t, setT] = useState(m.clock.t);
  useEffect(() => { let x = m.clock.t; const i = setInterval(() => { const c = m.clock.t; x = c > 1e8 ? 1e9 : c > LIVE.over ? Math.max(x + 90, c) : c; setT(x); if (x > full + 300) clearInterval(i); }, 90); return () => clearInterval(i); }, [m.clock, full]);
  const i = r.idea, st = i ? ideaState(i, price) : "ok", dp = decimals(r.tick), f = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const drawn = ai.overlay?.read === r, same = ai.interval === r.interval;
  return (
    <div className="aic-read" data-testid="ai-read" data-done={t >= full}>
      <ol className="aic-steps" data-testid="ai-steps">{P.slice(0, -1).map((p, k) => { const on = t >= p.at, ok = t >= P[k + 1].at; return on ? <li key={p.id} data-ok={ok}><i aria-hidden="true" />{ok ? p.done : `${p.label}…`}<small>{(Math.min(Math.max(t, 0), P[k + 1].at) - p.at) / 1000 < 0 || t > 1e8 ? "" : `${((Math.min(t, P[k + 1].at) - p.at) / 1000).toFixed(1).replace(".", ",")} s`}</small></li> : null; })}</ol>
      {t >= end && !!r.tfs?.length && <TfMap tfs={r.tfs} now={r.interval} />}
      {t >= end && i && <div className="ai-card" data-testid="ai-card">
        <div className="ai-row"><span className={`bd ${i.side === "long" ? "up" : "dn"}`}>{i.side === "long" ? "LONG" : "SHORT"}</span><b>{SETUP_LABEL[i.setup]}</b><span className="ai-score">R:R {i.rr.toFixed(2).replace(".", ",")}</span></div>
        <dl className="ai-kv"><div><dt>{i.confirmed ? "Entrada confirmada" : "Entrar se fechar " + (i.side === "long" ? "acima de" : "abaixo de")}</dt><dd className="mono">{f(i.entry)}</dd></div><div><dt>Alavancagem</dt><dd className="mono">{i.leverage}x</dd></div>
          <div><dt>Stop</dt><dd className="mono dn">{f(i.stop)} <small>{i.stopPct.toFixed(2).replace(".", ",").replace("-", "−")}%</small></dd></div><div><dt>{i.goal === "extremo" ? "Alvo" : "Referência (3R)"}</dt><dd className="mono up">{f(i.target)} <small>+{i.targetPct.toFixed(2).replace(".", ",")}%</small></dd></div></dl>
        {st !== "ok" ? <p className="ai-risk" role="status">{st === "stopped" ? "O preço já passou do stop: esta ideia não vale mais." : "O preço já chegou ao alvo: esta ideia não vale mais."}</p>
          : <>{!i.confirmed && <p className="aic-cf" data-testid="ai-unconfirmed">Ainda sem confirmação. Espere a vela fechar além do gatilho: pavio não vale.</p>}{latest && <button type="button" className={`btn ${i.side === "long" ? "tt-long" : "tt-short"}`} data-testid="ai-use" onClick={() => onUse({ side: i.side, type: "market", price: null, stop: i.stop, target: i.target, leverage: i.leverage, key: `chart:${r.symbol}:${r.createdAt}` })}>{i.confirmed ? "Usar no formulário" : "Deixar pronto no formulário"}</button>}</>}
      </div>}
      {t >= end && ht && <div className="aic-hist" data-tone={ht.tone} data-testid="ai-history"><b>Teste no histórico</b><Markdown text={ht.text} /></div>}
      {t >= end && !i && <div className="ai-wait" data-testid="ai-wait"><b>Agora é melhor aguardar.</b><p className="mt">{r.wait}</p></div>}
      {t >= end && <div className="aic-text" data-testid="ai-text">{r.sections.filter((_, k) => t >= end + k * 420).map((s) => <section key={s.title}><h3>{s.title}</h3><Markdown text={s.text} /></section>)}</div>}
      {t >= full && m.view !== null && <div className="aic-view" data-testid="ai-view"><h3>Parecer da IA</h3>{m.view ? <><Markdown text={m.view.text} /><p className="src">Escrito por {m.view.by}</p></> : <p className="aic-think">Escrevendo<span className="ai-dots" /></p>}</div>}
      {t >= full && <p className="src">Análise das {new Date(r.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} com velas da Bybit. Segue o Método TRADEON. É uma leitura técnica, não uma recomendação; nada é enviado sem você confirmar.{!drawn && same && latest && <> <button type="button" className="aic-lk" onClick={() => ai.show(r)} data-testid="ai-show">Mostrar no gráfico</button></>}</p>}
    </div>
  );
}

export function ChartAiPanel({ ai, symbol, base, price, onUse }: { ai: ChartAi; symbol: string; base: string; price: number | null; onUse: (p: Prefill) => void }) {
  const log = useRef<HTMLDivElement>(null); const lastRead = [...ai.msgs].reverse().find((m) => m.k === "read")?.id;
  useEffect(() => { const el = log.current; if (!el) return; const read = ai.msgs.at(-1)?.k === "read"; let stop = false;
    // acompanha os passos até o resultado aparecer; aí para no começo dele, para ler de cima para baixo
    const go = () => { if (stop || el.scrollHeight <= el.clientHeight + 4) return; const res = read ? [...el.querySelectorAll<HTMLElement>(".aic-read")].at(-1)?.querySelector<HTMLElement>(".ai-card,.ai-wait") : null; if (res) { stop = true; el.scrollTop += res.getBoundingClientRect().top - el.getBoundingClientRect().top - 12; } else el.scrollTop = el.scrollHeight; }; go(); if (!read) return; const i = setInterval(() => { go(); if (stop) clearInterval(i); }, 200); return () => clearInterval(i); }, [ai.msgs.length, ai.busy]);
  return (
    <section className="aic-log" aria-label="IA TRADEON" data-testid="ai-panel" ref={log}>
      <div className="ai-h"><span className="ai-badge">IA TRADEON</span><span className="mt">{symbol} · {TF_LABEL[ai.interval]}</span></div>
      {!ai.msgs.length && !ai.busy && <div className="aic-hi"><b>Quer que eu analise este gráfico?</b><p className="mt">Eu leio do diário ao 15m, marco a estrutura, a liquidez e os FVGs nas velas, desenho a ideia de trade com stop e alvo e explico cada parte. Se não houver trade bom, digo para aguardar.</p></div>}
      <div aria-live="polite" className="aic-msgs">
        {ai.msgs.map((m) => m.k === "user" ? <p key={m.id} className="aic-u">{m.text}</p> : m.k === "read" ? <ReadMsg key={m.id} m={m} latest={m.id === lastRead} price={price} onUse={onUse} ai={ai} />
          : m.k === "text" ? <div key={m.id} className="aic-a" data-testid="ai-answer"><Markdown text={m.text} />{m.by && <p className="src" data-testid="ai-by">Respondido por {m.by}{m.switched ? (m.by === "TRADEON" ? " direto da leitura, porque as IAs estavam sem limite" : ", porque a escolhida estava sem limite") : ""}</p>}</div> : <p key={m.id} className="note warn" role="alert">{m.text}{m.plan && <> <a href="/assinatura">Ver planos</a></>}</p>)}
        {ai.busy && <p className="aic-think" role="status">{ai.busy === "read" ? `Buscando as velas de ${base}` : "Pensando"}<span className="ai-dots" /></p>}
      </div>
    </section>
  );
}
