import { describe, expect, it } from "vitest";
import { b32decode, b32encode, codeAt, deviceOk, deviceToken, verify } from "@/lib/security/totp";

describe("TOTP (RFC 6238) e comprovante do aparelho", () => {
  const S = b32encode(Buffer.from("12345678901234567890"));
  it("vetores oficiais da RFC (6 dígitos)", () => {
    expect(S).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"); expect(b32decode(S).toString()).toBe("12345678901234567890");
    expect(codeAt(S, Math.floor(59 / 30))).toBe("287082"); expect(codeAt(S, Math.floor(1111111109 / 30))).toBe("081804"); expect(codeAt(S, Math.floor(1234567890 / 30))).toBe("005924");
  });
  it("aceita ±30 s, recusa reuso e código errado", () => {
    const t = 1234567890_000; const step = Math.floor(t / 30000);
    expect(verify(S, "005924", null, t)).toBe(step); expect(verify(S, "005924", step, t)).toBeNull();
    expect(verify(S, codeAt(S, step - 1), null, t)).toBe(step - 1); expect(verify(S, codeAt(S, step + 2), null, t)).toBeNull(); expect(verify(S, "12345", null, t)).toBeNull();
  });
  it("comprovante do aparelho vale 30 dias e só para o mesmo usuário", () => {
    process.env.BILLING_DB_SECRET = "x".repeat(40); const t = Date.now(); const tok = deviceToken("u1", t);
    expect(deviceOk("u1", tok, t)).toBe(true); expect(deviceOk("u2", tok, t)).toBe(false); expect(deviceOk("u1", tok, t + 31 * 864e5)).toBe(false); expect(deviceOk("u1", tok.replace(/.$/, "x"), t)).toBe(false);
  });
});
