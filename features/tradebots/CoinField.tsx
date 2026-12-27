"use client";
import { useCallback, useEffect, useState } from "react";
import { Coin } from "@/components/ui/Coin";
import { MarketPicker } from "@/features/terminal/MarketPicker";
import type { Instrument, Ticker } from "@/lib/futures/market";
/** Escolha da moeda pela mesma lista do Operar: busca, favoritas, maiores altas e quedas, novas. */
export function CoinField({ value, onChange, disabled, label = "Contrato" }: { value: string; onChange: (s: string) => void; disabled?: boolean; label?: string }) {
  const [open, setOpen] = useState(false), [ins, setIns] = useState<Instrument[]>([]), [tk, setTk] = useState<Map<string, Ticker>>(new Map()), close = useCallback(() => setOpen(false), []);
  useEffect(() => { if (!open || ins.length) return; void fetch("/api/futures/instruments").then((r) => (r.ok ? r.json() : null)).then((j) => j?.instruments && setIns((j.instruments as Instrument[]).filter((i) => i.quote === "USDT" && i.settle === "USDT" && i.contractType === "LinearPerpetual"))).catch(() => {}); void fetch("/api/futures/tickers").then((r) => (r.ok ? r.json() : null)).then((j) => j?.tickers && setTk(new Map((j.tickers as Ticker[]).map((t) => [t.symbol, t])))).catch(() => {}); }, [open, ins.length]);
  return (<><button type="button" className="cf-b" disabled={disabled} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${label}: ${value}`} data-testid="cf-open"><Coin symbol={value.replace("USDT", "")} size={24} /><b>{value.replace("USDT", "")}</b><span className="mt">USDT</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>
    {open && <div className="cf-w" onKeyDown={(e) => { if (e.key === "Escape") e.stopPropagation(); }}><div className="tt-scrim" onClick={close} /><MarketPicker instruments={ins} tickers={tk} current={value} onPick={(s) => { onChange(s); close(); }} onClose={close} /></div>}</>);
}
