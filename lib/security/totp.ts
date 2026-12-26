import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** TOTP (RFC 6238, o mesmo dos apps Google Authenticator, Authy, Microsoft Authenticator): 6 dígitos a cada 30 s, HMAC-SHA1. */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function b32encode(buf: Buffer): string { let bits = 0, val = 0, out = ""; for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits > 0) out += B32[(val << (5 - bits)) & 31]; return out; }
export function b32decode(s: string): Buffer { const c = s.toUpperCase().replace(/[^A-Z2-7]/g, ""); let bits = 0, val = 0; const out: number[] = []; for (const ch of c) { val = (val << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); }
export const newSecret = () => b32encode(randomBytes(20));
export function codeAt(secret: string, step: number): string {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step)); const h = createHmac("sha1", b32decode(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15; const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]; return String(n % 1_000_000).padStart(6, "0");
}
export const stepNow = (ms = Date.now()) => Math.floor(ms / 30_000);
/** Confere o código com tolerância de ±1 passo (relógio do celular adiantado/atrasado). Devolve o passo usado (para impedir reuso) ou null. */
export function verify(secret: string, code: string, lastStep: number | null, ms = Date.now()): number | null {
  const c = code.replace(/\D/g, ""); if (c.length !== 6) return null; const now = stepNow(ms);
  for (const s of [now, now - 1, now + 1]) { if (lastStep != null && s <= lastStep) continue; const exp = codeAt(secret, s); if (timingSafeEqual(Buffer.from(exp), Buffer.from(c))) return s; }
  return null;
}
export const otpauthUrl = (secret: string, account: string) => `otpauth://totp/${encodeURIComponent(`TRADEON:${account}`)}?secret=${secret}&issuer=TRADEON&algorithm=SHA1&digits=6&period=30`;

/** Comprovante de verificação do aparelho ("lembrar este aparelho por 30 dias"): HMAC(usuário|validade). */
const key = () => { const k = process.env.BILLING_DB_SECRET || process.env.BOT_SECRET; if (!k) throw new Error("no_key"); return createHmac("sha256", k).update("tradeon-2fa-device").digest(); };
export const DEVICE_DAYS = 30;
export function deviceToken(userId: string, ms = Date.now()): string { const exp = Math.floor(ms / 1000) + DEVICE_DAYS * 86400; const m = `${userId}.${exp}`; return `${exp}.${createHmac("sha256", key()).update(m).digest("base64url")}`; }
export function deviceOk(userId: string, tok: string | null | undefined, ms = Date.now()): boolean {
  if (!tok) return false; const [e, sig] = tok.split("."); const exp = Number(e); if (!exp || !sig || exp * 1000 < ms) return false;
  const want = createHmac("sha256", key()).update(`${userId}.${exp}`).digest("base64url"); return want.length === sig.length && timingSafeEqual(Buffer.from(want), Buffer.from(sig));
}
