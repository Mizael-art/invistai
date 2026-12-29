"use client";
import "./chart.css";
import dynamic from "next/dynamic";
const ProChart = dynamic(() => import("./ProChart"), { ssr: false, loading: () => <div className="gx-cover st" role="status">Abrindo o gráfico…</div> });
/** O mesmo gráfico completo, dentro da página da moeda. */
export function AssetChart({ symbol }: { symbol: string }) { return <div className="gx-embed"><ProChart store="asset" symbol={symbol} embed /></div>; }
