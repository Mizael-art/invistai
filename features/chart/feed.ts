"use client";
import type { DataLoader, KLineData } from "klinecharts";
import type { Candle } from "@/lib/futures/market";
import { heikin } from "@/lib/chart/indicators";
import { isSec, ivOf, srcOf, type Iv } from "@/lib/chart/intervals";
import { autoBox, transform, type XType } from "@/lib/chart/types";

const WS_URL = process.env.NEXT_PUBLIC_BYBIT_WS ?? "wss://stream.bybit.com/v5/public/linear";
const PAGE = 1000;
export type Status = "loading" | "live" | "delayed" | "error" | "empty";
export const toK = (x: Candle): KLineData => ({ timestamp: x.t, open: x.o, high: x.h, low: x.l, close: x.c, volume: x.v });
export const toC = (x: KLineData): Candle => ({ t: x.timestamp, o: x.open, h: x.high, l: x.low, c: x.close, v: x.volume ?? 0 });
/** Junta duas listas pela hora; a segunda manda quando a vela é a mesma. */
export function merge(a: Candle[], b: Candle[]): Candle[] { if (!a.length || !b.length) return a.length ? a : b; const m = new Map(a.map((x) => [x.t, x])); for (const x of b) m.set(x.t, x); return [...m.values()].sort((x, y) => x.t - y.t); }

/** Velas do gráfico: histórico por páginas, vela ao vivo e replay.
 *  No replay a biblioteca só recebe velas até `cut`; as seguintes nem chegam ao desenho nem aos indicadores. */
export class Feed {
  /** multiplica o preço da fonte (Nasdaq: o QQQ levado para a escala do índice) */ mul = 1; raw: Candle[] = []; cut: number | null = null; ha = false; x: XType | null = null; /** tamanho do bloco escolhido; 0 = automático */ size = 0; box = 0; /** velas grandes de tempos montados: última vela pequena de cada pedaço */ private parts = new Map<number, Candle>(); private sent = 0; onStatus: (s: Status) => void = () => {}; onLast: (c: Candle | null) => void = () => {};
  private sym = ""; private iv: Iv = "60"; private token = 0; private past = false; private push: ((k: KLineData) => void) | null = null; private ws: WebSocket | null = null; private timers = new Set<ReturnType<typeof setTimeout>>(); private poll: ReturnType<typeof setInterval> | null = null; private at = 0; private late: ReturnType<typeof setTimeout> | null = null; private more: Promise<boolean> | null = null; private reset: () => void = () => {};
  /** Troca de ativo ou tempo: tudo o que estava a caminho é descartado. */
  use(sym: string, iv: Iv, reset: () => void) { this.token++; this.sym = sym; this.iv = iv; this.raw = []; this.cut = null; this.past = false; this.more = null; this.parts.clear(); this.reset = reset; this.stopLive(); }
  dispose() { this.token++; this.push = null; this.stopLive(); }
  view(): Candle[] { const d = this.cut === null ? this.raw : this.raw.slice(0, this.upTo(this.cut)); if (this.x) { this.box = this.size || autoBox(this.raw.slice(0, 1000)); return transform(this.x, this.cut === null ? d.slice(0, -1) : d, this.box); } return this.ha ? heikin(d) : d; }
  private upTo(t: number) { let a = 0, b = this.raw.length; while (a < b) { const m = (a + b) >> 1; if (this.raw[m].t <= t) a = m + 1; else b = m; } return a; }
  private async page(end?: number, limit = PAGE): Promise<Candle[]> { if (isSec(this.iv)) { if (end) return []; const r = await fetch(`/api/futures/trades?symbol=${this.sym}`); if (!r.ok) throw new Error("unavailable"); return this.build(((await r.json()) as { trades: [number, number, number, number][] }).trades.map(([t, p, q, b]) => [t, p * this.mul, q, b])); } const q = new URLSearchParams({ symbol: this.sym, interval: this.iv, limit: String(limit), ...(end ? { end: String(end) } : {}) }); const r = await fetch(`/api/futures/kline?${q}`); if (!r.ok) throw new Error("unavailable"); return ((await r.json()) as { candles: Candle[] }).candles.map((c) => this.grow(c)); }
  private grow(c: Candle): Candle { const k = this.mul; return k === 1 ? c : { t: c.t, o: c.o * k, h: c.h * k, l: c.l * k, c: c.c * k, v: c.v }; }

