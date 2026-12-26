"use client";
import { useEffect, useRef, useState } from "react";
import { applyBook, parseTicker, type Book, type Candle, type IntervalKey, type Ticker } from "@/lib/futures/market";

/** Dados ao vivo de FUTUROS da Bybit direto no navegador (WebSocket público, sem chave).
 *  - reconecta com espera crescente (1s → 30s) e re-assina os tópicos;
 *  - ping a cada 20s; sem mensagem há 15s = "atrasado" e a conexão é refeita;
 *  - se o WebSocket não abrir, cai para consultas periódicas ao servidor (/api/futures/*), marcadas como "atraso ~2s". */
export type Feed = "connecting" | "live" | "stale" | "polling" | "down";
export interface Trade { t: number; p: number; q: number; side: "Buy" | "Sell" }
export interface Stream { feed: Feed; ticker: Ticker | null; book: Book | null; last: Candle | null; trades: Trade[]; lastMsgAt: number }
const WS_URL = process.env.NEXT_PUBLIC_BYBIT_WS ?? "wss://stream.bybit.com/v5/public/linear";

export function useStream(symbol: string, interval: IntervalKey): Stream {
  const [s, setS] = useState<Stream>({ feed: "connecting", ticker: null, book: null, last: null, trades: [], lastMsgAt: 0 });
  const tick = useRef<Record<string, unknown>>({}); const bids = useRef(new Map<number, number>()); const asks = useRef(new Map<number, number>());
  useEffect(() => {
    let ws: WebSocket | null = null, closed = false, tries = 0, wsOk = false;
    let ping: ReturnType<typeof setInterval> | undefined, watch: ReturnType<typeof setInterval> | undefined, retry: ReturnType<typeof setTimeout> | undefined, poll: ReturnType<typeof setInterval> | undefined;
    let lastAt = 0, openedAt = 0, pend = false; const trades: Trade[] = [];
    tick.current = {}; bids.current.clear(); asks.current.clear();
    setS({ feed: "connecting", ticker: null, book: null, last: null, trades: [], lastMsgAt: 0 });
    const emit = (patch: Partial<Stream>) => setS((p) => ({ ...p, ...patch }));
    const flushBook = () => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false;
      const b = [...bids.current.entries()].map(([p, q]) => ({ p, q })).sort((x, y) => y.p - x.p).slice(0, 50);
      const a = [...asks.current.entries()].map(([p, q]) => ({ p, q })).sort((x, y) => x.p - y.p).slice(0, 50);
      emit({ book: { symbol, bids: b, asks: a, ts: Date.now(), u: 0 } }); }); };
    const startPoll = () => { if (poll || closed) return; emit({ feed: "polling" });
      const go = async () => { try {
        const [t, b, k] = await Promise.all([fetch(`/api/futures/tickers`).then((r) => r.json()), fetch(`/api/futures/orderbook?symbol=${symbol}`).then((r) => r.json()), fetch(`/api/futures/kline?symbol=${symbol}&interval=${interval}&limit=2`).then((r) => r.json())]);
        const tk = (t.tickers as Ticker[] | undefined)?.find((x) => x.symbol === symbol) ?? null; const c = (k.candles as Candle[] | undefined)?.at(-1) ?? null;
        lastAt = Date.now(); emit({ feed: "polling", ticker: tk, book: b.bids ? (b as Book) : null, last: c, lastMsgAt: lastAt });
      } catch { emit({ feed: "down" }); } };
      go(); poll = setInterval(go, 2500); };
    const connect = () => {
      if (closed) return; try { ws = new WebSocket(WS_URL); } catch { startPoll(); return; }
      const openTimer = setTimeout(() => { if (ws && ws.readyState !== 1) { ws.close(); } }, 8000);
      ws.onopen = () => { clearTimeout(openTimer); wsOk = true; openedAt = Date.now(); if (poll) { clearInterval(poll); poll = undefined; }
        ws!.send(JSON.stringify({ op: "subscribe", args: [`tickers.${symbol}`, `orderbook.50.${symbol}`, `kline.${interval}.${symbol}`, `publicTrade.${symbol}`] }));
        ping = setInterval(() => ws?.readyState === 1 && ws.send(JSON.stringify({ op: "ping" })), 20000); };
      ws.onmessage = (ev) => { tries = 0;
        let m: { topic?: string; type?: string; data?: unknown }; try { m = JSON.parse(String(ev.data)); } catch { return; }
        if (!m.topic) return; lastAt = Date.now();
        if (m.topic.startsWith("tickers.")) { tick.current = m.type === "snapshot" ? { ...(m.data as object) } : { ...tick.current, ...(m.data as object) }; emit({ feed: "live", ticker: parseTicker(tick.current), lastMsgAt: lastAt }); }
        else if (m.topic.startsWith("orderbook.")) { const d = m.data as { b: [string, string][]; a: [string, string][] };
          if (m.type === "snapshot") { bids.current.clear(); asks.current.clear(); } applyBook(bids.current, d.b ?? []); applyBook(asks.current, d.a ?? []); flushBook(); }
        else if (m.topic.startsWith("kline.")) { const k = (m.data as { start: number; open: string; high: string; low: string; close: string; volume: string }[]).at(-1);
          if (k) emit({ last: { t: Number(k.start), o: +k.open, h: +k.high, l: +k.low, c: +k.close, v: +k.volume }, lastMsgAt: lastAt }); }
        else if (m.topic.startsWith("publicTrade.")) { for (const x of m.data as { T: number; p: string; v: string; S: "Buy" | "Sell" }[]) trades.unshift({ t: x.T, p: +x.p, q: +x.v, side: x.S }); trades.length = Math.min(trades.length, 40); emit({ trades: [...trades] }); }
      };
      ws.onclose = () => { clearTimeout(openTimer); clearInterval(ping); if (closed) return; if (!poll) emit({ feed: wsOk ? "stale" : "connecting" });
        tries++; if (tries >= 2) startPoll(); retry = setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(tries, 5))); };
      ws.onerror = () => ws?.close();
    };
    connect();
    watch = setInterval(() => { const ref = Math.max(lastAt, openedAt); if (!poll && ref && Date.now() - ref > 15000) { emit({ feed: "stale" }); openedAt = Date.now(); ws?.close(); } }, 3000);
    return () => { closed = true; clearInterval(ping); clearInterval(watch); clearInterval(poll); clearTimeout(retry); ws?.close(); };
  }, [symbol, interval]);
  return s;
}
