import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { open, seal, vaultReady } from "@/lib/broker/vault";
import { DEVICE_DAYS, deviceOk, deviceToken, newSecret, otpauthUrl, verify } from "@/lib/security/totp";

/** Verificação em duas etapas (app autenticador) e histórico de ações.
 *  Regra: ações que ABREM risco na conta REAL (enviar ordem, mudar TP/SL/trailing, ligar envio, aumentar limites, criar robô real) exigem 2FA ligada
 *  e este aparelho verificado (vale 30 dias). Fechar, cancelar, parar robô e a conta demo nunca pedem (só reduzem risco ou são simulados). */
const AAD = (u: string) => `${u}:2fa`;
const ctx = async () => { const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; return sb && secret ? { sb, secret } : null; };
async function row() { const c = await ctx(); if (!c) return null; const { data } = await c.sb.rpc("tfa_get", { secret: c.secret }); const r = (Array.isArray(data) ? data[0] : data) as { secret_enc: string; enabled: boolean; last_step: number | null } | null; return r ?? null; }
export async function tfaEnabled(): Promise<boolean> { const r = await row(); return !!r?.enabled; }
export async function tfaSetup(userId: string, email: string): Promise<{ secret: string; url: string } | { error: string }> {
  const c = await ctx(); if (!c || !vaultReady()) return { error: "unavailable" }; const s = newSecret();
  const { error } = await c.sb.rpc("tfa_setup", { secret: c.secret, p_secret_enc: seal(s, AAD(userId)) }); if (error) return { error: error.message.includes("already_enabled") ? "already_enabled" : "unavailable" };
  return { secret: s, url: otpauthUrl(s, email) };
}
/** Confere o código; com `enable` liga a 2FA; com `disable` desliga. Devolve o comprovante do aparelho. */
export async function tfaCheck(userId: string, code: string, mode: "enable" | "verify" | "disable"): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const c = await ctx(); const r = await row(); if (!c || !r) return { ok: false, error: r === null ? "not_setup" : "unavailable" };
  if (mode !== "enable" && !r.enabled) return { ok: false, error: "not_enabled" };
  let s: string; try { s = open(r.secret_enc, AAD(userId)); } catch { return { ok: false, error: "unavailable" }; }
  const step = verify(s, code, r.last_step == null ? null : Number(r.last_step)); if (step == null) return { ok: false, error: "bad_code" };
  const { error } = await c.sb.rpc("tfa_mark", { secret: c.secret, p_step: step, p_enabled: mode === "disable" ? false : mode === "enable" ? true : null }); if (error) return { ok: false, error: "unavailable" };
  return { ok: true, token: deviceToken(userId) };
}
export function setDeviceCookie(res: NextResponse, token: string) { res.cookies.set("iv_2fa", token, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: DEVICE_DAYS * 86400 }); return res; }

/** Bloqueia a ação se a conta real exige 2FA e este aparelho não foi verificado. null = pode seguir. */
export async function stepUp(userId: string, account: "real" | "demo" | "testnet"): Promise<NextResponse | null> {
  if (account !== "real") return null;   // demo e testnet não movem dinheiro de verdade
  if (!(await tfaEnabled())) return NextResponse.json({ error: "2fa_setup_required", message: "Ative a verificação em duas etapas (Perfil → Segurança) para operar na conta real." }, { status: 403 });
  const tok = (await cookies()).get("iv_2fa")?.value ?? (await headers()).get("x-tradeon-2fa");
  return deviceOk(userId, tok) ? null : NextResponse.json({ error: "2fa_required", message: "Confirme o código do app autenticador neste aparelho." }, { status: 403 });
}

/** Registro no histórico de ações (nunca derruba o fluxo). */
export async function logAction(userId: string, kind: string, a: { ok?: boolean; account?: "real" | "demo" | "testnet" | null; symbol?: string | null; detail?: string | null }) {
  try {
    const c = await ctx(); if (!c) return; const ua = (await headers()).get("user-agent") ?? ""; const dev = /TRADEON|python/i.test(ua) ? "TRADEON Radar (PC)" : /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : "Navegador";
    await c.sb.rpc("log_action", { secret: c.secret, p_user: userId, p_kind: kind, p_ok: a.ok ?? true, p_account: a.account ?? null, p_symbol: a.symbol ?? null, p_detail: a.detail ?? null, p_device: dev });
  } catch { /* histórico é complementar */ }
}
export const accountOf = (c: { exchange: string; env: string } | null | undefined): "real" | "demo" | "testnet" => (c?.exchange === "demo" ? "demo" : c?.env === "testnet" ? "testnet" : "real");
