"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { canPcApp, inPcApp } from "@/lib/desktop";

type Ask = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: string }> };
/** Convite para colocar o app na tela inicial. Some para quem já abre pelo ícone. No Android, quando o navegador permite, instala com um toque. */
export function InstallCard({ guide = false }: { guide?: boolean }) {
  const [show, setShow] = useState(false), [ask, setAsk] = useState<Ask | null>(null), [ok, setOk] = useState(false), [pc, setPc] = useState(false);
  useEffect(() => {
    const dentro = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true || inPcApp(navigator.userAgent); setShow(!dentro); setPc(canPcApp(navigator.userAgent));
    const f = (e: Event) => { e.preventDefault(); setAsk(e as Ask); }, g = () => setOk(true); window.addEventListener("beforeinstallprompt", f); window.addEventListener("appinstalled", g); return () => { window.removeEventListener("beforeinstallprompt", f); window.removeEventListener("appinstalled", g); };
  }, []);
  if (show && pc) return (<section className="card in-c" data-testid="install-card"><i className="gh-ic"><Icon name="monitor" size={20} /></i><div><b>TRADEON para PC</b><p className="mt">O mesmo app em janela própria, com avisos do Windows.</p></div><Link className="btn" href="/baixar" data-testid="install-pc">Baixar</Link></section>);
  if (!show || (guide && !ask && !ok)) return null;
  const go = async () => { if (!ask) return; await ask.prompt(); const r = await ask.userChoice; setAsk(null); if (r.outcome === "accepted") setOk(true); };
  return (<section className="card in-c" data-testid="install-card"><i className="gh-ic"><Icon name="monitor" size={20} /></i><div><b>{ok ? "Pronto, o TRADEON está no seu aparelho" : "Coloque o TRADEON na tela inicial"}</b><p className="mt">{ok ? "Abra pelo ícone novo." : "Abre em tela cheia, como um app, e recebe avisos no celular."}</p></div>
    {!ok && (ask ? <button type="button" className="btn" onClick={go} data-testid="install-go">Instalar agora</button> : <Link className="btn" href="/aprender/guia/instalar">Ver como</Link>)}</section>);
}
