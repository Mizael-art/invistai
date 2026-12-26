"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
/** Atualiza a tela a cada minuto, só enquanto ela está visível. */
export function AutoRefresh() {
  const r = useRouter();
  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === "visible") r.refresh(); }, 6e4); return () => clearInterval(t); }, [r]);
  return null;
}
