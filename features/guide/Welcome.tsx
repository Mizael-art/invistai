"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/Icon";
import { LogoMark } from "@/components/ui/Logo";

/** Abre a apresentação de novo (botão do Aprender). */
export const TOUR_EVENT = "iv:tour";
const STEPS: { img: string; title: string; text: string; list?: string[] }[] = [
  { img: "inicio", title: "Esta é a sua tela inicial", text: "Aqui ficam o seu saldo e os atalhos. A barra de baixo leva a Mercados, IA, Operar e Ativos. O resto está nos três risquinhos, no alto." },
  { img: "demo-criar", title: "Treine sem arriscar", text: "A conta demo usa preços reais e dinheiro fictício. Dá para abrir trades e ligar robôs como se fosse de verdade. É grátis." },
  { img: "ia-chat", title: "Converse com a IA", text: "Toque no círculo verde e peça com as suas palavras:", list: ["Como está o Bitcoin agora?", "Quero um trade para hoje", "Monte um robô para mim"] },
  { img: "robos-vitrine", title: "Robôs e métodos prontos", text: "Os robôs compram e vendem sozinhos, com stop obrigatório. Bot TRADEON, Claude e IA 24h têm contas simuladas que você pode acompanhar." },
  { img: "operar-ordem", title: "Antes de usar dinheiro real", text: "Comece pela demo, use sempre o stop e não coloque o que não pode perder. Nenhuma IA, call ou robô acerta sempre." },
];
const HIDE = ["/termos", "/privacidade", "/certificado"];
/** Boas-vindas: pergunta se a pessoa já conhece o app. "Sim" pula; "Não" mostra 5 telas curtas. Uma vez por conta. */
export function Welcome({ auto, name }: { auto: boolean; name: string | null }) {
  const path = usePathname(), router = useRouter(), [open, setOpen] = useState(false), [i, setI] = useState(-1), box = useRef<HTMLDivElement>(null), asked = useRef(false);
  useEffect(() => { if (auto && !asked.current && !HIDE.some((h) => path.startsWith(h))) { asked.current = true; setI(-1); setOpen(true); } }, [auto, path]);
  useEffect(() => { const h = () => { setI(0); setOpen(true); }; window.addEventListener(TOUR_EVENT, h); return () => window.removeEventListener(TOUR_EVENT, h); }, []);
  const end = useCallback((tour: "pulou" | "viu") => { setOpen(false); if (auto) void fetch("/api/profile/tour", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tour }), keepalive: true }).catch(() => {}); }, [auto]);
  useEffect(() => { if (!open) return; const de = document.activeElement as HTMLElement | null, fim = i === STEPS.length - 1; box.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") end(fim ? "viu" : "pulou"); if (e.key !== "Tab" || !box.current) return; const l = [...box.current.querySelectorAll<HTMLElement>("button,a[href]")], a = document.activeElement; if (!l.length) return; if (e.shiftKey && (a === l[0] || a === box.current)) { e.preventDefault(); l[l.length - 1].focus(); } else if (!e.shiftKey && a === l[l.length - 1]) { e.preventDefault(); l[0].focus(); } };
    document.addEventListener("keydown", k); return () => { document.removeEventListener("keydown", k); if (de?.isConnected) de.focus({ preventScroll: true }); }; }, [open, i, end]);
  if (!open || typeof document === "undefined") return null; const s = i < 0 ? null : STEPS[i], last = i === STEPS.length - 1, first = name?.trim().split(/\s+/)[0];
  return createPortal(<div className="modal-bg wz-bg"><div ref={box} className="wz" role="dialog" aria-modal="true" aria-labelledby="wz-h" tabIndex={-1} data-testid="welcome">
    {!s ? <div className="wz-q"><span className="wz-logo lg" aria-hidden="true"><LogoMark size={40} /></span><h2 id="wz-h">{first ? `Boas-vindas, ${first}!` : "Boas-vindas!"}</h2><p>Você já conhece o TRADEON?</p>
        <button type="button" className="btn" onClick={() => setI(0)} data-testid="wl-show">Não, me mostre como funciona</button><button type="button" className="btn s" onClick={() => end("pulou")} data-testid="wl-skip">Sim, pular o tutorial</button><small>Leva cerca de 1 minuto. Depois ele fica em Aprender.</small></div>
      : <><div className="wz-img"><img key={s.img} src={`/aprender/${s.img}.webp`} alt="" /></div>
        <div className="wz-b"><h2 id="wz-h" aria-live="polite">{s.title}</h2><p>{s.text}</p>{s.list && <ul>{s.list.map((x) => <li key={x}>{x}</li>)}</ul>}
          <div className="wz-dots" role="img" aria-label={`Passo ${i + 1} de ${STEPS.length}`}>{STEPS.map((x, k) => <i key={x.img} className={k === i ? "on" : ""} />)}</div>
          {last ? <><button type="button" className="btn" onClick={() => { end("viu"); router.push("/corretora"); }} data-testid="wl-demo">Criar minha conta demo</button><div className="wz-n"><button type="button" className="btn s" onClick={() => setI(i - 1)}>Voltar</button><Link className="btn s" href="/aprender" onClick={() => end("viu")} data-testid="wl-guides">Ver os guias</Link></div></>
            : <div className="wz-n"><button type="button" className="btn s" onClick={() => setI(i - 1)}>Voltar</button><button type="button" className="btn" onClick={() => setI(i + 1)} data-testid="wl-next">Próximo</button></div>}
          </div><button type="button" className="wz-x" onClick={() => end(last ? "viu" : "pulou")} data-testid="wl-close">{last ? "Fechar" : "Pular"}</button></>}
  </div></div>, document.body);
}
/** Botão do Aprender para rever a apresentação. */
export function TourButton() { return <button type="button" className="card in-c cr-l tour-b" onClick={() => window.dispatchEvent(new Event(TOUR_EVENT))} data-testid="tour-again"><span className="gh-ic"><Icon name="sparkle" size={20} /></span><div><b>Conheça o TRADEON em 1 minuto</b><p className="mt">A apresentação rápida do app, em 5 telas.</p></div></button>; }