  /** Monta velas de segundos com negócios [hora, preço, quantidade, 1 compra/0 venda]. Segundo sem negócio repete o fechamento. */
  private build(tr: [number, number, number, number][]): Candle[] { const { ms } = ivOf(this.iv), out: Candle[] = []; for (const [t, p, q] of tr) { const k = Math.floor(t / ms) * ms; let l = out[out.length - 1]; if (l && k < l.t) continue; while (l && k > l.t + ms && out.length < 5000) { l = { t: l.t + ms, o: l.c, h: l.c, l: l.c, c: l.c, v: 0 }; out.push(l); } if (!l || k > l.t) out.push({ t: k, o: p, h: p, l: p, c: p, v: q }); else { l.h = Math.max(l.h, p); l.l = Math.min(l.l, p); l.c = p; l.v += q; } } return out; }
  loader: DataLoader = {
    getBars: async ({ type, callback }) => {
      const tk = this.token;
      if (type === "backward" || !this.sym) { callback([], false); return; }
      try {
        if (type === "init") {
          if (!this.raw.length) { this.onStatus("loading"); const d = await this.page(); if (tk !== this.token) return; this.raw = merge(d, this.raw); }
          if (this.x && this.raw.length && this.raw.length < 3000 && !this.past) for (let k = 0; k < 2; k++) { const more = (await this.page(this.raw[0].t - 1).catch(() => [])).filter((q) => q.t < this.raw[0].t); if (tk !== this.token) return; if (!more.length) break; this.raw = [...more, ...this.raw]; }
          const v = this.view(); this.sent = v.length; callback(v.map(toK), { forward: v.length > 0 && !this.x && !isSec(this.iv), backward: false }); this.onLast((this.x ? this.current() : v.at(-1)) ?? null); if (!this.raw.length) this.onStatus("empty"); else if (this.cut === null) this.live(); else this.onStatus("live"); return;
        }
        const first = this.raw[0]?.t; if (first === undefined) { callback([], false); return; }
        const d = (await this.page(first - 1)).filter((x) => x.t < first); if (tk !== this.token || this.raw[0]?.t !== first) return;
        this.raw = [...d, ...this.raw]; callback((this.ha ? heikin(d) : d).map(toK), { forward: d.length > 0, backward: false });
      } catch { if (tk !== this.token) return; callback([], false); if (type === "init") this.onStatus("error"); }
    },
    subscribeBar: ({ callback }) => { this.push = callback; }, unsubscribeBar: () => { this.push = null; },
  };

  // ---------- ao vivo ----------
  private stopLive() { this.ws?.close(); this.ws = null; for (const t of this.timers) clearTimeout(t); this.timers.clear(); if (this.poll) clearInterval(this.poll); this.poll = null; if (this.late) clearTimeout(this.late); this.late = null; }
  private wait(f: () => void, ms: number) { const t = setTimeout(() => { this.timers.delete(t); f(); }, ms); this.timers.add(t); }
  private live() {
    if (this.ws || this.poll) { this.onStatus(this.ws?.readyState === 1 ? "live" : "delayed"); return; } const tk = this.token, src = srcOf(this.iv), topic = src === "t" ? `publicTrade.${this.sym}` : `kline.${src ?? this.iv}.${this.sym}`; let tries = 0, first = true;
    const polling = () => { if (this.poll || tk !== this.token) return; this.onStatus("delayed"); this.poll = setInterval(() => { void this.catchUp(tk); }, 5000); };
    const open = () => {
      if (tk !== this.token) return; let ws: WebSocket; try { ws = new WebSocket(WS_URL); } catch { polling(); return; } this.ws = ws; let ping: ReturnType<typeof setInterval> | undefined;
      this.wait(() => { if (ws.readyState === 0) ws.close(); }, 8000);
      ws.onopen = () => { if (tk !== this.token) { ws.close(); return; } if (this.poll) clearInterval(this.poll); this.poll = null; ws.send(JSON.stringify({ op: "subscribe", args: [topic] })); ping = setInterval(() => { if (ws.readyState === 1) ws.send('{"op":"ping"}'); if (this.at && Date.now() - this.at > 45_000) ws.close(); }, 20_000); if (this.cut === null) this.onStatus("live"); if (!first) void this.catchUp(tk); first = false; };
      ws.onmessage = (e) => { if (tk !== this.token) return; tries = 0; this.at = Date.now(); let m: { topic?: string; data?: { start: number; open: string; high: string; low: string; close: string; volume: string; T: number; p: string; v: string }[] }; try { m = JSON.parse(String(e.data)); } catch { return; } if (m.topic !== topic) return; if (src === "t") { for (const k of m.data ?? []) this.trade(Number(k.T), +k.p * this.mul, +k.v); return; } for (const k of m.data ?? []) this[src ? "piece" : "bar"](this.grow({ t: Number(k.start), o: +k.open, h: +k.high, l: +k.low, c: +k.close, v: +k.volume })); };
      ws.onclose = () => { clearInterval(ping); if (tk !== this.token) return; this.ws = null; this.at = 0; if (++tries >= 2) polling(); else if (this.cut === null) this.onStatus("delayed"); this.wait(open, Math.min(30_000, 1000 * 2 ** Math.min(tries, 5))); };
      ws.onerror = () => ws.close();
    };
    open();
  }
  private async catchUp(tk: number) { try { const last = this.raw.at(-1)?.t ?? 0, need = Math.min(PAGE, Math.max(10, Math.ceil((Date.now() - last) / ivOf(this.iv).ms) + 3)), d = await this.page(undefined, need); if (tk !== this.token || this.past || !d.length) return; if (this.raw.length && d[0].t > (this.raw.at(-1)?.t ?? 0)) this.raw = d; else this.raw = merge(this.raw, d); const fresh = d.filter((x) => x.t > last).length; if (this.cut !== null) return; if (fresh > 1) this.reset(); else this.emit(); } catch { /* tenta de novo na próxima volta */ } }
  private trade(t: number, p: number, q: number) { if (![t, p, q].every(Number.isFinite)) return; const { ms } = ivOf(this.iv), k = Math.floor(t / ms) * ms, l = this.raw.at(-1); if (!l || k < l.t) return; if (k === l.t) this.bar({ ...l, h: Math.max(l.h, p), l: Math.min(l.l, p), c: p, v: l.v + q }); else { let z = l; while (z.t + ms < k) { z = { t: z.t + ms, o: z.c, h: z.c, l: z.c, c: z.c, v: 0 }; this.bar(z); } this.bar({ t: k, o: p, h: p, l: p, c: p, v: q }); } }
  /** Vela pequena de um tempo montado (45m, 8h): atualiza a vela grande. */
  private piece(x: Candle) { const { ms } = ivOf(this.iv), k = Math.floor(x.t / ms) * ms, l = this.raw.at(-1); if (!l) return; if (k > l.t) this.parts.clear(); const was = this.parts.get(x.t); this.parts.set(x.t, x); if (k > l.t) this.bar({ ...x, t: k }); else if (k === l.t) this.bar({ ...l, h: Math.max(l.h, x.h), l: Math.min(l.l, x.l), c: x.c, v: l.v + (was ? x.v - was.v : 0) }); }
  private bar(x: Candle) { if (this.past || ![x.t, x.o, x.h, x.l, x.c].every(Number.isFinite)) return; const last = this.raw.at(-1); if (!last || x.t < last.t) return; const novo = x.t > last.t; if (novo) { this.emit(); this.raw.push(x); this.emit(); } else { this.raw[this.raw.length - 1] = x; if (!this.late) this.late = setTimeout(() => { this.late = null; this.emit(); }, 250); } }
  private emit() { if (this.cut !== null) return; if (this.x) { this.flow(); const q = this.raw.at(-1); if (q) this.onLast(q); return; } const x = this.lastView(); if (x) { this.push?.(toK(x)); this.onLast(x); } }
  /** Renko e parecidos: entrega só os blocos novos; se algum anterior mudou, recomeça. */
  private flow() { const v = this.view(); if (v.length < this.sent) { this.reset(); return; } for (let i = Math.max(0, this.sent - 1); i < v.length; i++) this.push?.(toK(v[i])); this.sent = v.length; }
  private lastView(): Candle | null { return this.view().at(-1) ?? null; }

