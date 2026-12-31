"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Markdown } from "@/features/ai/Markdown";
import { tellCredits } from "@/features/credits/CreditsPill";
import { read } from "@/features/chart/market";
import type { ChartApi } from "@/features/chart/ProChart";
import { near, Read } from "@/features/pc/AiRead";
import { ivOf } from "@/lib/chart/intervals";
import { fromRead } from "@/lib/chart/marks";
import type { MarketId } from "@/lib/cfd/markets";
import { COST } from "@/lib/plans";
import { TF_LABEL, type ChartRead } from "@/lib/trading/chartRead";
type Res = { read?: ChartRead; view?: { text: string; by?: string } | null; err?: string; plan?: boolean };
const post = (b: object) => fetch("/api/trading/chart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
/** Análise da IA no gráfico de CFD/Forex: a leitura vem do servidor, o mouse da IA desenha e o resultado abre por cima do gráfico. */
export function useCfdAi(api: ChartApi | null, mk: MarketId) {
  const [busy, setBusy] = useState<"read" | "draw" | null>(null), [res, setRes] = useState<Res | null>(null), ref = useRef(api), alive = useRef(true), lock = useRef(false); ref.current = api; useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const run = async () => {
    const a = ref.current; if (!a || lock.current) return; lock.current = true; setRes(null); setBusy("read");
    try {
      const interval = near(a.iv), r = await post({ symbol: mk, interval }).catch(() => null), j = (await r?.json().catch(() => null)) as { read?: ChartRead; ticket?: string; credits?: { left: number } } | null; if (!alive.current) return; if (j?.credits) tellCredits(j.credits.left);
      if (!r?.ok || !j?.read) { setRes({ err: r?.status === 401 ? "Entre na sua conta para usar a IA." : r?.status === 402 ? "Seus créditos de IA acabaram por agora." : r?.status === 422 ? "Este mercado ainda tem poucas velas neste tempo. Tente outro." : r?.status === 429 ? "Muitas análises seguidas. Espere um minuto." : "Não consegui analisar agora. Tente de novo.", plan: r?.status === 402 }); return; }
      const d = j.read, view = post({ symbol: mk, interval, comment: true, asOf: d.asOf, ...(j.ticket ? { ticket: j.ticket } : {}) }).then((x) => x.json() as Promise<{ answer?: string; by?: string }>).catch(() => null);
      const now = ref.current ?? a; setBusy("draw"); now.clear("ai"); await now.play(fromRead(d, ivOf(now.iv).ms), read<{ anim?: boolean }>("tdc:ai", {}).anim === false); if (!alive.current) return; setRes({ read: d }); setBusy(null);
      const v = await view; if (alive.current) setRes((o) => (o?.read === d ? { ...o, view: v?.answer ? { text: v.answer, by: v.by } : null } : o));
    } finally { lock.current = false; if (alive.current) setBusy(null); }
  };
  return { busy, res, run, ready: !!api, close: () => setRes(null), clear: () => { ref.current?.clear("ai"); setRes(null); } };
}
export type CfdAi = ReturnType<typeof useCfdAi>;
export function AiResult({ ai }: { ai: CfdAi }) {
  const { busy, res } = ai; if (busy === "read") return <p className="nq-aiw" role="status"><i aria-hidden="true" />Lendo o gráfico…</p>; if (!res) return null;
  return <section className="nq-air" aria-label="Análise da IA" aria-live="polite" data-testid="cfd-ai-res"><header><Icon name="sparkle" size={16} /><b>Análise da IA</b>{res.read && <small>{TF_LABEL[res.read.interval]}</small>}<button type="button" onClick={ai.close} aria-label="Fechar análise">✕</button></header>
    {res.err ? <p role="alert">{res.err}{res.plan && <> <Link href="/assinatura">Ver planos</Link></>}</p> : res.read && <>{!res.read.idea && <p><b>Agora é melhor aguardar.</b> {res.read.wait}</p>}<Read r={res.read} />{res.view === undefined ? <p className="lb-n">Escrevendo o parecer…</p> : res.view && <div className="nq-aiv"><b>Parecer da IA</b><Markdown text={res.view.text} />{res.view.by && <small>Escrito por {res.view.by}</small>}</div>}<button type="button" className="nq-aic" onClick={ai.clear}>Apagar os desenhos da IA</button><small className="nq-aik">Esta análise usou {COST.analysis} créditos de IA.</small></>}</section>;
}
