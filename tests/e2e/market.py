"""E2E da página Mercados (futuros perpétuos USDT, estilo app de corretora). Requer `npm run build`. Uso: python tests/e2e/market.py"""
import re, subprocess, os, time
from playwright.sync_api import sync_playwright
from common import *

m = mock()
s1 = start(3201, {"COINGECKO_BASE_URL": "http://127.0.0.1:4010/ok", "NEWS_API_BASE_URL": "http://127.0.0.1:4010/ok", "NEWS_API_KEY": "t"})
s2 = start(3202, {"FUTURES_PUBLIC_URL": "http://127.0.0.1:4010/down"})
B = "http://127.0.0.1:3201"
def names(pg): return [t.split("\n")[0].strip() for t in pg.locator("[data-testid=ml-row] .ml-name b").all_inner_texts()]
def chg(pg): return [float(t.replace("%", "").replace("+", "")) for t in pg.locator("[data-testid=ml-row] .ml-chg").all_inner_texts()]
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1440, "height": 900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(B + "/mercado"); pg.wait_for_selector("[data-testid=ml-row]", timeout=15000)
        check("lista só com perpétuos USDT negociáveis (sem contrato encerrado nem USDC)", sorted(names(pg)) == ["BTC", "ETH", "PEPE", "SOL"], str(names(pg)))
        check("aba Em alta ordena por volume", names(pg)[0] == "BTC" and names(pg)[1] == "ETH")
        check("preço com casas certas e variação em pílula colorida", "0,0000" in pg.locator("[data-testid=ml-row]", has_text="PEPE").inner_text() and pg.locator(".ml-chg.up").count() >= 1 and pg.locator(".ml-chg.dn").count() >= 1)
        pg.get_by_role("tab", name="Maiores altas").click(); check("Maiores altas: maior variação primeiro (sem moeda sem liquidez)", chg(pg) == sorted(chg(pg), reverse=True) and "PEPE" in names(pg), str(chg(pg)))
        pg.get_by_role("tab", name="Novos").click(); check("Novos: só lançamentos recentes", names(pg) == ["PEPE"], str(names(pg)))
        pg.get_by_role("tab", name="Perpétuos USDT").click(); pg.get_by_placeholder(re.compile("Buscar contrato")).fill("so"); check("busca por símbolo", names(pg) == ["SOL"])
        pg.get_by_placeholder(re.compile("Buscar contrato")).fill("zzz"); check("busca sem resultado mostra mensagem", "Nenhum contrato encontrado" in pg.inner_text(".ml"))
        pg.get_by_placeholder(re.compile("Buscar contrato")).fill("")
        pg.get_by_role("button", name="Ordenar por Var. 24h").click(); a = chg(pg); check("ordenar pela coluna Var. 24h", a == sorted(a, reverse=True))
        pg.get_by_role("tab", name="Favoritos").click(); check("favoritos vazios explicam como favoritar", "Sem favoritos" in pg.inner_text(".ml"))
        pg.get_by_role("tab", name="Em alta").click(); pg.locator("[data-testid=ml-row]").first.click(); pg.wait_for_url(re.compile(r"/trade\?s=[A-Z]+USDT")); check("tocar no contrato abre o terminal daquele contrato", True)
        pg.goto(B + "/mercado?tab=lose"); pg.wait_for_selector("[data-testid=ml-row]"); check("aba pela URL (?tab=lose)", pg.get_by_role("tab", name="Maiores quedas").get_attribute("aria-selected") == "true")
        mb = b.new_context(viewport={"width": 360, "height": 780}).new_page(); mb.goto(B + "/mercado"); mb.wait_for_selector("[data-testid=ml-row]")
        r = mb.locator(".ml-chg").first.bounding_box(); check("360px: sem rolagem horizontal e variação visível", not mb.evaluate("document.documentElement.scrollWidth > innerWidth") and r["x"] + r["width"] <= 360)
        f = b.new_page(); f.goto("http://127.0.0.1:3202/mercado"); f.wait_for_selector("text=Não foi possível carregar os mercados", timeout=20000); check("Bybit fora do ar: mensagem clara, nada inventado", f.locator("[data-testid=ml-row]").count() == 0)
        check_js(errs); b.close()
finally:
    stop(s1); stop(s2); stop(m)
finish()
