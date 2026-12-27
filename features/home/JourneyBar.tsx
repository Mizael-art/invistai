"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
interface Step { t: string; ok: boolean; href: string; todo?: string }
const K = "iv:journey";
/** Faixa com os 5 passos. Some quando a pessoa fecha; terminou tudo, não aparece mais. */
export function JourneyBar({ steps }: { steps: Step[] }) {
  const [show, setShow] = useState(false); const n = steps.filter((s) => s.ok).length, next = steps.findIndex((s) => !s.ok);
  useEffect(() => { try { setShow(localStorage.getItem(K) !== "done"); } catch { setShow(true); } }, []);
  if (!show || next < 0) return null;
  return (<section className="jy" aria-label="Sua jornada" data-testid="journey"><div className="jy-h"><b>Sua jornada</b><span>{n} de {steps.length}</span></div>
    <ol>{steps.map((s, i) => <li key={s.t} className={s.ok ? "ok" : i === next ? "now" : ""}><Link href={s.href} aria-current={i === next ? "step" : undefined}><i>{s.ok ? <Icon name="check" size={18} /> : i + 1}</i><span><b>{s.t}</b><small>{s.ok ? "Concluído" : s.todo}</small></span>{i === next && <em className="jy-go">Fazer</em>}</Link></li>)}</ol>
    <button type="button" className="ic sm" aria-label="Fechar sua jornada" onClick={() => { try { localStorage.setItem(K, "done"); } catch { /* sem armazenamento */ } setShow(false); }}><Icon name="close" size={16} /></button></section>);
}
