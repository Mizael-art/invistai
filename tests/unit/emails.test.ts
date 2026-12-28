import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emailPlano, enviarBoasVindasPlano } from "@/lib/emailPlano";
import { CREDITS } from "@/lib/plans";
import { isConfirmType } from "@/lib/authErrors";
import { gmailHref } from "@/lib/support";
const t = (f: string) => readFileSync(`supabase/templates/${f}`, "utf8");
describe("boas-vindas ao plano", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it.each(["pro", "max"] as const)("%s: créditos iguais aos do app, reembolso, risco e sem promessa", (p) => {
    const m = emailPlano(p), n = (v: number) => v.toLocaleString("pt-BR");
    for (const s of [m.html, m.text]) { expect(s).toContain(`${n(CREDITS[p].day)} créditos de IA por dia`); expect(s).toContain(`Até ${n(CREDITS[p].week!)} por semana`); expect(s).toContain("7 dias"); expect(s).toContain("não garante lucro"); expect(s).not.toMatch(/undefined|<script|lucro garantido/); }
    expect(m.subject).toBe(`Seu plano ${p === "pro" ? "Pro" : "Max"} está ativo`);
  });
  it.each(["pro", "max"] as const)("%s de cortesia: não fala em pagamento nem em devolução", (p) => {
    const m = emailPlano(p, true); for (const s of [m.html, m.text]) { expect(s).toContain("presente da equipe"); expect(s).toContain("não garante lucro"); expect(s).not.toMatch(/pagamento|7 dias|devol|assinar\./i); }
  });
  it("sem chave não envia; com chave envia ao cliente; falha não lança erro", async () => {
    const f = vi.fn(async (_u: string, _i: RequestInit) => new Response("{}", { status: 201 })); vi.stubGlobal("fetch", f);
    vi.stubEnv("BREVO_API_KEY", ""); expect(await enviarBoasVindasPlano("pro", "a@b.com")).toBe(false); expect(f).not.toHaveBeenCalled();
    vi.stubEnv("BREVO_API_KEY", "k"); expect(await enviarBoasVindasPlano("max", "a@b.com")).toBe(true);
    expect(f.mock.calls[0][0]).toBe("https://api.brevo.com/v3/smtp/email"); expect(JSON.parse(String(f.mock.calls[0][1].body))).toMatchObject({ to: [{ email: "a@b.com" }], subject: "Seu plano Max está ativo", sender: { email: "contato@tradeonaiapp.com.br" } });
    expect(await enviarBoasVindasPlano("pro", "sem-arroba")).toBe(false);
    f.mockRejectedValueOnce(new Error("rede")); expect(await enviarBoasVindasPlano("pro", "a@b.com")).toBe(false);
  });
});
describe("modelos de e-mail", () => {
  it.each([["confirmar-email.html", "email"], ["esqueci-a-senha.html", "recovery"]])("%s leva para um link que o app aceita", (f, type) => {
    const h = t(f), links = [...h.matchAll(/href="(\{\{[^"]+)"/g)].map((m) => m[1].replaceAll("&amp;", "&")); expect(links).toHaveLength(2);
    for (const l of links) { const u = new URL(l.replace("{{ .SiteURL }}", "https://site.test").replace("{{ .TokenHash }}", "abc123")); expect(u.pathname).toBe("/auth/confirm"); expect(u.searchParams.get("token_hash")).toBe("abc123"); expect(u.searchParams.get("type")).toBe(type); expect(isConfirmType(u.searchParams.get("type"))).toBe(true); }
    expect(h).toContain("mailto:tradeonaiapp@gmail.com"); expect(h).not.toMatch(/<script|\.Data/); expect(h.match(/<img[^>]*src="([^"]*)"/g)?.length).toBe(1); expect(h).toContain('<img src="https://tradeonaiapp.com.br/email/banner.png"');   // sem imagem externa e sem texto que o cadastro controla
  });
  it("Gmail abre com destinatário, assunto e texto", () => { const u = new URL(gmailHref("a@b.com", "TRADEON: Ajuda & dúvida", "Olá\nlinha 2")); expect(u.host).toBe("mail.google.com"); expect([u.searchParams.get("to"), u.searchParams.get("su"), u.searchParams.get("body")]).toEqual(["a@b.com", "TRADEON: Ajuda & dúvida", "Olá\nlinha 2"]); });
});
