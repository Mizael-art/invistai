"""E2E do Aprender (guia do app): lista de guias, passos com prints e marcadores numerados, legenda, navegação e celular. Requer `npm run build`."""
import json, re, subprocess, os, time
from playwright.sync_api import sync_playwright
from common import *
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"
s1 = start(3988, {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t"}); B = "http://127.0.0.1:3988"
shots = json.load(open("lib/guide/shots.json"))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        pg = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True).new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(B + "/aprender"); pg.wait_for_selector("[data-testid=guide-list]")
        cards = pg.locator("[data-testid=guide-card]"); check("Aprender lista os 10 guias do app", cards.count() == 10, str(cards.count()))
        t = pg.inner_text("main"); check("guias são sobre o app (demo, operar, IA, robôs, avisos, corretora, 2FA, instalar)", all(k in t for k in ["Conta demo", "Operar", "IA TRADEON", "Robôs", "Avisos", "corretora", "2FA", "Instalar"]))
        check("aviso de risco no Aprender", "não garante resultados" in t)
        all_ok = True; total = 0
        for i in range(10):
            pg.goto(B + "/aprender"); pg.locator("[data-testid=guide-card]").nth(i).click(); pg.wait_for_selector("[data-testid=guide-step]")
            for f in pg.locator("[data-testid=guide-shot]").all():
                img = f.locator("img"); img.scroll_into_view_if_needed(); pg.wait_for_function("(e)=>e.complete && e.naturalWidth>0", arg=img.element_handle(), timeout=10000)
                pins = f.locator(".gs-pin").count(); leg = f.locator(".gs-legend li").count(); total += 1
                ib = img.bounding_box(); inside = all(ib["x"] - 14 <= bb["x"] <= ib["x"] + ib["width"] and ib["y"] - 14 <= bb["y"] <= ib["y"] + ib["height"] for bb in [x.bounding_box() for x in f.locator(".gs-pin").all()])
                if not (pins == leg and pins > 0 and inside): all_ok = False; print("  problema:", pg.url, pins, leg, inside)
            if pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): all_ok = False; print("  rolagem lateral:", pg.url)
        check(f"todos os prints carregam, com marcadores dentro da imagem e legenda igual ({total} prints)", all_ok and total >= 12)
        pg.goto(B + "/aprender/guia/comecar"); pg.click("[data-testid=guide-next]"); pg.wait_for_url("**/aprender/guia/demo"); check("botão Próximo leva ao guia seguinte", "Conta demo" in pg.inner_text("h1"))
        pg.goto(B + "/aprender/guia/nao-existe"); check("guia inexistente → 404", "404" in pg.inner_text("body") or "não encontrad" in pg.inner_text("body").lower())
        check_js(errs); b.close()
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
finish()
