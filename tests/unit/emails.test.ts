import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isConfirmType } from "@/lib/authErrors";
import { gmailHref } from "@/lib/support";
const t = (f: string) => readFileSync(`supabase/templates/${f}`, "utf8");
describe("modelos de e-mail", () => {
  it.each([["confirmar-email.html", "email"], ["esqueci-a-senha.html", "recovery"]])("%s leva para um link que o app aceita", (f, type) => {
    const h = t(f), links = [...h.matchAll(/href="(\{\{[^"]+)"/g)].map((m) => m[1].replaceAll("&amp;", "&")); expect(links).toHaveLength(2);
    for (const l of links) { const u = new URL(l.replace("{{ .SiteURL }}", "https://site.test").replace("{{ .TokenHash }}", "abc123")); expect(u.pathname).toBe("/auth/confirm"); expect(u.searchParams.get("token_hash")).toBe("abc123"); expect(u.searchParams.get("type")).toBe(type); expect(isConfirmType(u.searchParams.get("type"))).toBe(true); }
    expect(h).toContain("mailto:tradeonaiapp@gmail.com"); expect(h).not.toMatch(/<script|\.Data/); expect(h.match(/<img[^>]*src="([^"]*)"/g)?.length).toBe(1); expect(h).toContain('<img src="https://tradeonaiapp.com.br/email/banner.png"');   // sem imagem externa e sem texto que o cadastro controla
  });
  it("Gmail abre com destinatário, assunto e texto", () => { const u = new URL(gmailHref("a@b.com", "TRADEON: Ajuda & dúvida", "Olá\nlinha 2")); expect(u.host).toBe("mail.google.com"); expect([u.searchParams.get("to"), u.searchParams.get("su"), u.searchParams.get("body")]).toEqual(["a@b.com", "TRADEON: Ajuda & dúvida", "Olá\nlinha 2"]); });
});
