"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Coin } from "@/components/ui/Coin";
import { Icon } from "@/components/ui/Icon";
import { PhotoEdit } from "@/features/profile/PhotoEdit";
import { roomErr, tier, TIERS } from "@/lib/community";

/** Pessoas da comunidade: foto com moldura da patente, selo do plano, perfil, busca e ranking. Resultado sempre em %, nunca em dinheiro. */
export interface Card { /** código interno da pessoa (link, busca e @) */ nick: string; /** nome do perfil, o que aparece na tela */ name?: string; photo: number | null; days: number; plan: string; staff: boolean; /** dono do app: título próprio, fora da contagem de patentes */ founder?: boolean }
type Res = { pct: number; n: number } | null; export type Friend = "ok" | "in" | "out" | null; interface Profile extends Card { me: boolean; friend: Friend; private: boolean; open: boolean; since: string; bio: string; results: Record<"real" | "demo", { d7: Res; d30: Res; all: Res }> | null }
type Rank = { soon?: boolean; top: (Card & { pos: number; pct: number; n: number })[]; me: { pos: number; pct: number; n: number } | null }; type Best = (Card & { pos: number; pct: number; symbol: string; side: "long" | "short"; at: string })[];
export const post = async (b: object): Promise<{ ok: boolean; id?: unknown; error?: string }> => { try { const r = await fetch("/api/comunidade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); return { ...j, ok: r.ok }; } catch { return { ok: false }; } };
export const get = async <T,>(q = ""): Promise<T | null> => { try { const r = await fetch(`/api/comunidade${q}`, { cache: "no-store" }); return r.ok ? ((await r.json()) as T) : null; } catch { return null; } };
export const nameOf = (p: Pick<Card, "nick" | "name">) => p.name || p.nick;
const letters = (n: string) => (n.trim().split(/\s+/).filter((x) => /[A-Za-zÀ-ú0-9]/.test(x)).map((x) => x.replace(/[^A-Za-zÀ-ú0-9]/g, "")[0]).slice(0, 2).join("") || "#").toUpperCase();
export const hue = (n: string) => [...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const pct = (v: number) => `${Number(v) > 0 ? "+" : ""}${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`, tone = (v: number) => (Number(v) > 0 ? "up" : Number(v) < 0 ? "dn" : ""), trades = (n: number) => `${n} ${n === 1 ? "trade" : "trades"}`, dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;
export function Ava({ p, size = 34 }: { p: Pick<Card, "nick" | "name" | "photo" | "days" | "founder">; size?: number }) {
  const t = tier(p.days); return (<span className={`pv ${p.founder ? "fd" : `l${t.level}`}`} style={{ "--s": `${size}px`, "--h": hue(p.nick) } as CSSProperties} aria-hidden="true">{p.photo ? <img src={`/api/comunidade/foto?n=${encodeURIComponent(p.nick)}&v=${p.photo}`} alt="" width={size} height={size} loading="lazy" /> : <b>{letters(nameOf(p))}</b>}</span>);
}
export const Plan = ({ p }: { p: Pick<Card, "plan" | "staff" | "founder"> }) => <span className={`pl ${p.founder ? "fd" : p.staff ? "eq" : p.plan}`}>{p.founder ? "Fundador" : p.staff ? "Equipe" : p.plan === "max" ? "MAX" : p.plan === "pro" ? "PRO" : "FREE"}</span>;

const F_TXT = { ok: "Amigos", out: "Pedido enviado", in: "Aceitar amizade", no: "Adicionar amigo" } as const;
/** Adicionar, aceitar ou desfazer amizade. Desfazer pede um segundo toque. */
export function FriendButton({ nick, state, onDone, small }: { nick: string; state: Friend; onDone: (s: Friend) => void; small?: boolean }) {
  const [busy, setBusy] = useState(false), [sure, setSure] = useState(false), [err, setErr] = useState<string | null>(null), on = state === "ok" || state === "out";
  async function go(act: "add" | "remove") { setBusy(true); setErr(null); const r = await post({ do: "friend", nick, act }); setBusy(false); setSure(false); if (r.ok) onDone((r.id as Friend) ?? null); else setErr(roomErr(r.error)); }
  return (<><button type="button" className={`btn${on ? " s" : ""}${small ? " sm" : ""}`} disabled={busy} onClick={() => (on ? (sure ? void go("remove") : setSure(true)) : void go("add"))} onBlur={() => setSure(false)} data-testid="fr-bt">{sure ? (state === "ok" ? "Desfazer amizade?" : "Cancelar pedido?") : F_TXT[state ?? "no"]}</button>{err && <p className="src" role="alert">{err}</p>}</>);
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), close = useRef(onClose); close.current = onClose;
  useEffect(() => { const prev = document.activeElement as HTMLElement | null; box.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); }; document.addEventListener("keydown", k); return () => { document.removeEventListener("keydown", k); prev?.focus?.(); }; }, []);
  return createPortal(<div className="modal-bg tbs-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}><div className="tbs pf-s" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box} data-testid="pf-sheet"><header><h2>{title}</h2><button type="button" className="ic" aria-label="Fechar" onClick={onClose}><Icon name="close" size={18} /></button></header>{children}</div></div>, document.body);
}
export function ProfileSheet({ nick, onClose, onChange }: { nick: string; onClose: () => void; onChange?: () => void }) {
  const [p, setP] = useState<Profile | null>(null), [bad, setBad] = useState(false), [src, setSrc] = useState<"real" | "demo">("real"), [edit, setEdit] = useState(false), [bio, setBio] = useState(""), [closed, setClosed] = useState(false), [msg, setMsg] = useState<string | null>(null), [busy, setBusy] = useState(false), [rep, setRep] = useState(false);
  const load = useCallback(async () => { const j = await get<Profile>(`?profile=${encodeURIComponent(nick)}`); if (!j) { setBad(true); return; } setP(j); setBio(j.bio); setClosed(j.private); if (j.results && !j.results.real.all && j.results.demo.all) setSrc("demo"); }, [nick]);
  useEffect(() => { void load(); }, [load]);
  async function save(e: FormEvent) { e.preventDefault(); setBusy(true); const r = await post({ do: "profile", bio, closed }); setBusy(false); setMsg(r.ok ? "Perfil salvo." : roomErr(r.error)); if (r.ok) { setEdit(false); await load(); onChange?.(); } }
  const t = p ? tier(p.days) : null, r = p?.results?.[src];
  return (<Sheet title={p?.me ? "Meu perfil" : "Perfil"} onClose={onClose}>{bad ? <p className="note" role="alert">Não foi possível abrir este perfil.</p> : !p || !t ? <div className="sk" style={{ height: 240, borderRadius: 18 }} /> : <>
    <div className="pf-top"><Ava p={p} size={92} /><div><h3>{nameOf(p)}<Plan p={p} /></h3><p className={p.founder ? "pf-t fd" : "pf-t"}>{p.founder ? "Criador do TRADEON" : <>{t.name}<span>nível {t.level} de {TIERS.length}</span></>}</p><p className="src">{p.founder ? "Acima de todas as patentes" : `${dias(p.days)} de TRADEON`} · @{p.nick} · desde {new Date(p.since).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</p></div></div>
    {!p.me && <div className="row pf-a"><FriendButton nick={p.nick} state={p.friend} onDone={(friend) => { setP({ ...p, friend }); onChange?.(); }} /></div>}{p.bio && !edit && <p className="pf-bio">{p.bio}</p>}{p.me && !p.founder && t.next && <div className="pf-nx"><div><i style={{ width: `${Math.max(4, t.next.pct)}%` }} /></div><span>{t.next.left === 1 ? "Falta 1 dia" : `Faltam ${t.next.left} dias`} para {t.next.name}. Conta cada dia que você abre o app.</span></div>}
    {!p.open ? <p className="pf-lock"><Icon name="lock" size={20} />Perfil fechado. O resultado não aparece.</p> : <><div className="pf-seg" role="group" aria-label="Conta">{(["real", "demo"] as const).map((k) => <button key={k} type="button" aria-pressed={src === k} className={src === k ? "on" : ""} onClick={() => setSrc(k)}>{k === "real" ? "Conta real" : "Conta demo"}</button>)}</div>
      <div className="pf-r" data-testid="pf-res">{([["d7", "7 dias"], ["d30", "30 dias"], ["all", "Total"]] as const).map(([k, l]) => <div key={k}><span>{l}</span>{r?.[k] ? <><b className={`num ${tone(r[k]!.pct)}`}>{pct(r[k]!.pct)}</b><small>{trades(r[k]!.n)}</small></> : <><b>—</b><small>sem trades</small></>}</div>)}</div><p className="src">Calculado pelo TRADEON com o histórico da corretora, quando a pessoa abre o app. Resultado passado não garante o próximo.</p></>}
    {p.me && !edit && <div className="row pf-a"><button type="button" className="btn" onClick={() => { setEdit(true); setMsg(null); }} data-testid="pf-edit">Editar perfil</button></div>}
    {p.me && edit && <form className="pf-e" onSubmit={save}><PhotoEdit has={!!p.photo} onDone={() => { void load(); onChange?.(); }} /><p className="src">O nome é o do seu <Link href="/perfil" className="lnk">Perfil</Link>. Mude lá e ele muda aqui.</p>
      <label className="cm-f"><span>Sobre você (até 160 letras)</span><textarea rows={2} maxLength={160} value={bio} onChange={(e) => setBio(e.target.value)} data-testid="pf-bio" /></label><label className="cm-ok"><input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} data-testid="pf-priv" /> Perfil fechado: sai da busca e do ranking e esconde meu resultado</label><div className="row pf-a"><button className="btn" disabled={busy} data-testid="pf-save">Salvar</button><button type="button" className="btn s" onClick={() => setEdit(false)}>Cancelar</button></div></form>}
    {!p.me && (rep ? <div className="row pf-a">{([["golpe", "Golpe"], ["ofensa", "Ofensa"], ["spam", "Propaganda"], ["outro", "Outro"]] as const).map(([k, l]) => <button key={k} type="button" className="btn s sm" onClick={async () => { const x = await post({ do: "report_person", nick: p.nick, reason: k }); setRep(false); setMsg(x.ok ? "Denúncia enviada. Obrigado." : roomErr(x.error)); }}>{l}</button>)}</div> : <button type="button" className="lnk pf-rep" onClick={() => setRep(true)}>Denunciar perfil</button>)}{msg && <p className="src" role="status">{msg}</p>}</>}
  </Sheet>);
}
type Fr = { list: (Card & { me: boolean; closed: boolean; pct: number | null; n: number | null })[]; in: Card[]; out: Card[] };
/** Amigos: pedidos, comparação do resultado em % e busca de gente nova. */
export function Friends({ onOpen, version }: { onOpen: (n: string) => void; version: number }) {
  const [src, setSrc] = useState<"real" | "demo">("real"), [d, setD] = useState("7"), [f, setF] = useState<Fr | null>(null), [bad, setBad] = useState(false), [n, setN] = useState(0);
  useEffect(() => { let on = true; void get<Fr>(`?friends=${src}&days=${d}`).then((j) => { if (on) { if (j) setF(j); setBad(!j); } }); return () => { on = false; }; }, [src, d, n, version]);
  const seg = <T extends string>(v: T, set: (x: T) => void, l: readonly (readonly [T, string])[], label: string) => <div className="pf-seg" role="group" aria-label={label}>{l.map(([x, t]) => <button key={x} type="button" aria-pressed={v === x} className={v === x ? "on" : ""} onClick={() => set(x)}>{t}</button>)}</div>, again = () => setN((x) => x + 1);
  const top = Math.max(0.01, ...(f?.list ?? []).map((x) => Math.abs(Number(x.pct ?? 0))));
  return (<div className="fr" data-testid="cm-friends">
    {bad && <p className="note" role="alert">Não foi possível carregar seus amigos agora.</p>}
    {!!f?.in.length && <section aria-labelledby="fr-in"><h2 id="fr-in">Pedidos de amizade</h2><ul className="pp-l">{f.in.map((p) => <li key={p.nick} className="fr-req"><button type="button" onClick={() => onOpen(p.nick)}><Ava p={p} size={44} /><span className="cm-rt"><b>{nameOf(p)}</b><small>quer comparar resultados com você</small></span></button><div className="row"><FriendButton small nick={p.nick} state="in" onDone={again} /><button type="button" className="btn s sm" onClick={async () => { await post({ do: "friend", nick: p.nick, act: "remove" }); again(); }}>Recusar</button></div></li>)}</ul></section>}
    <section aria-labelledby="fr-l"><div className="fr-h"><h2 id="fr-l">Você e seus amigos</h2><div className="rk-f">{seg(src, setSrc, [["real", "Conta real"], ["demo", "Demo"]] as const, "Conta")}{seg(d, setD, [["7", "7 dias"], ["30", "30 dias"], ["all", "Tudo"]] as const, "Período")}</div></div>
      {!f && !bad && <div className="sk" style={{ height: 160, borderRadius: 18 }} />}
      {f && <ol className="fr-l">{f.list.map((x) => <li key={x.nick} className={x.me ? "me" : ""}><button type="button" onClick={() => onOpen(x.nick)}><Ava p={x} size={44} /><span className="cm-rt"><b>{x.me ? "Você" : nameOf(x)}</b><small>{x.closed ? "Perfil fechado" : x.pct === null ? "Sem trades no período" : trades(x.n ?? 0)}</small></span><span className="fr-bar" aria-hidden="true">{x.pct !== null && <i className={tone(x.pct)} style={{ width: `${Math.max(3, (Math.abs(Number(x.pct)) / top) * 100)}%` }} />}</span><b className={`num ${x.pct === null ? "" : tone(x.pct)}`}>{x.pct === null ? "—" : pct(x.pct)}</b></button></li>)}</ol>}
      {f && f.list.length < 2 && <p className="mt fr-e">Você ainda não tem amigos aqui. Busque pelo nome abaixo e mande um pedido. A comparação aparece quando a pessoa aceitar.</p>}
      {!!f?.out.length && <p className="src">Esperando resposta: {f.out.map((p, i) => <span key={p.nick}>{i > 0 && ", "}<button type="button" className="lnk" onClick={() => onOpen(p.nick)}>{nameOf(p)}</button></span>)}</p>}
      <p className="src">Só porcentagem, nunca dinheiro. Resultado passado não garante o próximo.</p></section>
    <section aria-labelledby="fr-s"><h2 id="fr-s">Encontrar pessoas</h2><Search onOpen={onOpen} /></section></div>);
}
export function Search({ onOpen }: { onOpen: (n: string) => void }) {
  const [q, setQ] = useState(""), [l, setL] = useState<(Card & { bio: string })[] | null>(null);
  useEffect(() => { let on = true; const t = setTimeout(() => { void get<(Card & { bio: string })[]>(`?search=${encodeURIComponent(q)}`).then((j) => { if (on) setL(j ?? []); }); }, 250); return () => { on = false; clearTimeout(t); }; }, [q]);
  return (<div className="pp" data-testid="cm-people"><label className="pp-s"><Icon name="search" size={18} /><span className="sr">Buscar pessoa</span><input value={q} maxLength={20} placeholder="Buscar pelo nome" autoCapitalize="none" onChange={(e) => setQ(e.target.value)} data-testid="cm-search" /></label>
    {!l ? <div className="sk" style={{ height: 200, borderRadius: 18 }} /> : l.length ? <ul className="pp-l">{l.map((p) => <li key={p.nick}><button type="button" onClick={() => onOpen(p.nick)}><Ava p={p} size={48} /><span className="cm-rt"><b>{nameOf(p)}</b><small>{p.bio || (p.founder ? "Criador do TRADEON" : `${tier(p.days).name}, ${dias(p.days)}`)}</small></span><Plan p={p} /></button></li>)}</ul> : <p className="mt cm-none">Ninguém com esse nome. Perfis fechados não aparecem na busca.</p>}</div>);
}
const Soon = ({ mini }: { mini?: boolean }) => <div className={`rk-soon${mini ? " mini" : ""}`} data-testid="rk-soon"><span aria-hidden="true"><Icon name="trophy" size={mini ? 22 : 30} /></span><b>Em breve</b><p>O ranking abre quando houver traders suficientes para comparar. Seus trades já contam desde agora.</p>{mini ? <Link href="/comunidade?v=amigos" className="btn s">Comparar com amigos</Link> : null}</div>;
/** Ranking de pessoas e de trades. `mini` = versão da lateral do Início. */
export function Ranking({ onOpen, mini = false }: { onOpen: (n: string) => void; mini?: boolean }) {
  const [k, setK] = useState<"p" | "t">("p"), [src, setSrc] = useState<"real" | "demo">("real"), [d, setD] = useState("7"), [r, setR] = useState<Rank | null>(null), [b, setB] = useState<Best | null>(null), [bad, setBad] = useState(false);
  useEffect(() => { let on = true; setBad(false); const q = `?rank=${src}&days=${d}`; if (k === "p") { setR(null); void get<Rank>(q).then((j) => { if (on) { if (j) setR(j); else setBad(true); } }); } else { setB(null); void get<Best>(`${q}&best=1`).then((j) => { if (on) { if (j) setB(j); else setBad(true); } }); } return () => { on = false; }; }, [k, src, d]);
  const seg = <T extends string>(v: T, set: (x: T) => void, l: readonly (readonly [T, string])[], label: string) => <div className="pf-seg" role="group" aria-label={label}>{l.map(([x, t]) => <button key={x} type="button" aria-pressed={v === x} className={v === x ? "on" : ""} onClick={() => set(x)} data-testid={`rk-${x}`}>{t}</button>)}</div>;
  if (r?.soon) return <Soon mini={mini} />;
  const rows = k === "p" ? r?.top : b, max = mini ? 7 : 50;
  return (<div className={`rk${mini ? " mini" : ""}`} data-testid="cm-rank"><div className="rk-f">{seg(k, setK, [["p", "Traders"], ["t", "Melhores trades"]] as const, "O que ver")}{seg(src, setSrc, [["real", "Conta real"], ["demo", "Demo"]] as const, "Conta")}{seg(d, setD, [["1", "Hoje"], ["7", "7 dias"], ["30", "30 dias"], ["all", "Tudo"]] as const, "Período")}</div>
    {k === "p" && r && <p className="rk-me">{r.me ? <>Você está em <b>{r.me.pos}º</b> com <b className={`num ${tone(r.me.pct)}`}>{pct(r.me.pct)}</b></> : "Você entra com 3 trades fechados no período."}</p>}{bad && <p className="note" role="alert">Não foi possível carregar o ranking agora.</p>}{!rows && !bad && <div className="sk" style={{ height: 220, borderRadius: 18 }} />}
    {rows && (rows.length ? <ol className="rk-l">{rows.slice(0, max).map((x) => { const t = "symbol" in x ? x : null; return (<li key={`${x.pos}${x.nick}`}><button type="button" onClick={() => onOpen(x.nick)} aria-label={`${x.pos}º, ${nameOf(x)}, ${pct(x.pct)}`}><i className={x.pos < 4 ? `m${x.pos}` : ""}>{x.pos}</i><Ava p={x} size={mini ? 38 : 44} /><span className="cm-rt"><b>{nameOf(x)}</b><small>{t ? <><Coin symbol={t.symbol} size={16} />{t.symbol.replace(/USDT$/, "")} {t.side === "long" ? "Long" : "Short"}</> : `${tier(x.days).name}, ${trades("n" in x ? x.n : 0)}`}</small></span>{!mini && <Plan p={x} />}<b className={`num ${tone(x.pct)}`}>{pct(x.pct)}</b></button></li>); })}</ol> : <p className="mt cm-none">Ainda não há {k === "p" ? "traders" : "trades com lucro"} neste período{src === "real" ? ". Veja também a conta demo" : ""}.</p>)}
    {!mini && <p className="src">{k === "p" ? "Resultado em % da conta, somando os dias com trade fechado. Só entram perfis abertos com 3 trades ou mais." : "Lucro de cada trade em % da conta de quem fez."} Contas abaixo de US$ 50 não entram. Resultado passado não garante o próximo, e copiar o primeiro do ranking não é estratégia.</p>}</div>);
}
/** Ranking na lateral do Início. Quem ainda não tem conta vê o convite. */
export function HomeRank({ joined }: { joined: boolean }) {
  const [who, setWho] = useState<string | null>(null);
  return (<section className="card hr" aria-labelledby="hr-h"><div className="row sp"><h2 id="hr-h"><Icon name="trophy" size={19} />Ranking</h2><Link href="/comunidade" className="lnk">{joined ? "Comunidade" : "Entrar"}</Link></div>
    {joined ? <Ranking mini onOpen={setWho} /> : <div className="hr-in"><p>Crie sua conta, converse com outros traders e compare seus resultados em % com amigos. O ranking geral abre em breve.</p><Link href="/comunidade" className="btn">Entrar na comunidade</Link></div>}{who && <ProfileSheet nick={who} onClose={() => setWho(null)} />}</section>);
}
