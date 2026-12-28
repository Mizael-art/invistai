"""E2E: app instalado no celular (display-mode: standalone). A página não rola nem sai do lugar; só o miolo rola, a barra de baixo fica no
rodapé, página nova abre no topo e "voltar" retorna ao ponto anterior. No navegador comum nada muda. Requer `npm run build`."""
import subprocess, os, re, time, urllib.request
from playwright.sync_api import sync_playwright
from common import *
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"
s1 = start(3984, {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t", "REGISTER_RATE_IP_PER_HOUR": "1000"}); B = "http://127.0.0.1:3984"
SHOTS = os.environ.get("SHOTS")
STATE = """()=>{const s=document.querySelector('.app-sc'),n=document.querySelector('#bn').getBoundingClientRect(),h=document.querySelector('header.hdr').getBoundingClientRect(),d=document.documentElement;
  return {top:s.scrollTop,max:s.scrollHeight-s.clientHeight,wide:s.scrollWidth-s.clientWidth,left:s.scrollLeft,gap:Math.round(innerHeight-n.bottom),bh:n.height,hdr:Math.round(h.top),doc:d.scrollTop+d.scrollLeft+scrollY,page:d.scrollHeight-innerHeight}}"""
try:
    urllib.request.urlopen("http://127.0.0.1:4020/__reset")
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        ctx = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True); pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        # O Chromium de teste não emula "app instalado": a condição do CSS é trocada por uma sempre verdadeira só nesta aba.
        hit = []
        def css(route):
            r = route.fetch(); t = r.text(); n = re.sub(r"\(display-mode:\s*standalone\)", "(min-width:1px)", t); hit.append(n != t); route.fulfill(response=r, body=n)
        ctx.route(re.compile(r"\.css(\?|$)"), css)
        def swipe(dx, dy): pg.mouse.move(200, 420); pg.mouse.wheel(-dx, -dy); pg.wait_for_timeout(250)
        pg.goto(B + "/login"); pg.wait_for_selector("form"); pg.fill("#email", "ok7701@teste.com"); pg.fill("#password", "Senha@123")
        pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=15000); pg.wait_for_load_state("networkidle")
        pg.click("[data-testid=wl-skip]"); pg.wait_for_selector("[data-testid=welcome]", state="detached"); pg.wait_for_timeout(500)
        check("modo app instalado ativo no teste", any(hit) and pg.evaluate("getComputedStyle(document.querySelector('.app')).position") == "fixed")
        for path in ["/", "/mercado", "/trade", "/ia", "/comunidade", "/aprender", "/perfil", "/corretora", "/robos"]:
            pg.goto(B + path); pg.wait_for_load_state("networkidle")
            for d in [(0, -500), (0, -4000), (-300, 0), (300, 300)]: swipe(*d)
            if pg.locator(".modal-bg,.tbs-bg").count(): pg.keyboard.press("Escape")
            s = pg.evaluate(STATE)
            check(f"{path}: barra no rodapé e página parada depois de arrastar", s["gap"] == 0 and s["bh"] > 0 and s["doc"] == 0 and s["left"] == 0 and s["page"] <= 0, str(s))
            if SHOTS: pg.screenshot(path=f"{SHOTS}/{path.strip('/') or 'inicio'}.png")
        pg.goto(B + "/"); pg.wait_for_load_state("networkidle"); swipe(0, -600); s = pg.evaluate(STATE)
        check("o miolo rola e o cabeçalho fica no topo", s["top"] > 200 and s["hdr"] == 0, str(s)); y = s["top"]
        pg.evaluate("document.querySelector('.app-sc').scrollTo({top:1e6,behavior:'instant'})")
        check("o fim do conteúdo não fica atrás da barra", pg.evaluate("document.querySelector('#main').lastElementChild.getBoundingClientRect().bottom <= document.querySelector('.bn-fab').getBoundingClientRect().top"))
        pg.evaluate("(y)=>document.querySelector('.app-sc').scrollTo({top:y,behavior:'instant'})", y); pg.wait_for_timeout(200)
        pg.locator("#bn a", has_text="Mercados").click(); pg.wait_for_url("**/mercado"); pg.wait_for_selector("[data-testid=ml-row]", timeout=20000)
        check("página nova abre no topo", pg.evaluate(STATE)["top"] == 0, str(pg.evaluate(STATE)))
        pg.go_back(); pg.wait_for_url(B + "/"); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(2500); t = pg.evaluate(STATE)["top"]
        check("voltar retorna ao ponto anterior", abs(t - y) < 5, f"{t} x {y}")
        pg.evaluate("window.dispatchEvent(new Event('iv:more'))"); pg.wait_for_selector("#more-sheet"); r = pg.evaluate("(()=>{const r=document.querySelector('#more-sheet').getBoundingClientRect(),e=document.elementFromPoint(380,840);return [r.top,innerHeight-r.bottom,!!e.closest('#more-sheet')]})()")
        check("menu lateral cobre a tela inteira, barra incluída", r == [0, 0, True], str(r))
        web = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True).new_page(); web.goto(B + "/"); web.wait_for_load_state("networkidle"); web.evaluate("window.scrollTo({top:300,behavior:'instant'})")
        check("no navegador comum a página continua rolando como antes", web.evaluate("scrollY") > 0 and web.evaluate("getComputedStyle(document.querySelector('#bn')).position") == "fixed")
        check_js(errs); b.close()
finally:
    stop(s1); stop(sb); stop(m)
finish()
