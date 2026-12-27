"use client";
import { secureFetch } from "@/features/security/secureFetch";
import { useEffect, useState } from "react";

interface Pos { symbol: string; side: "long" | "short"; size: number; entry: number; mark: number | null; pnl: number | null; leverage: number | null }
interface Acc { id: string; name: string; demo: boolean; testnet: boolean; auto: boolean; ready: boolean; trading: boolean; maxRisk: number; equity?: number | null; positions?: Pos[]; error?: string }
type Map = Record<string, Acc[]>;
// uma consulta só para a página inteira, dividida entre as linhas da tabela
let last: { key: string; at: number; p: Promise<Map | null> } | null = null;
const load = (ids: string[]) => { const key = ids.join(); if (!last || last.key !== key || Date.now() - last.at > 30_000) last = { key, at: Date.now(), p: secureFetch("/api/admin/users/contas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) }).then(async (r) => (r.ok ? ((await r.json()).accounts as Map) : null)).catch(() => null) }; return last.p; };
const usd = (n: number) => `${n < 0 ? "−" : ""}US$ ${Math.abs(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, px = (n: number) => n.toLocaleString("pt-BR", { maximumSignificantDigits: 6 });

/** Conta do usuário na lista do admin: calls automáticas, capital e trades abertos. */
export function UserAccounts({ id, ids }: { id: string; ids: string[] }) {
  const [m, setM] = useState<Map | null | undefined>(undefined); const key = ids.join();
  useEffect(() => { let on = true; void load(key.split(",")).then((x) => { if (on) setM(x); }); return () => { on = false; }; }, [key]);
  if (m === undefined) return <span className="src">Carregando…</span>; if (m === null) return <span className="src">Não foi possível carregar.</span>;
  const a = m[id] ?? []; if (!a.length) return <span className="src">Sem corretora conectada</span>;
  return (<div className="ua">{a.map((x) => <div key={x.id} className="ua-c" data-testid="ua-acc"><div className="ua-t"><b>{x.name}{x.testnet ? " (testnet)" : ""}</b><span className={`bd ${x.auto ? "" : "v"}`} data-testid="ua-auto">{x.auto ? "Calls automáticas ligadas" : "Calls automáticas desligadas"}</span></div>
    {x.error ? <span className="src">{x.error}</span> : <><span>Capital <b className="num">{x.equity === null || x.equity === undefined ? "—" : usd(x.equity)}</b></span>
      {x.positions?.length ? <ul>{x.positions.map((p) => <li key={p.symbol + p.side}><b>{p.symbol.replace("USDT", "")}</b> {p.side === "long" ? "Long" : "Short"}{p.leverage ? ` ${p.leverage}x` : ""} · entrada {px(p.entry)}{p.pnl !== null && <b className={`num ${p.pnl < 0 ? "dn" : "up"}`}> {usd(p.pnl)}</b>}</li>)}</ul> : <span className="src">Nenhum trade aberto</span>}</>}<AutoButton a={x} onDone={() => { last = null; void load(key.split(",")).then(setM); }} /></div>)}</div>);
}

const AERR: Record<string, string> = { plan_required: "Precisa do plano Max.", invalid_reason: "Já está ligado em outra conta deste usuário. Desligue lá primeiro." };
/** Na demo o admin liga direto. Na conta real ele envia o convite: quem liga é o dono do dinheiro, com a perda máxima e o código dele. */
function AutoButton({ a, onDone }: { a: Acc; onDone: () => void }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null); if (!a.ready && !a.auto) return <span className="src">Esta chave não permite negociar futuros.</span>;
  async function go() { setBusy(true); setMsg(null); const r = await secureFetch("/api/admin/users/auto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: a.id, on: !a.auto }) }).catch(() => null), j = r ? await r.json().catch(() => ({})) : {}; setBusy(false); if (!r?.ok) { setMsg(AERR[j.error] ?? "Não foi possível agora."); return; } if (j.result === "invited") setMsg("Convite enviado. Falta ele tocar em Ligar."); else onDone(); }
  return (<><button type="button" className="btn s ua-b" disabled={busy} onClick={go} data-testid="ua-btn">{a.auto ? "Desligar calls automáticas" : a.demo ? "Ligar calls automáticas na demo" : "Pedir para ele ligar"}</button>{msg && <span className="src" role="status">{msg}</span>}</>);
}
