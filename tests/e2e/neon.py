"""E2E do visual NEON (padrão) e da revisão mobile: nada vaza da tela, faixas de abas não rolam na vertical, troca Novo ↔ Clássico
no Perfil sem recarregar e persistente, e conta demo nunca rotulada como conta real. Requer `npm run build`."""
import base64, re, subprocess, os, time
from playwright.sync_api import sync_playwright
from common import *

m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"
s1 = start(3987, {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123", "BROKER_ENC_KEY": base64.b64encode(b"k" * 32).decode()}); B = "http://127.0.0.1:3987"
ROLL = ".utabs,.ctabs,.op-ex,.ml-tabs,.bx-top,.bx-subtabs,.tt-cbar,.tbz-types,.bxa-tabs,main nav.row[aria-label]"
WIG = "(q)=>[...document.querySelectorAll(q)].filter(e=>{if(!e.clientHeight)return false;const y=getComputedStyle(e).overflowY;e.scrollTop=20;return e.scrollTop>0&&y!=='hidden'}).map(e=>e.className)"
OUT = """()=>[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||r.right<=innerWidth+1)return false;
 for(let p=e.parentElement;p&&p.tagName!=='MAIN';p=p.parentElement)if(getComputedStyle(p).overflowX!=='visible')return false;return true}).map(e=>e.className||e.tagName).slice(0,5)"""
look = "[document.documentElement.dataset.ui||null, document.documentElement.dataset.accent||null, getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()]"
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(B + "/login"); pg.fill("#email", "ok9950@teste.com"); pg.fill("#password", "Senha@123"); pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=20000)
        check("visual novo (neon) é o padrão", pg.evaluate(look) == ["neon", "neon", "#00E58A"], str(pg.evaluate(look)))
        check("Início traz o banner da TRADEON IA", pg.get_by_test_id("ai-banner").is_visible())
        st = pg.evaluate("fetch('/api/demo',{method:'POST',headers:{'content-type':'application/json'},body:'{\"balance\":5000}'}).then(r=>r.status)"); check("conta demo criada", st == 201, str(st))
        bad, wig = [], []
        for w in (390, 360):
            pg.set_viewport_size({"width": w, "height": 844})
            for path in ["/", "/mercado", "/trade", "/notificacoes", "/robos", "/corretora", "/perfil", "/aprender/ferramentas", "/oportunidades", "/noticias", "/mercado/bitcoin", "/aprender", "/aprender/guia/demo", "/aprender/guia/instalar", "/aprender/guia/operar", "/vip", "/calls", "/assinatura", "/suporte", "/termos"]:
                pg.goto(B + path); pg.wait_for_timeout(1500)
                o = pg.evaluate(OUT); bad += [f"{w}{path}: {o}"] if o or pg.evaluate("document.documentElement.scrollWidth>innerWidth+1") else []
                g = pg.evaluate(WIG, ROLL); wig += [f"{w}{path}: {g}"] if g else []
        check("nenhum campo, botão ou cartão passa da largura da tela (390 e 360 px)", not bad, "; ".join(bad))
        check("faixas que arrastam para o lado não se movem para cima ou para baixo", not wig, "; ".join(wig))
        pg.goto(B + "/corretora"); pg.wait_for_selector("[data-testid=bcard]"); t = pg.locator("[data-testid=bcard]").inner_text() + pg.get_by_test_id("bk-trading").inner_text()
        check("Ativos: conta demo não é rotulada como conta real", "CONTA REAL" not in t.upper() and "DEMO" in t, t[:200])
        pg.goto(B + "/perfil"); pg.wait_for_selector("[data-testid=ui-style]"); pg.wait_for_load_state("networkidle"); pg.evaluate("window.__k=1")
        pg.click("[data-ui-opt=classic]"); check("Perfil: volta ao clássico na hora, com o dourado", pg.evaluate(look) == [None, None, "#F5A623"] and pg.evaluate("window.__k") == 1, str(pg.evaluate(look)))
        pg.goto(B + "/"); check("clássico persiste e esconde o banner", pg.evaluate(look)[0] is None and not pg.get_by_test_id("ai-banner").is_visible())
        pg.goto(B + "/perfil"); pg.wait_for_load_state("networkidle"); pg.click("[data-ui-opt=neon]"); pg.reload(); check("volta ao neon e persiste", pg.evaluate(look)[:2] == ["neon", "neon"])
        check_js(errs); b.close()
finally:
    stop(s1); stop(m); stop(sb)
finish()
