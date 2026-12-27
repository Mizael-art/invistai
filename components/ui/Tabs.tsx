"use client";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
/** Abas simples. O conteúdo vem pronto do servidor; aqui só se escolhe qual aparece. */
export function Tabs({ label, items, testid }: { label: string; testid?: string; items: { id: string; name: string; n?: number; body: ReactNode }[] }) {
  const [on, setOn] = useState(items[0]?.id); const box = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); const i = (items.findIndex((x) => x.id === on) + d + items.length) % items.length; setOn(items[i].id); (box.current?.children[i] as HTMLElement | undefined)?.focus(); };
  return (<section className="tbx" data-testid={testid}><div className="tbx-l" role="tablist" aria-label={label} ref={box} onKeyDown={move}>{items.map((x) => <button key={x.id} type="button" role="tab" id={`t-${x.id}`} aria-controls={`p-${x.id}`} aria-selected={x.id === on} tabIndex={x.id === on ? 0 : -1} className={x.id === on ? "on" : ""} onClick={() => setOn(x.id)} data-testid={`tab-${x.id}`}>{x.name}{x.n ? <i>{x.n}</i> : null}</button>)}</div>
    {items.map((x) => <div key={x.id} role="tabpanel" id={`p-${x.id}`} aria-labelledby={`t-${x.id}`} hidden={x.id !== on} className="tbx-p">{x.body}</div>)}</section>);
}
