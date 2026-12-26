"use client";
import { useEffect, useState } from "react";

interface Pos { symbol: string; side: "long" | "short"; size: number; entry: number; mark: number | null; pnl: number | null; leverage: number | null }
interface Acc { id: string; name: string; demo: boolean; testnet: boolean; auto: boolean; trading: boolean; maxRisk: number; equity?: number | null; positions?: Pos[]; error?: string }
type Map = Record<string, Acc[]>;
// uma consulta só para a página inteira, dividida entre as linhas da tabela
let last: { key: string; at: number; p: Promise<Map | null> } | null = null;
const load = (ids: string[]) => { const key = ids.join(); if (!last || last.key !== key || Date.now() - last.at > 30_000) last = { key, at: Date.now(), p: fetch("/api/admin/users/contas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) }).then(async (r) => (r.ok ? ((await r.json()).accounts as Map) : null)).catch(() => null) }; return last.p; };
const usd = (n: number) => `${n < 0 ? "−" : ""}US$ ${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, px = (n: number) => n.toLocaleString("pt-BR", { maximumSignificantDigits: 6 });

/** Conta do usuário na lista do admin: calls automáticas, capital e trades abertos. */
export function UserAccounts({ id, ids }: { id: string; ids: string[] }) {
  const [m, setM] = useState<Map | null | undefined>(undefined); const key = ids.join();
  useEffect(() => { let on = true; void load(key.split(",")).then((x) => { if (on) setM(x); }); return () => { on = false; }; }, [key]);
  if (m === undefined) return <span className="src">Carregando…</span>; if (m === null) return <span className="src">Não foi possível carregar.</span>;
  const a = m[id] ?? []; if (!a.length) return <span className="src">Sem corretora conectada</span>;
  return (<div className="ua">{a.map((x) => <div key={x.id} className="ua-c" data-testid="ua-acc"><div className="ua-t"><b>{x.name}{x.testnet ? " (testnet)" : ""}</b><span className={`bd ${x.auto ? "" : "v"}`} data-testid="ua-auto">{x.auto ? "Calls automáticas ligadas" : "Calls automáticas desligadas"}</span></div>
    {x.error ? <span className="src">{x.error}</span> : <><span>Capital <b className="num">{x.equity === null || x.equity === undefined ? "—" : usd(x.equity)}</b></span>
      {x.positions?.length ? <ul>{x.positions.map((p) => <li key={p.symbol + p.side}><b>{p.symbol.replace("USDT", "")}</b> {p.side === "long" ? "Long" : "Short"}{p.leverage ? ` ${p.leverage}x` : ""} · entrada {px(p.entry)}{p.pnl !== null && <b className={`num ${p.pnl < 0 ? "dn" : "up"}`}> {usd(p.pnl)}</b>}</li>)}</ul> : <span className="src">Nenhum trade aberto</span>}</>}</div>)}</div>);
}
