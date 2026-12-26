"""E2E do tema: escuro por padrão, ciclo Escuro → Claro → Sistema sem recarregar, Sistema segue o SO (inclusive ao mudar),
preferência persiste entre sessões e não há flash de tema errado; sidebar compacta persiste. Requer `npm run build`."""
from playwright.sync_api import sync_playwright
from common import *

m = mock(); s = start(3979, {"COINGECKO_BASE_URL": "http://127.0.0.1:4010/ok", "NEWS_API_BASE_URL": "http://127.0.0.1:4010/ok", "NEWS_API_KEY": "t"}); B = "http://127.0.0.1:3979"
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, color_scheme="light"); pg = ctx.new_page()
        pg.goto(B + "/"); pg.wait_for_selector(".lrow", timeout=20000)
        th = lambda: pg.evaluate("[document.documentElement.dataset.theme, document.documentElement.dataset.themePref]")
        check("padrão é o escuro (mesmo com o SO em claro)", th() == ["dark", "dark"])
        pg.evaluate("window.__mark = 1")
        tg = pg.get_by_test_id("theme-toggle")
        tg.click(); check("1º clique: Claro, sem recarregar a página", th() == ["light", "light"] and pg.evaluate("window.__mark") == 1)
        pg.wait_for_timeout(400); bg = pg.evaluate("getComputedStyle(document.body).backgroundColor"); check("fundo do tema claro aplicado na hora", bg == "rgb(242, 246, 244)", bg)
        tg.click(); check("2º clique: Sistema segue o SO (claro)", th() == ["light", "system"] and pg.evaluate("window.__mark") == 1)
        pg.emulate_media(color_scheme="dark"); pg.wait_for_timeout(200)
        check("Sistema acompanha a troca do SO para escuro", th() == ["dark", "system"])
        check("rótulo acessível informa o modo atual", "Sistema" in (tg.get_attribute("aria-label") or ""))
        pg.reload(); pg.wait_for_selector(".lrow")
        check("Sistema persiste após recarregar", th() == ["dark", "system"])
        tg.click(); check("3º clique volta ao Escuro", th() == ["dark", "dark"])
        # sem flash: o tema efetivo já está no HTML antes de qualquer script do React
        ctx.add_cookies([{"name": "iv_theme", "value": "light", "url": B}])
        pg2 = ctx.new_page(); seen = []
        pg2.add_init_script("new MutationObserver(()=>{}).observe(document,{childList:true});document.addEventListener('readystatechange',()=>{window.__first=window.__first||document.documentElement.dataset.theme})")
        pg2.goto(B + "/"); pg2.wait_for_selector(".lrow")
        check("tema salvo já vem aplicado no primeiro carregamento (sem flash)", pg2.evaluate("window.__first") == "light")
        # sidebar compacta
        pg2.get_by_test_id("side-toggle").click()
        w = pg2.evaluate("document.querySelector('aside').getBoundingClientRect().width")
        check("menu recolhe para a coluna de ícones", w < 100, str(w))
        tip = pg2.locator("aside a.nav").first.get_attribute("data-tip"); check("itens têm dica com o nome no modo compacto", bool(tip))
        pg2.reload(); pg2.wait_for_selector(".lrow")
        check("menu recolhido persiste entre sessões", pg2.evaluate("document.documentElement.dataset.side") == "c" and pg2.evaluate("document.querySelector('aside').getBoundingClientRect().width") < 100)
        pg2.get_by_test_id("side-toggle").click(); check("expande de novo", pg2.evaluate("document.querySelector('aside').getBoundingClientRect().width") > 200)
        b.close()
finally:
    stop(s); stop(m)
finish()
