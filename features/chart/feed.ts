"use client";
import type { DataLoader, KLineData } from "klinecharts";
import type { Candle } from "@/lib/futures/market";
import { heikin } from "@/lib/chart/indicators";
import { ivOf, type Iv } from "@/lib/chart/intervals";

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
  raw: Candle[] = []; cut: number | null = null; ha = false; onStatus: (s: Status) => void = () => {}; onLast: (c: Candle | null) => void = () => {};
  private sym = ""; private iv: Iv = "60"; private token = 0; private past = false; private push: ((k: KLineData) => void) | null = null; private ws: WebSocket | null = null; private timers = new Set<ReturnType<typeof setTimeout>>(); private poll: ReturnType<typeof setInterval> | null = null; private at = 0; private late: ReturnType<typeof setTimeout> | null = null; private more: Promise<boolean> | null = null; private reset: () => void = () => {};
  /** Troca de ativo ou tempo: tudo o que estava a caminho é descartado. */
  use(sym: string, iv: Iv, reset: () => void) { this.token++; this.sym = sym; this.iv = iv; this.raw = []; this.cut = null; this.past = false; this.more = null; this.reset = reset; this.stopLive(); }
  dispose() { this.token++; this.push = null; this.stopLive(); }
  view(): Candle[] { const d = this.cut === null ? this.raw : this.raw.slice(0, this.upTo(this.cut)); return this.ha ? heikin(d) : d; }
  private upTo(t: number) { let a = 0, b = this.raw.length; while (a < b) { const m = (a + b) >> 1; if (this.raw[m].t <= t) a = m + 1; else b = m; } return a; }
  private async page(end?: number, limit = PAGE): Promise<Candle[]> { const q = new URLSearchParams({ symbol: this.sym, interval: this.iv, limit: String(limit), ...(end ? { end: String(end) } : {}) }); const r = await fetch(`/api/futures/kline?${q}`); if (!r.ok) throw new Error("unavailable"); return ((await r.json()) as { candles: Candle[] }).candles; }

  loader: DataLoader = {
    getBars: async ({ type, callback }) => {
      const tk = this.token;
      if (type === "backward" || !this.sym) { callback([], false); return; }
      try {
        if (type === "init") {
          if (!this.raw.length) { this.onStatus("loading"); const d = await this.page(); if (tk !== this.token) return; this.raw = merge(d, this.raw); }
          const v = this.view(); callback(v.map(toK), { forward: v.length > 0, backward: false }); this.onLast(v.at(-1) ?? null); if (!this.raw.length) this.onStatus("empty"); else if (this.cut === null) this.live(); else this.onStatus("live"); return;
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
    if (this.ws || this.poll) { this.onStatus(this.ws?.readyState === 1 ? "live" : "delayed"); return; } const tk = this.token; let tries = 0, first = true;
    const polling = () => { if (this.poll || tk !== this.token) return; this.onStatus("delayed"); this.poll = setInterval(() => { void this.catchUp(tk); }, 5000); };
    const open = () => {
      if (tk !== this.token) return; let ws: WebSocket; try { ws = new WebSocket(WS_URL); } catch { polling(); return; } this.ws = ws; let ping: ReturnType<typeof setInterval> | undefined;
      this.wait(() => { if (ws.readyState === 0) ws.close(); }, 8000);
      ws.onopen = () => { if (tk !== this.token) { ws.close(); return; } if (this.poll) clearInterval(this.poll); this.poll = null; ws.send(JSON.stringify({ op: "subscribe", args: [`kline.${this.iv}.${this.sym}`] })); ping = setInterval(() => { if (ws.readyState === 1) ws.send('{"op":"ping"}'); if (this.at && Date.now() - this.at > 45_000) ws.close(); }, 20_000); if (this.cut === null) this.onStatus("live"); if (!first) void this.catchUp(tk); first = false; };
      ws.onmessage = (e) => { if (tk !== this.token) return; tries = 0; this.at = Date.now(); let m: { topic?: string; data?: { start: number; open: string; high: string; low: string; close: string; volume: string }[] }; try { m = JSON.parse(String(e.data)); } catch { return; } if (m.topic !== `kline.${this.iv}.${this.sym}`) return; for (const k of m.data ?? []) this.bar({ t: Number(k.start), o: +k.open, h: +k.high, l: +k.low, c: +k.close, v: +k.volume }); };
      ws.onclose = () => { clearInterval(ping); if (tk !== this.token) return; this.ws = null; this.at = 0; if (++tries >= 2) polling(); else if (this.cut === null) this.onStatus("delayed"); this.wait(open, Math.min(30_000, 1000 * 2 ** Math.min(tries, 5))); };
      ws.onerror = () => ws.close();
    };
    open();
  }
  private async catchUp(tk: number) { try { const last = this.raw.at(-1)?.t ?? 0, need = Math.min(PAGE, Math.max(10, Math.ceil((Date.now() - last) / ivOf(this.iv).ms) + 3)), d = await this.page(undefined, need); if (tk !== this.token || this.past || !d.length) return; if (this.raw.length && d[0].t > (this.raw.at(-1)?.t ?? 0)) this.raw = d; else this.raw = merge(this.raw, d); const fresh = d.filter((x) => x.t > last).length; if (this.cut !== null) return; if (fresh > 1) this.reset(); else this.emit(); } catch { /* tenta de novo na próxima volta */ } }
  private bar(x: Candle) { if (this.past || ![x.t, x.o, x.h, x.l, x.c].every(Number.isFinite)) return; const last = this.raw.at(-1); if (!last || x.t < last.t) return; const novo = x.t > last.t; if (novo) { this.emit(); this.raw.push(x); this.emit(); } else { this.raw[this.raw.length - 1] = x; if (!this.late) this.late = setTimeout(() => { this.late = null; this.emit(); }, 250); } }
  private emit() { if (this.cut !== null) return; const x = this.lastView(); if (x) { this.push?.(toK(x)); this.onLast(x); } }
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
    const x = this.raw[i]; if (!x) return null; this.cut = x.t; const v = this.lastView()!; this.push?.(toK(v)); this.onLast(v); return x;
  }
  back(): Candle | null { if (this.cut === null) return null; const i = this.upTo(this.cut) - 2; if (i < 1) return null; this.cut = this.raw[i].t; this.reset(); return this.raw[i]; }
  current(): Candle | null { return this.cut === null ? this.raw.at(-1) ?? null : this.raw[this.upTo(this.cut) - 1] ?? null; }
  /** Volta para o preço de agora. */
  stopReplay() { this.cut = null; if (this.past) { this.past = false; this.raw = []; } this.reset(); }
}
