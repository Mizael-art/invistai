"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/** Primeiros passos (aparece até o usuário fechar): guia, conta demo, 2FA e avisos no celular. */
export function FirstSteps() {
  const [show, setShow] = useState(false);
  useEffect(() => { try { setShow(localStorage.getItem("iv:first-steps") !== "done"); } catch { setShow(true); } }, []);
  if (!show) return null;
  const done = () => { try { localStorage.setItem("iv:first-steps", "done"); } catch { /* sem armazenamento */ } setShow(false); };
  return (<section className="card fs" aria-labelledby="fs-h" data-testid="first-steps">
    <div className="row sp"><h2 id="fs-h">Primeiros passos</h2><button className="ic" aria-label="Fechar primeiros passos" onClick={done}>×</button></div>
    <ol className="fs-list">
      <li><Link href="/aprender/guia/comecar"><b>Veja o guia de 2 minutos</b><span>O que é cada parte do app, com prints.</span></Link></li>
      <li><Link href="/aprender/guia/demo"><b>Crie a conta demo</b><span>Treine com saldo fictício e preços reais.</span></Link></li>
      <li><Link href="/aprender/guia/avisos"><b>Ative os avisos no celular</b><span>Ordem executada, alvo, stop e alertas de preço.</span></Link></li>
      <li><Link href="/perfil#seguranca"><b>Proteja a conta (2FA)</b><span>Obrigatório antes de operar na conta real.</span></Link></li>
    </ol>
  </section>);
}
