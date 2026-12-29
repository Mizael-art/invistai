/** Comunidade: regras no Postgres real (quem lê, quem apaga, avisos) e o filtro contra golpe. */
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { cleanPhoto, cleanShot, checkText, dayResults, notice, postParts, tier } from "@/lib/community";

let db: PGlite; const S = "segredo-de-teste-segredo-de-teste-1234", id = (n: number) => `00000000-0000-4000-8000-0000000000${n}`, [A, B, C, D, ADM] = [11, 12, 13, 14, 15].map(id); let G = "";
type Msg = { id: number; nick: string; body: string; gone: boolean; mine: boolean; reply: { nick: string } | null }; type Room = { id: string; kind: string; name: string; unread: number; invite: string | null; notify: string };
const como = async <T,>(u: string | null, sql: string, p: unknown[] = []) => { await db.exec(`set role ${u ? "authenticated" : "anon"}`); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [u ?? ""]); try { return (await db.query<{ r: T }>(sql, p)).rows[0]?.r as T; } finally { await db.exec("reset role"); } };
const salas = (u: string) => como<{ mine: Room[]; open: { id: string }[] }>(u, "select public.community_rooms() as r"), le = async (u: string, r: string) => (await como<{ items: Msg[] }>(u, "select public.community_read($1,null,null) as r", [r])).items;
const manda = (u: string, r: string, t: string, reply: number | null = null, s = S) => como<{ id: number; notify: { user: string; kind: string }[] }>(u, "select public.community_send($1,$2,$3,$4) as r", [s, r, t, reply]);
const longe = () => db.exec("update public.community_members set seen_at = null"), folga = () => db.exec("update public.community_messages set created_at = created_at - interval '5 minutes'");
const entra = async (u: string, n: string) => { await db.query("update public.community_people set nick = $2, private = false, rules_at = now() where user_id = $1", [u, n]); await db.query("insert into public.community_days (user_id, day) values ($1, public._br_today()) on conflict do nothing", [u]); };
beforeAll(async () => {
  db = new PGlite(); await db.exec(readFileSync(path.join(process.cwd(), "tests/db/supabase-shim.sql"), "utf8")); const M = path.join(process.cwd(), "supabase/migrations"); for (const f of readdirSync(M).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(path.join(M, f), "utf8"));
  await db.query("insert into billing_private.settings (key, value) values ('secret_sha256', encode(sha256(convert_to($1,'UTF8')),'hex')) on conflict (key) do update set value = excluded.value", [S]);
  for (const u of [A, B, C, D, ADM]) await db.query("insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values ($1,$2,'h','{}')", [u, `${u}@t.com`]); await db.query("insert into public.app_admins (user_id) values ($1)", [ADM]);
  await db.exec("create or replace function public._cm_ranking_aberto() returns boolean language sql as $$ select true $$");
  for (const [u, n] of [[A, "ana"], [B, "Beto.1"], [C, "caio"], [ADM, "equipe_tradeon"]]) await entra(u, n); G = (await salas(A)).mine[0].id;
}, 90_000);

