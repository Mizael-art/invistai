"use client";
import Link from "next/link";
import { COST } from "@/lib/plans";
import { useEffect, useState } from "react";
import { CreditCoin } from "./Coin";

/** Avisa o cabeçalho quando os créditos mudam (chat, gráfico, Oportunidades, Reset Coin). */
export const tellCredits = (left: number) => window.dispatchEvent(new CustomEvent("iv:credits", { detail: left }));
/** Créditos de IA disponíveis agora, sempre à vista no cabeçalho. Abre a explicação. */
export function CreditsPill({ left }: { left: number }) {
  const [v, setV] = useState(left); useEffect(() => { setV(left); }, [left]);
  useEffect(() => { const h = (e: Event) => setV((e as CustomEvent<number>).detail); window.addEventListener("iv:credits", h); return () => window.removeEventListener("iv:credits", h); }, []);
  return <Link href="/aprender/creditos" className={`cr-pill${v < COST.message ? " off" : ""}`} aria-label={`${v} créditos de IA. Ver como funcionam`} data-testid="credits-pill"><CreditCoin /><span className="num">{v}</span></Link>;
}
