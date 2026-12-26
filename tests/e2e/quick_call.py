"""E2E da Nova call pelo gráfico (admin, celular): escolhe a moeda, preço e velas entram sozinhos, stop e alvo por toque e arraste,
direção/entrada/alavancagem automáticas, publicação e aviso ao assinante. Requer `npm run build`."""
import json, re, subprocess, os, time, urllib.request
from playwright.sync_api import sync_playwright
from common import *
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"
s1 = start(3988, {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123"}); B = "http://127.0.0.1:3988"
def mk(p): return urllib.request.urlopen("http://127.0.0.1:4020" + p).read().decode()
br = lambda s: float(s.replace(".", "").replace(",", "."))
def login(pg, e):
    pg.goto(B + "/login"); pg.fill("#email", e); pg.fill("#password", "Senha@123"); pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=20000)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []; mk("/__reset"); A, P = "ok8801@teste.com", "ok8802@teste.com"
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2); pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        login(pg, A); mk(f"/__set_admin?email={A}"); mk(f"/__set_plan?email={P}&plan=max")
        pg.goto(B + "/admin/calls/nova?s=BTCUSDT"); pg.wait_for_selector(".tt-cv[data-state=ok]", timeout=30000)
        pg.wait_for_function("/\\d/.test(document.querySelector('[data-testid=qc-price]').innerText)", timeout=20000)
        check("moeda, preço e gráfico entram sozinhos", br(pg.get_by_test_id("qc-price").inner_text()) > 1000 and br(pg.get_by_test_id("qc-entry-live").inner_text()) > 1000)
        check("sem stop e alvo não publica", pg.get_by_test_id("qc-publish").is_disabled() and "stop" in pg.get_by_test_id("qc-issue").inner_text())
        # troca de moeda pelo seletor
        pg.get_by_test_id("qc-symbol").click(); pg.locator(".tt-pbtn", has_text="ETH").first.click(); pg.wait_for_selector(".tt-cv[data-state=ok]", timeout=20000); pg.wait_for_function("document.querySelector('[data-testid=qc-symbol]').innerText.includes('ETH')")
        pg.wait_for_function("/\\d/.test(document.querySelector('[data-testid=qc-price]').innerText)", timeout=20000); check("troca de moeda puxa o preço novo", 1000 < br(pg.get_by_test_id("qc-price").inner_text()) < 10000, pg.get_by_test_id("qc-price").inner_text())
        pg.locator(".tt-cv").scroll_into_view_if_needed(); pg.wait_for_timeout(1200); bx = pg.locator(".tt-cv").bounding_box()
        pg.touchscreen.tap(bx["x"] + 150, bx["y"] + bx["height"] * .70); pg.wait_for_timeout(500)
        stop = float(pg.get_by_test_id("qc-stop").input_value() or 0); check("toque no gráfico marca o stop", stop > 0 and pg.get_by_test_id("qc-dir").count() == 1, str(stop))
        px = br(pg.get_by_test_id("qc-price").inner_text()); long = stop < px
        check("direção sai do stop; o próximo toque já é o TP", pg.get_by_test_id("qc-dir").inner_text() == ("LONG" if long else "SHORT") and pg.get_by_test_id("qc-slot-tp1").get_attribute("aria-pressed") == "true")
        pg.get_by_test_id("qc-rr-2").click(); pg.wait_for_timeout(900); tp = float(pg.get_by_test_id("qc-tp1").input_value()); check("atalho 1:2 calcula o alvo", abs(abs(tp - px) / abs(px - stop) - 2) < .05, f"{px} {stop} {tp}")
        h = pg.get_by_test_id("hd-tp1"); check("etiquetas do stop e do TP aparecem no gráfico", h.is_visible() and pg.get_by_test_id("hd-stop").is_visible())
        pg.screenshot(path="/tmp/qc1.png", full_page=True)
        hb = pg.get_by_test_id("hd-stop").bounding_box(); y = hb["y"] + 15; pg.mouse.move(hb["x"] + 20, y); pg.mouse.down(); pg.mouse.move(hb["x"] + 20, y + (18 if long else -18), steps=6); pg.mouse.up(); pg.wait_for_timeout(500)
        s2 = float(pg.get_by_test_id("qc-stop").input_value()); check("arrastar a etiqueta ajusta o stop", (s2 < stop) if long else (s2 > stop), f"{stop} -> {s2}")
        lev = pg.get_by_test_id("qc-lev").inner_text(); check("alavancagem automática", re.match(r"^\d+x automática$", lev) and int(lev.split("x")[0]) <= 20, lev)
        check("tela não vaza para o lado", not pg.evaluate("document.documentElement.scrollWidth>innerWidth+1"))
        pg.get_by_test_id("qc-tp1").fill(str(s2)); check("alvo do lado errado bloqueia com explicação", pg.get_by_test_id("qc-publish").is_disabled() and "entrada" in pg.get_by_test_id("qc-issue").inner_text())
        pg.get_by_test_id("qc-tp1").fill(str(tp)); pg.get_by_test_id("qc-add-tp").click(); pg.get_by_test_id("qc-tp2").fill(str(round(tp + (tp - px) * .5, 2)))
        pg.wait_for_function("!document.querySelector('[data-testid=qc-publish]').disabled"); pg.get_by_test_id("qc-publish").click(); pg.wait_for_selector("[data-testid=adm-ok]", timeout=25000)
        c = json.loads(mk("/__calls"))["calls"][-1]; c = next(x for x in json.loads(mk("/__calls"))["calls"] if x["symbol"] == "ETH/USDT")
        check("call publicada com entrada, stop, 2 alvos e alavancagem", c["status"] == "active" and abs(float(c["entry"]) - px) / px < .01 and float(c["stop"]) == s2 and c["tp2"] and c["leverage"], json.dumps(c)[:300])
        c2 = b.new_context(viewport={"width": 390, "height": 844}).new_page(); login(c2, P); c2.goto(B + "/calls"); c2.wait_for_selector("[data-testid=cv-card]"); check("assinante vê a call", "ETHUSDT" in c2.inner_text("main"))
        c2.wait_for_selector("[data-testid=call-px]", timeout=20000); h = c2.inner_text("[data-testid=cv-card]"); check("cartão fechado: Long, ROI estimado, entrada, atual e régua", all(x in h for x in ["Long", "ROI est.", "entrada", "atual", "Ativa"]) and "Entrar em" not in h and c2.locator(".cl-bar .m.tp").count() == 2 and c2.locator(".cl-bar .m.now").count() == 1, h[:200]); c2.locator("[data-testid=cv-card] summary").click(); t = c2.inner_text("[data-testid=cv-card]"); check("cartão explica a call: ganha se subir, entrar em, stop e alvo, preço agora", all(x in t for x in ["Ganha se o preço subir", "Entrar em", "sai no prejuízo", "sai no lucro"]), t[:200])
        c2.goto(B + "/"); c2.wait_for_selector("[data-testid=home-vip-call]", timeout=20000); check("Início mostra Calls VIP com a call ativa e atalho na grade", "ETH/USDT" in c2.inner_text("[data-testid=home-vip]") and c2.locator(".qg a[href='/calls']").count() == 1); c2.screenshot(path="/tmp/qc_home.png", full_page=True)
        c2.goto(B + "/calls"); c2.wait_for_selector("[data-testid=call-px]", timeout=20000); c2.wait_for_timeout(600); c2.screenshot(path="/tmp/qc_calls.png", full_page=True)
        c2.locator("[data-testid=cv-card] summary").click(); c2.get_by_test_id("cv-trade").click(); c2.wait_for_selector("[data-testid=from-call]", timeout=20000); c2.wait_for_timeout(2500); vals = c2.evaluate("[...document.querySelectorAll('.tt-c input')].map(i=>i.value)")
        check("Operar esta call abre o formulário preenchido e não envia nada", any(abs(float(v or 0) - s2) < .01 for v in vals if re.match(r"^[\d.]+$", v)) and any(abs(float(v or 0) - tp) < .01 for v in vals if re.match(r"^[\d.]+$", v)), str(vals))
        F = b.new_context(viewport={"width": 390, "height": 844}).new_page(); login(F, "ok8803@teste.com"); F.wait_for_selector("[data-testid=home-vip]", timeout=20000); check("plano grátis vê o convite, sem níveis", "Conhecer" in F.inner_text("[data-testid=home-vip]") and F.locator("[data-testid=home-vip-call]").count() == 0)
        pg.goto(B + "/admin/calls/nova"); pg.wait_for_function("document.querySelector('[data-testid=qc-symbol]').innerText.includes('ETH')"); check("lembra a última moeda", True)
        pg.get_by_test_id("qc-manual").click(); pg.wait_for_selector("[data-testid=f-symbol]"); check("modo manual continua disponível", True)
        check_js(errs); b.close()
finally:

    from common import stop as kill
    for x in (s1, m, sb): kill(x)
finish()