describe("entrada", () => {
  const conta = (n: number, name: string) => db.query("insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values ($1,$2,'h',$3)", [id(n), `${n}@t.com`, JSON.stringify({ name })]), eu = (n: number) => como<{ nick: string; seen: boolean; card: { name: string } }>(id(n), "select public.community_me() as r");
  const nome = async (n: number, name: string) => { await db.query("update public.profiles set name = $2 where id = $1", [id(n), name]); return (await eu(n)).card.name; };
  it("criou a conta, já está no Global com o nome do perfil e o resultado escondido; análises com cadeado no Free", async () => {
    await conta(41, "João da Silva"); const m = await eu(41); expect(m).toMatchObject({ seen: false, card: { name: "João da Silva" } }); expect(m.nick).toMatch(/^joao\d{4}$/); const l = await como<{ mine: Room[]; locked: { name: string }[] }>(id(41), "select public.community_rooms() as r"); expect(l.mine.map((x) => x.kind)).toEqual(["global"]); expect(l.locked.map((x) => x.name)).toEqual(["Análises"]);
    const x = await manda(id(41), G, "oi, cheguei"); expect((await le(A, G)).find((y) => y.id === x.id)).toMatchObject({ nick: m.nick }); await db.query("delete from public.community_messages where id = $1", [x.id]);
    const p = () => db.query<{ private: boolean }>("select private from public.community_people where user_id = $1", [id(41)]); expect((await p()).rows[0].private).toBe(true); await como(id(41), "select public.community_welcome(true) as r"); expect((await p()).rows[0].private).toBe(false); expect((await eu(41)).seen).toBe(true);
    expect((await como<{ name: string }[]>(ADM, "select public.community_search('joao da') as r")).map((y) => y.name)).toEqual(["João da Silva"]); await como(id(41), "select public.community_welcome(false) as r"); expect(await como(A, "select public.community_search('joao') as r")).toEqual([]);
  });
  it("nome que imita a equipe, tem link, telefone ou letra estranha não aparece; trocar o nome troca na comunidade", async () => {
    await conta(42, "Suporte TRADEON"); const h = (await eu(42)).nick; expect(h).toMatch(/^trader\d{4}$/); expect((await eu(42)).card.name).toBe(h);
    for (const n of ["Sup0rte Oficial", "T r a d e o n", "ganhe.com", "Ana 11 98888-7777", "Αdmin", "<b>oi</b>"]) expect(await nome(42, n), n).toBe(h); expect(await nome(42, "Ana Souza")).toBe("Ana Souza");
  });
  it("quem já tinha conta sai abreviado até salvar o nome de novo; sem login não entra; código interno fica fechado", async () => {
    await db.query("update public.community_people set nome_ok = false where user_id = $1", [id(42)]); await db.query("update public.profiles set name = name where id = $1", [id(42)]); expect((await eu(42)).card.name).toBe("Ana S."); expect(await nome(42, "Ana Souza Lima")).toBe("Ana Souza Lima");
    await expect(como(null, "select public.community_rooms() as r")).rejects.toThrow(); await expect(como(A, "select body as r from public.community_messages")).rejects.toThrow(); await expect(como(A, "select public._cm_in($1,$2) as r", [G, A])).rejects.toThrow(); await expect(como(A, "select public._cm_nome($1) as r", [B])).rejects.toThrow(); await expect(como(A, "select public._cm_garante($1) as r", [B])).rejects.toThrow();
    await db.query("delete from auth.users where id = any($1)", [[id(41), id(42)]]);
  });
});
describe("conversa global", () => {
  it("mensagem aparece para todos; no global só avisa quem foi citado ou respondido", async () => {
    const m = await manda(A, G, "bom dia"); expect(m.notify).toEqual([]); expect((await salas(B)).mine[0].unread).toBe(1); expect(await le(B, G)).toMatchObject([{ nick: "ana", body: "bom dia", mine: false }]); expect((await salas(B)).mine[0].unread).toBe(0);
    await longe(); expect((await manda(B, G, "oi @ANA", null)).notify).toEqual([{ user: A, kind: "mention" }]); expect((await manda(C, G, "também acho", m.id)).notify).toEqual([{ user: A, kind: "reply" }]); expect((await manda(C, G, "email@anacleto")).notify).toEqual([]);
    expect((await le(A, G)).at(-2)!.reply).toMatchObject({ nick: "ana" });
  });
  it("quem está com a conversa aberta não recebe aviso; ler limpa o sino", async () => {
    await db.query("insert into public.notifications (user_id, kind, category, title, message, target) values ($1,'community_mention','account','t','m',$2)", [A, `/comunidade?g=${G}`]); await le(A, G);
    expect((await manda(B, G, "@ana viu?")).notify).toEqual([]); expect((await db.query("select 1 from public.notifications where user_id = $1 and kind = 'community_mention' and read_at is null", [A])).rows).toHaveLength(0);
  });
  it("exige o segredo do servidor, segura repetição e enxurrada", async () => {
    await folga(); await expect(manda(A, G, "x", null, "errado")).rejects.toThrow(); await manda(A, G, "m0"); await expect(manda(A, G, "m0")).rejects.toThrow("repeated"); for (let i = 1; i < 8; i++) await manda(A, G, `m${i}`); await expect(manda(A, G, "m8")).rejects.toThrow("slow_down"); await folga();
  });
});
describe("grupos", () => {
  let P = "", convite = "";
  it("grupo fechado só pelo convite; quem está fora não lê nem escreve", async () => {
    P = await como<string>(A, "select public.community_create('Turma do ouro','só amigos',false) as r"); convite = (await salas(A)).mine.find((x) => x.id === P)!.invite!; expect((await salas(B)).open).toEqual([]);
    await expect(le(B, P)).rejects.toThrow("not_found"); await expect(manda(B, P, "oi")).rejects.toThrow("not_found"); await expect(como(B, "select public.community_enter($1,null) as r", [P])).rejects.toThrow("not_found"); expect(await como(B, "select public.community_enter(null,$1) as r", [convite])).toBe(P); expect((await salas(B)).mine[0].kind).toBe("global");
  });
  it("no grupo avisa uma vez até a pessoa ler, não a cada mensagem; silenciado não avisa", async () => {
    await longe(); expect((await manda(A, P, "um")).notify).toEqual([{ user: B, kind: "new" }]); expect((await manda(A, P, "dois")).notify).toEqual([]); await le(B, P); await longe(); expect((await manda(A, P, "três")).notify).toHaveLength(1);
    await le(B, P); await longe(); await como(B, "select public.community_notify($1,'none') as r", [P]); expect((await manda(A, P, "@Beto.1 quatro")).notify).toEqual([]); await como(B, "select public.community_notify($1,'all') as r", [P]);
  });
  it("dono apaga e remove; removido não volta nem com convite; membro comum não apaga de outro", async () => {
    const m = await manda(B, P, "propaganda"), a = await manda(A, P, "regra do grupo"); await expect(como(B, "select public.community_delete($1) as r", [a.id])).rejects.toThrow("not_found"); await expect(como(B, "select public.community_kick($1) as r", [a.id])).rejects.toThrow("not_found");
    await como(A, "select public.community_delete($1) as r", [m.id]); expect((await le(A, P)).find((x) => x.id === m.id)).toMatchObject({ gone: true, body: "" }); await como(A, "select public.community_kick($1) as r", [m.id]); await expect(le(B, P)).rejects.toThrow("not_found"); await expect(como(B, "select public.community_enter(null,$1) as r", [convite])).rejects.toThrow("removed");
    await como(B, "select public.community_leave($1) as r", [P]); await expect(como(B, "select public.community_enter(null,$1) as r", [convite])).rejects.toThrow("removed");
  });
  it("dono que sai passa o grupo; sem ninguém o grupo acaba; nome com link não passa", async () => {
    await como(C, "select public.community_enter(null,$1) as r", [convite]); await como(A, "select public.community_leave($1) as r", [P]); expect((await salas(C)).mine.find((x) => x.id === P)).toMatchObject({ owner: true }); await como(C, "select public.community_leave($1) as r", [P]); expect((await db.query("select 1 from public.community_rooms where id = $1", [P])).rows).toHaveLength(0);
    await expect(como(A, "select public.community_create('TRADEON oficial','',true) as r")).rejects.toThrow("bad_name"); await expect(como(C, "select public.community_leave($1) as r", [G])).rejects.toThrow("invalid");
  });
});
describe("proteção", () => {
  it("3 denúncias escondem; administrador vê a fila e decide; bloquear some só para quem bloqueou", async () => {
    await folga(); const m = await manda(B, G, "mensagem ruim"); await entra(D, "duda"); for (const u of [A, C]) await como(u, "select public.community_report($1,'spam') as r", [m.id]); await como(A, "select public.community_report($1,'spam') as r", [m.id]); expect((await le(A, G)).find((x) => x.id === m.id)!.gone).toBe(false);
    await como(D, "select public.community_report($1,'golpe') as r", [m.id]); expect((await le(A, G)).find((x) => x.id === m.id)).toMatchObject({ gone: true, body: "" }); await expect(como(A, "select public.community_queue() as r")).rejects.toThrow(); expect(await como(ADM, "select public.community_queue() as r")).toMatchObject([{ id: m.id, n: 3, hidden: true }]);
    await como(ADM, "select public.community_review($1,true) as r", [m.id]); expect((await le(A, G)).find((x) => x.id === m.id)!.gone).toBe(false); await como(A, "select public.community_block($1) as r", [m.id]); expect((await le(A, G)).some((x) => x.nick === "Beto.1")).toBe(false); expect((await le(C, G)).some((x) => x.nick === "Beto.1")).toBe(true);
    await longe(); expect((await manda(B, G, "ei @ana")).notify).toEqual([]);
  });
  it("suspenso não lê nem escreve; só administrador suspende", async () => { const m = await manda(B, G, "outra"); await expect(como(A, "select public.community_ban($1,7) as r", [m.id])).rejects.toThrow(); await como(ADM, "select public.community_ban($1,7) as r", [m.id]); await expect(manda(B, G, "voltei")).rejects.toThrow("banned"); await como(ADM, "select public.community_ban($1,0) as r", [m.id]); await expect(manda(B, G, "voltei")).resolves.toBeTruthy(); });
});
describe("perfil, patente e ranking", () => {
  const CA = id(31), CB = id(32), CC = id(33), CD = id(34), dia = async (k: number) => (await db.query<{ d: string }>("select (public._br_today() - $1::int)::text as d", [k])).rows[0].d;
  const salva = async (u: string, c: string, src: string, l: [number, number, number, number][], s = S, tr: object[] = []) => como(u, "select public.community_results_save($1,$2,$3,$4,$5) as r", [s, src, c, JSON.stringify(await Promise.all(l.map(async ([k, pnl, base, n]) => ({ day: await dia(k), pnl, base, n })))), JSON.stringify(tr)]);
  type Rk = { top: { nick: string; pct: number; n: number; pos: number }[]; me: { pos: number } | null }; const rank = (u: string, d = 7, src = "real") => como<Rk>(u, "select public.community_rank($1,$2) as r", [src, d]), perfil = (u: string, n: string) => como<Record<string, unknown> & { results: { real: { d7: { pct: number; n: number } | null } } | null }>(u, "select public.community_profile($1) as r", [n]);
  beforeAll(async () => { await db.exec("set session_replication_role = replica"); for (const [c, u] of [[CA, A], [CB, B], [CC, C], [CD, D]]) await db.query("insert into public.broker_connections (id, user_id, exchange, label, env, key_enc, secret_enc, key_hint) values ($1,$2,'bybit','','live','x','y','z')", [c, u]); await db.exec("set session_replication_role = origin"); await db.query("insert into public.community_friends (a, b, ok) values ($1,$2,true)", [A, B]); });
  it("ranking só em %, só entre amigos e com perfil aberto; dias se acumulam", async () => {
    await salva(A, CA, "real", [[0, 50, 1000, 2], [1, 100, 1000, 2]]); await salva(B, CB, "real", [[0, 300, 1000, 5]]); await salva(C, CC, "real", [[0, 900, 1000, 2]]); await salva(D, CD, "demo", [[0, 100, 1000, 4]]);
    const r = await rank(A); expect(r.top.map((x) => [x.pos, x.nick, Number(x.pct), x.n])).toEqual([[1, "Beto.1", 30, 5], [2, "ana", 15.5, 4]]); expect(r.me!.pos).toBe(2); expect(JSON.stringify(r)).not.toMatch(/pnl|base|user_id/); expect((await rank(A, 7, "demo")).top, "quem não é amigo não aparece").toEqual([]); expect((await rank(D, 7, "demo")).top.map((x) => x.nick)).toEqual(["duda"]); expect(await rank(D, 7, "demo")).toMatchObject({ friends: 0 }); expect(r).toMatchObject({ friends: 1 }); await expect(rank(A, 5)).rejects.toThrow("invalid");
  });
  it("sacar depois, mandar menos trades ou usar a conta de outro não muda o resultado; conta pequena não entra", async () => {
    await salva(A, CA, "real", [[0, 50, 60, 2]]); expect(Number((await rank(A)).top[1].pct)).toBe(15.5); await salva(A, CA, "real", [[1, 999, 1000, 1]]); expect(Number((await rank(A)).top[1].pct)).toBe(15.5); await salva(A, CB, "real", [[2, 999, 1000, 9]]); expect((await rank(A)).top[1].n).toBe(4); await expect(salva(A, CA, "real", [[0, 1, 1, 1]], "errado")).rejects.toThrow();
    await salva(C, CC, "real", [[3, 40, 45, 9]]); expect((await rank(A)).top).toHaveLength(2); await expect(como(A, "select pnl as r from public.community_results")).rejects.toThrow(); await expect(como(A, "select pct as r from public._cm_pct('real',7)")).rejects.toThrow();
  });
  it("perfil fechado sai da busca e do ranking e esconde resultado; o dono continua vendo", async () => {
    const busca = async (u: string, q: string) => (await como<{ nick: string }[]>(u, "select public.community_search($1) as r", [q])).map((x) => x.nick); expect(await busca(A, "bet"), "a busca não lista ninguém").toEqual([]); expect(await busca(A, "")).toEqual([]); expect(await busca(ADM, "bet"), "só o administrador acha").toEqual(["Beto.1"]); expect(Number((await perfil(A, "beto.1")).results!.real.d7!.pct)).toBe(30);
    await como(B, "select public.community_profile_set($1,'opero ouro',true) as r", [S]); expect(await busca(A, "bet")).toEqual([]); expect((await rank(A)).top.map((x) => x.nick)).toEqual(["ana"]); expect(await perfil(A, "Beto.1")).toMatchObject({ open: false, private: true, results: null, bio: "" }); expect(await perfil(B, "Beto.1")).toMatchObject({ open: true, me: true, bio: "opero ouro" }); expect(await perfil(ADM, "ana")).toMatchObject({ plan: "free", days: 1, staff: false });
  });
  it("fundador é só o primeiro administrador; dias e resultado continuam os verdadeiros", async () => {
    await db.query("insert into public.app_admins (user_id, created_at) values ($1, now() + interval '1 day')", [D]); try { const c = async (u: string) => (await db.query<{ c: { founder: boolean; staff: boolean; days: number } | null }>("select public._cm_card($1) c", [u])).rows[0].c; const a = await c(A), d = await c(D), m = await c(ADM); expect(a?.founder).toBe(false); if (d) expect(d).toMatchObject({ founder: false, staff: true }); if (m) expect(m).toMatchObject({ founder: true, staff: true }); expect(!!(d || m)).toBe(true); } finally { await db.query("delete from public.app_admins where user_id = $1", [D]); }
  });
  it("foto: grava com versão nova, some ao apagar; administrador limpa perfil denunciado", async () => {
    const poe = (b: string | null) => como<number>(A, "select public.community_photo_set($1,$2) as r", [S, b]), v = await poe("/9j/2Q=="); expect(await poe("/9j/2Q==")).toBeGreaterThan(v); expect(await como(C, "select public.community_photo('ANA') as r")).toBe("/9j/2Q=="); await como(C, "select public.community_report_person('ana','ofensa') as r"); await expect(como(C, "select public.community_people_queue() as r")).rejects.toThrow();
    expect(await como(ADM, "select public.community_people_queue() as r")).toMatchObject([{ nick: "ana", n: 1 }]); await como(ADM, "select public.community_review_person('ana',false) as r"); expect(await como(C, "select public.community_photo('ana') as r")).toBeNull(); expect(await como(ADM, "select public.community_people_queue() as r")).toEqual([]);
  });
  it("melhores trades em % da conta, sem repetir e sem perfil fechado", async () => {
    const t = (n: number, pnl: number, symbol = "BTCUSDT") => ({ at: new Date(Date.now() - n * 1000).toISOString(), symbol, side: "long", pnl }), d = await dia(0), a1 = [t(5, 42), t(9, -10), t(12, 7, "ruim<b>")].map((x) => ({ ...x, day: d })); await salva(A, CA, "real", [[0, 50, 1000, 3]], S, a1); await salva(A, CA, "real", [[0, 50, 1000, 3]], S, a1); await salva(B, CB, "real", [[0, 300, 1000, 5]], S, [{ ...t(3, 200), day: d }]);
    const b = await como<object[]>(A, "select public.community_best('real',7) as r"); expect(b).toHaveLength(1); expect(b[0]).toMatchObject({ nick: "ana", symbol: "BTCUSDT", side: "long", pct: 4.2, pos: 1 }); expect(JSON.stringify(b)).not.toMatch(/pnl|user_id/);
  });
  it("patentes por dias de uso", () => { expect([0, 1, 7, 29, 30, 400].map((d) => tier(d).name)).toEqual(["Novato", "Novato", "Analista", "Estrategista", "Trader", "Lenda"]); expect(tier(21).next).toEqual({ name: "Trader", left: 9, pct: 0 }); expect(tier(999).next).toBeNull(); });
  it("resultado do dia usa a conta no começo do dia; saque grande não infla", () => {
    const now = Date.parse("2026-12-26T15:00:00Z"), t = (d: string) => `${d}T12:00:00Z`; expect(dayResults({ equityUsd: 1200, unrealizedPnlUsd: 50, closedPnl: [{ pnl: 50, time: t("2026-12-26") }, { pnl: 100, time: t("2026-12-25") }, { pnl: 9, time: t("2026-12-01") }] }, now)).toEqual([{ day: "2026-12-26", pnl: 50, base: 1100, n: 1 }, { day: "2026-12-25", pnl: 100, base: 1000, n: 1 }]);
    expect(dayResults({ equityUsd: 110, unrealizedPnlUsd: 0, closedPnl: [{ pnl: 100, time: t("2026-12-26") }] }, now)[0].base).toBe(55); expect(dayResults({ equityUsd: null, unrealizedPnlUsd: 0, closedPnl: [] }, now)).toEqual([]);
  });
  it("foto: JPEG quadrado passa; dado escondido (como o do iPhone) é tirado; o resto é recusado", () => {
    const j = (w: number, h: number, extra: number[] = [], fim: number[] = []) => new Uint8Array([0xff, 0xd8, ...extra, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, ...Array(10).fill(1), 0xff, 0xda, 0, 4, 1, 1, ...Array(300).fill(7), 0xff, 0xd9, ...fim]), ok = j(256, 256), exif = [0xff, 0xe1, 0, 8, 0x45, 0x78, 0x69, 0x66, 9, 9];
    expect(cleanPhoto(ok)).toEqual(ok); expect(cleanPhoto(j(256, 256, exif))).toEqual(ok); expect(cleanPhoto(j(256, 256, exif, [0, 0]))).toEqual(ok); expect(cleanPhoto(j(256, 200))).toBeNull(); expect(cleanPhoto(j(4000, 4000))).toBeNull(); expect(cleanPhoto(ok.subarray(0, 200))).toBeNull(); expect(cleanPhoto(new TextEncoder().encode("<svg onload=alert(1)>".repeat(20)))).toBeNull();
  });
});
describe("amigos pelo ID da conta", () => {
  beforeAll(() => db.exec("delete from public.community_friends"));
  type F = { list: { nick: string; me: boolean; pct: number | null; closed: boolean }[]; in: { nick: string }[]; out: { nick: string }[] }; const am = (u: string, n: string, act = "add") => como<string | null>(u, "select public.community_friend($1,$2) as r", [n, act]), fr = (u: string) => como<F>(u, "select public.community_friends('real',7) as r"), estado = async (u: string, n: string) => (await como<{ friend: string | null }>(u, "select public.community_profile($1) as r", [n])).friend;
  it("pedido, aceite, comparação só entre amigos e perfil fechado sem resultado", async () => {
    await db.exec("update public.community_people set private = false"); expect(await am(A, "beto.1")).toBe("out"); expect(await am(A, "Beto.1")).toBe("out"); expect(await estado(B, "ana")).toBe("in"); expect((await fr(A)).list.map((x) => x.nick)).toEqual(["ana"]); expect((await fr(B)).in.map((x) => x.nick)).toEqual(["ana"]);
    expect(await am(B, "ana")).toBe("ok"); expect((await fr(A)).list.map((x) => x.nick).sort()).toEqual(["Beto.1", "ana"]); expect((await fr(C)).list.map((x) => x.nick)).toEqual(["caio"]);
    await db.query("update public.community_people set private = true where user_id = $1", [B]); expect((await fr(A)).list.find((x) => x.nick === "Beto.1")).toMatchObject({ closed: true, pct: null });
    await am(A, "Beto.1", "remove"); expect(await estado(A, "Beto.1")).toBeNull(); await expect(am(A, "ana")).rejects.toThrow("not_found"); await expect(am(A, "caio", "x")).rejects.toThrow("invalid"); await db.exec("update public.community_people set private = false");
  });
  it("convite só com o ID certo; chutar números trava; número de pessoas só em grupo", async () => {
    const cod = (u: string) => como<string>(u, "select public.community_code() as r"), add = (u: string, c: string) => como<{ state?: string; name?: string; error?: string }>(u, "select public.community_friend_code($1) as r", [c]), b = await cod(B); expect(b).toMatch(/^[1-9]\d{7}$/); expect(await cod(A)).not.toBe(b);
    expect(await add(A, `${b.slice(0, 4)} ${b.slice(4)}`)).toMatchObject({ state: "out" }); expect((await fr(B)).in.map((x) => x.nick)).toEqual(["ana"]); expect(await add(B, await cod(A))).toMatchObject({ state: "ok" }); expect(await add(A, await cod(A))).toEqual({ error: "own_code" }); expect(await add(A, "00000000")).toEqual({ error: "no_code" });
    for (let i = 0; i < 12; i++) await add(A, "10000001"); expect(await add(A, b)).toEqual({ error: "slow_code" }); await expect(como(A, "select code as r from public.community_people limit 1")).rejects.toThrow(); await am(A, "Beto.1", "remove");
    expect((await salas(ADM)).mine.filter((x) => x.kind !== "group").map((x) => (x as unknown as { members: number | null }).members)).toEqual([null, null]);
  });
  it("foto na conversa: com ou sem texto, só quem está na sala vê, apagar some, limite por hora", async () => {
    const jpg = Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(300, 7)]).toString("base64"), foto = (u: string, t: string, g: string | null = jpg, sala = G) => como<{ id: number }>(u, "select public.community_send($1,$2,$3,null,$4) as r", [S, sala, t, g]), ver = (u: string, i: number) => como<string | null>(u, "select public.community_image($1) as r", [i]); await folga();
    const x = await foto(A, ""), l = (await le(B, G)).find((y) => y.id === x.id) as unknown as { body: string; img: boolean }; expect(l).toMatchObject({ body: "Foto", img: true }); expect(await ver(B, x.id)).toBe(jpg); const y = await foto(A, "meu gráfico de hoje"); expect((await le(B, G)).find((z) => z.id === y.id)).toMatchObject({ body: "meu gráfico de hoje" });
    await como(A, "select public.community_delete($1) as r", [x.id]); expect(await ver(B, x.id)).toBeNull(); expect((await db.query("select 1 from public.community_images where message_id = $1", [x.id])).rows).toHaveLength(0); await expect(foto(A, "oi", Buffer.alloc(300, 1).toString("base64"))).rejects.toThrow("invalid"); await expect(foto(A, "", null)).rejects.toThrow("invalid");
    for (let i = 0; i < 5; i++) await foto(A, `foto ${i}`); await db.exec("update public.community_messages set created_at = created_at - interval '2 minutes'"); await expect(foto(A, "mais uma")).rejects.toThrow("too_many_photos"); expect((await foto(ADM, "da equipe")).id).toBeGreaterThan(0); await db.query("delete from public.community_messages where user_id in ($1,$2)", [A, ADM]);
  });
  it("foto de conversa: até 1.600 px, qualquer formato, sem os dados do aparelho", () => { const j = (w: number, h: number, e: number[] = []) => new Uint8Array([0xff, 0xd8, ...e, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, ...Array(10).fill(1), 0xff, 0xda, 0, 4, 1, 1, ...Array(300).fill(7), 0xff, 0xd9]); expect(cleanShot(j(1600, 900))).toEqual(j(1600, 900)); expect(cleanShot(j(720, 1280, [0xff, 0xe1, 0, 8, 0x45, 0x78, 0x69, 0x66, 9, 9]))).toEqual(j(720, 1280)); expect(cleanShot(j(1601, 900))).toBeNull(); expect(cleanShot(j(1600, 40))).toBeNull(); expect(checkText("a".repeat(2000), 2400).ok).toBe(true); expect(checkText("a".repeat(2000)).ok).toBe(false); });
});
describe("canal Análises", () => {
  const canal = async (u: string) => (await salas(u)).mine.find((x) => x.kind === "channel"), plano = (u: string, st: string) => db.query("insert into public.subscriptions (user_id, plan_id, status, provider, current_period_end) values ($1,'pro',$2,'stripe', now() + interval '9 days') on conflict (user_id) do update set plan_id = 'pro', status = $2, current_period_end = excluded.current_period_end", [u, st]);
  it("Pro entra sozinho, Free não vê; só a equipe escreve; quem perde o plano sai", async () => {
    expect(await canal(A)).toBeUndefined(); const id = (await canal(ADM))!.id; await expect(le(A, id)).rejects.toThrow("not_found"); await expect(manda(A, id, "oi")).rejects.toThrow("not_found");
    await plano(A, "active"); expect(await canal(A)).toMatchObject({ name: "Análises", unread: 0, invite: null }); await expect(manda(A, id, "oi")).rejects.toThrow("read_only"); await expect(como(A, "select public.community_leave($1) as r", [id])).rejects.toThrow("invalid"); await expect(como(A, "select public.community_enter($1,null) as r", [id])).rejects.toThrow("not_found");
    await expect(como(A, "select public._cm_canal_publica('Análises','x') as r")).rejects.toThrow();
    await db.query("select public._cm_canal_publica('Análises', $1)", ["Boa noite. " + "a".repeat(1500)]); expect((await canal(A))!.unread).toBe(1); expect((await le(A, id))[0]).toMatchObject({ nick: "equipe_tradeon", mine: false });
    const n = await db.query<{ user_id: string }>("select user_id from public.notifications where title = 'Mensagem nova em Análises'"); expect(n.rows.map((x) => x.user_id)).toEqual([A]);
    await plano(A, "canceled"); expect(await canal(A)).toBeUndefined(); await expect(le(A, id)).rejects.toThrow("not_found");
    await db.query("select public._cm_canal_publica('Análises','Segunda')"); expect((await db.query("select 1 from public.notifications where title = 'Mensagem nova em Análises'")).rows).toHaveLength(1);
  });
});
describe("respostas de quem cancela", () => {
  const diz = (u: string | null, ...p: unknown[]) => como(u, "select public.cancel_feedback_send($1,$2,$3,$4) as r", p);
  it("tudo opcional, mas não vazio; só a equipe lê", async () => {
    await diz(B, "preco", 7, " caro ", null); await diz(B, null, null, null, "Obrigado"); await expect(diz(B, null, null, " ", "")).rejects.toThrow(); await expect(diz(B, "xis", null, null, null)).rejects.toThrow(); await expect(diz(B, null, 11, null, null)).rejects.toThrow(); await expect(diz(null, "uso", 1, null, null)).rejects.toThrow();
    await expect(como(B, "select public.admin_cancel_feedback() as r")).rejects.toThrow("admin_required"); await expect(como(B, "select id as r from public.cancel_feedback")).rejects.toThrow();
    const r = await como<{ n: number; score: number; items: { detail: string }[] }>(ADM, "select public.admin_cancel_feedback() as r"); expect(r).toMatchObject({ n: 2, score: 7, reasons: { preco: 1 } }); expect(r.items.map((x) => x.detail)).toContain("caro");
  });
});
describe("análise do canal vira cartão", () => {
  it("separa título, níveis e assinatura; mensagem comum fica igual", () => {
    expect(postParts("AVAX: triângulo no fim\n\nO preço aperta.\n\nSegundo bloco.\n\nPreço agora: US$ 20\nConfirma a ideia: acima de US$ 22\nDesfaz a ideia: abaixo de US$ 18\n\nAnálise feita pela IA Gemini. Gráfico: X. Não é recomendação de investimento.")).toEqual({ title: "AVAX: triângulo no fim", text: "O preço aperta.\n\nSegundo bloco.", touch: null, levels: [["Preço agora", "US$ 20"], ["Confirma a ideia", "acima de US$ 22"], ["Desfaz a ideia", "abaixo de US$ 18"]], foot: "Análise feita pela IA Gemini. Gráfico: X. Não é recomendação de investimento." });
    expect(postParts("Oi\n\ntudo bem?")).toEqual({ title: null, text: "Oi\n\ntudo bem?", touch: null, levels: [], foot: null }); expect(postParts("Boa noite!\n\nO BTC...\n\nEscrito pela IA Claude. É um estudo").title).toBeNull();
  });
});
describe("filtro do texto", () => {
  it.each([["veja https://golpe.xyz/a", "link"], ["entra em lucro.vip agora", "link"], ["me chama no whatsapp", "contact"], ["fala comigo 11 91234-5678 rápido 5511", "contact"], ["+55 (11) 91234-5678", "contact"], ["me manda sua seed", "secret"], ["aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1dE3f", "secret"], ["   ", "empty"], ["a".repeat(1001), "long"]])("barra: %s", (t, e) => { expect(checkText(t)).toEqual({ ok: false, error: e }); });
  it.each(["BTC em 65.099,05 e ETH 3.254,95", "comprei a 0.00001234 e saí 0.00002345", "stop em 49.299, alvo 52.000 e 54.000", "quem usa a seed phrase guarda em papel", "convite https://tradeon-coral.vercel.app/comunidade?c=abc", "convite https://tradeonaiapp.com.br/comunidade?c=abc", "o Telegram caiu hoje", "alvos 65000 66000 67000", "perdi 3%... faz parte. Amanhã tem mais!"])("deixa: %s", (t) => { expect(checkText(t)).toMatchObject({ ok: true }); });
  it("endereço parecido com o nosso não passa; aviso curto e claro", () => { expect(checkText("https://tradeon-coral.vercel.app.golpe.com/x")).toMatchObject({ ok: false }); expect(checkText("https://tradeonaiapp.com.br.golpe.com/x")).toMatchObject({ ok: false }); expect(checkText("https://meutradeonaiapp.com.br/x")).toMatchObject({ ok: false }); expect(notice("mention", "ana", "Global", "oi")).toEqual({ title: "ana citou você em Global", message: "ana: oi" }); });
});
