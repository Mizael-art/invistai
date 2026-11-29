"""E2E da TRADEON Academy (substitui o antigo "Aprender — Em breve"). Requer `npm run build`.
Sem Supabase no ambiente de teste, a trilha mostra o aviso de indisponibilidade; as ferramentas locais funcionam."""
import re
from playwright.sync_api import sync_playwright
from common import *

m = mock()
s1 = start(3501, {"COINGECKO_BASE_URL": "http://127.0.0.1:4010/ok", "NEWS_API_BASE_URL": "http://127.0.0.1:4010/ok", "NEWS_API_KEY": "t"})
B = "http://127.0.0.1:3501"
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 1440, "height": 900}); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(B + "/aprender"); pg.wait_for_selector("main")
        check("Aprender abre a Academy (ou aviso honesto sem banco)", pg.locator(".ac-hero").count() == 1 or pg.locator("main [role=alert]").count() == 1)
        check("sem 'Em breve' na Academy", "Em breve" not in pg.inner_text("main"))
        pg.goto(B + "/aprender/ferramentas"); pg.wait_for_selector("[data-testid=risk-calc]")
        calc = pg.get_by_test_id("risk-calc"); inputs = calc.locator("input")
        vals = ["2000", "1", "50", "48", "56", "5", "0"]
        for i, v in enumerate(vals): inputs.nth(i).fill(v)
        out = calc.inner_text()
        check("calculadora: risco 20 USDT, quantidade 10, margem 100, R:R 1:3", "20,00 USDT" in out and re.search(r"Tamanho da posição\s*10\b", out) is not None and "100,00 USDT" in out and "1 : 3,00" in out)
        check("simulador presente e identificado como simulação", pg.get_by_test_id("simulator").count() == 1 and "sem dinheiro real" in pg.inner_text("[data-testid=simulator]"))
        pg.goto(B + "/certificado/TA-0000-0000-0000"); pg.wait_for_selector("main")
        check("validação pública responde (não encontrado ou indisponível)", re.search(r"não encontrado|Não foi possível consultar", pg.inner_text("main"), re.I) is not None)
        check("sem erros de JS", not errs, "; ".join(errs)[:200])
        mb = b.new_context(viewport={"width": 390, "height": 844}).new_page(); mb.goto(B + "/aprender/ferramentas"); mb.wait_for_selector("[data-testid=risk-calc]")
        check("mobile: sem rolagem horizontal nas ferramentas", not mb.evaluate("document.documentElement.scrollWidth > innerWidth + 1"))
        b.close()
finally:
    for s in (s1, m): stop(s)
finish()
