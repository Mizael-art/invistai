"use client";
import { useState, type ReactNode } from "react";

/** Abas iguais nas páginas da IA 24h, da Claude e do Bot. */
export function DeskTabs({ tabs }: { tabs: { id: string; label: string; body: ReactNode }[] }) {
  const [tab, setTab] = useState(tabs[0].id), on = tabs.find((t) => t.id === tab) ?? tabs[0];
  return (<><div className="row sp a24-bar"><div className="seg bot-tabs" role="tablist" aria-label="Trades">{tabs.map((t) => <button key={t.id} id={`dt-${t.id}`} role="tab" type="button" aria-selected={on.id === t.id} aria-controls="dt-body" className={on.id === t.id ? "on" : ""} onClick={() => setTab(t.id)} data-testid={`dt-${t.id}`}>{t.label}</button>)}</div></div>
    <div role="tabpanel" id="dt-body" aria-labelledby={`dt-${on.id}`}>{on.body}</div></>);
}