  // ---------- replay ----------
  /** Começa o replay em `t`. Se a data for antiga, busca as velas em volta dela. Devolve a vela em que parou. */
  async startReplay(t: number): Promise<number | null> {
    const tk = this.token; const { ms } = ivOf(this.iv);
    if (!this.raw.length || t < this.raw[0].t) { const d = await this.page(Math.min(Date.now(), t + 400 * ms)).catch(() => [] as Candle[]); if (tk !== this.token || !d.length) return null; this.raw = d; this.past = true; this.more = null; }
    const i = Math.max(1, Math.min(this.upTo(t), this.raw.length - 1)); this.cut = this.raw[i - 1].t; this.reset(); return this.cut;
  }
  /** Mais velas à frente, quando o replay começou longe do presente. */
  private ahead(): Promise<boolean> {
    return (this.more ??= (async () => { const tk = this.token, last = this.raw.at(-1)!.t; let d: Candle[] = []; try { d = (await this.page(Math.min(Date.now(), last + 900 * ivOf(this.iv).ms))).filter((x) => x.t > last); } catch { return false; } finally { this.more = null; } if (tk !== this.token) return false; this.raw = [...this.raw, ...d]; return d.length > 0; })());
  }
  async step(): Promise<Candle | null> {
    if (this.cut === null) return null; const tk = this.token; let i = this.upTo(this.cut);
    if (this.past && this.raw.length - i < 200) { const p = this.ahead(); if (i >= this.raw.length) { await p; if (tk !== this.token || this.cut === null) return null; i = this.upTo(this.cut); } }
    const x = this.raw[i]; if (!x) return null; this.cut = x.t; if (this.x) { this.flow(); this.onLast(x); return x; } const v = this.lastView()!; this.push?.(toK(v)); this.onLast(v); return x;
  }
  back(): Candle | null { if (this.cut === null) return null; const i = this.upTo(this.cut) - 2; if (i < 1) return null; this.cut = this.raw[i].t; this.reset(); return this.raw[i]; }
  current(): Candle | null { return this.cut === null ? this.raw.at(-1) ?? null : this.raw[this.upTo(this.cut) - 1] ?? null; }
  /** Volta para o preço de agora. */
  stopReplay() { this.cut = null; if (this.past) { this.past = false; this.raw = []; } this.reset(); }
}
