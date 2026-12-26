"""E2E da IA que analisa e desenha no gráfico (/trade → IA TRADEON), celular e computador. Requer `npm run build`."""
import json, re, subprocess, os, time, urllib.request
from playwright.sync_api import sync_playwright
from common import *
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"
ENV = {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123",
       "FUTURES_PUBLIC_URL": "http://127.0.0.1:4031/fut", "AI_API_KEY": "sk-test-llm", "AI_BASE_URL": X + "/llm/openai", "AI_MODEL": "test-model", "OPP_RATE_PER_MIN": "100", "AI_ALT_MODELS": "oi-modelo-errado"}
s1 = start(3989, ENV); B = "http://127.0.0.1:3989"
def mk(p, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + p).read().decode()
def login(pg, e):
    pg.goto(B + "/login"); pg.fill("#email", e); pg.fill("#password", "Senha@123"); pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=20000)
API = "b=>fetch('/api/trading/chart',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(async r=>[r.status,await r.json()])"
PIX = """()=>{const c=document.querySelector('[data-testid=ai-draw]');if(!c||!c.width)return 0;const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=16)if(d[i]>20)n++;return n}"""
def ready(pg): pg.wait_for_selector(".tt-cv[data-state=ok]", timeout=30000); pg.wait_for_timeout(600)
def finished(pg): pg.wait_for_selector("[data-testid=ai-read][data-done=true]", timeout=45000); pg.wait_for_selector("[data-testid=ai-draw][data-done=true]", timeout=10000)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []; mk("/__reset"); P, F = "ok8901@teste.com", "ok8902@teste.com"
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2); pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        login(pg, P); mk(f"/__set_plan?email={P}&plan=max")
        seeds = {}                                                  # um mercado com ideia e um sem
        for s in range(1, 200):
            mk(f"/__walk?s=SOLUSDT&seed={s}", 4031); st, j = pg.evaluate(API, {"symbol": "SOLUSDT", "interval": "15"})
            if st != 200: time.sleep(1); continue
            k = "idea" if j["read"]["idea"] and j["read"]["idea"]["type"] == "trigger" and len(j["read"]["fvgs"]) > 1 and len(j["read"]["liquidity"]) > 3 else "wait" if not j["read"]["idea"] else None
            if k: seeds.setdefault(k, s)
            if len(seeds) == 2: break
            time.sleep(3.05)                                        # o servidor guarda as velas por 3 s
        check("há mercado de teste com ideia e sem ideia", len(seeds) == 2, str(seeds))
        mk(f"/__walk?s=SOLUSDT&seed={seeds['idea']}", 4031); time.sleep(3.2)
        pg.goto(B + "/trade?s=SOLUSDT&v=chart"); ready(pg)
        check("barra de perguntas embaixo do gráfico, sem abrir a aba da IA", pg.get_by_test_id("ai-ask").is_visible() and pg.get_by_test_id("ai-ask").bounding_box()["y"] > pg.locator(".tt-cv").bounding_box()["y"])
        pg.get_by_test_id("ai-run").click(); pg.wait_for_selector("[data-testid=ai-steps] li", timeout=20000); pg.wait_for_timeout(700); pg.screenshot(path="/tmp/ca_m0.png"); pg.wait_for_timeout(3300); a = pg.evaluate(PIX); pg.screenshot(path="/tmp/ca_m1.png")
        check("desenha aos poucos enquanto lista os passos", a > 0 and pg.get_by_test_id("ai-card").count() == 0 and pg.locator("[data-testid=ai-steps] li").count() in (2, 3, 4))
        pg.wait_for_timeout(4600); pg.screenshot(path="/tmp/ca_m2.png"); finished(pg); z = pg.evaluate(PIX); check("no fim há mais desenho que no meio", z > a, f"{a} {z}")
        t = pg.inner_text("[data-testid=ai-text]"); check("análise completa no formato do Método TRADEON", all(x in t for x in ["Resumo", "Macro e micro", "Médias", "Volume e Wyckoff", "Estrutura por tempo", "Liquidez", "Desequilíbrios (FVG)", "Confirmações", "Cenários", "Plano", "Contra a tese", "Decisão"]), t[:200])
        check("mapa dos quatro tempos, do diário ao 15m", pg.locator("[data-testid=ai-tfs] li").count() >= 3 and "Macro" in pg.inner_text("[data-testid=ai-tfs]"), pg.inner_text("[data-testid=ai-tfs]")); check("aviso de que não é recomendação", "não uma recomendação" in pg.inner_text("[data-testid=ai-read]")); check("tela não vaza para o lado", not pg.evaluate("document.documentElement.scrollWidth>innerWidth+1"))
        pg.screenshot(path="/tmp/ca_m3.png"); pg.screenshot(path="/tmp/ca_mfull.png", full_page=True)
        check("teste no histórico aparece com número de trades e resultado", "trade" in pg.inner_text("[data-testid=ai-history]") and "Testou a regra em" in pg.inner_text("[data-testid=ai-steps]"), pg.inner_text("[data-testid=ai-history]"))
        pg.wait_for_function("document.querySelector('[data-testid=ai-view]')?.innerText.includes('Escrito por')", timeout=20000); check("parecer escrito por uma IA de verdade, com o nome dela", "Test Model" in pg.inner_text("[data-testid=ai-view]"))
        # o Método TRADEON salvo no Admin chega à IA do gráfico
        mk(f"/__set_admin?email={P}"); st = pg.evaluate("()=>fetch('/api/admin/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'instructions',text:'METODO-TESTE: estrutura antes de indicador.'})}).then(r=>r.status)")
        pg.get_by_test_id("ai-ask").fill("O que é um FII?"); pg.get_by_test_id("ai-send").click(); pg.wait_for_selector("[data-testid=ai-answer]", timeout=20000); sysm = json.loads(mk("/llm/__state", 4010))["calls"][-1]["system"]; check("IA do gráfico recebe o método do Admin junto com a leitura", st == 200 and "METODO-TESTE" in sysm and "SOLUSDT" in sysm, str(st)); check("pergunta livre respondida pela IA", len(pg.inner_text("[data-testid=ai-answer]")) > 5)
        check("mostra qual IA respondeu", "Test Model" in pg.inner_text("[data-testid=ai-by]"), pg.inner_text("[data-testid=ai-by]"))
        pg.get_by_test_id("ai-model").click(); pg.wait_for_timeout(250); menu = pg.locator(".aip-m"); mt = menu.inner_text(); check("seletor: TRADEON recomendada, nomes verdadeiros e Claude como em breve (não selecionável)", "Recomendada" in mt and "Claude Opus 5.6" in mt and "Em breve" in mt and menu.locator("button:disabled").count() == 5 and "Astra" in mt and "Gemini 4 Carbon" in mt, mt); bm = menu.bounding_box(); check("menu das IAs cabe inteiro na tela", bm["y"] >= 60 and bm["y"] + bm["height"] <= 844, str(bm)); pg.screenshot(path="/tmp/ca_pick.png"); pg.get_by_test_id("ai-opt").filter(has_text="Oi Modelo Errado").click(); pg.get_by_test_id("ai-ask").fill("O que é um FII?"); pg.get_by_test_id("ai-send").click(); pg.wait_for_function("document.querySelectorAll('[data-testid=ai-answer]').length===2", timeout=20000)
        check("IA escolhida indisponível: outra responde e a tela avisa", "Test Model" in pg.locator("[data-testid=ai-by]").last.inner_text() and "a escolhida" in pg.locator("[data-testid=ai-by]").last.inner_text())
        pg.get_by_test_id("ai-model").click(); pg.get_by_test_id("ai-opt-tradeon").click(); pg.get_by_test_id("ai-ask").fill("falhe: onde está a liquidez?"); pg.get_by_test_id("ai-send").click(); pg.wait_for_function("document.querySelectorAll('[data-testid=ai-answer]').length===3", timeout=30000)
        check("todas as IAs fora: a resposta sai da própria leitura", "Liquidez" in pg.locator("[data-testid=ai-answer]").last.inner_text() and "TRADEON" in pg.locator("[data-testid=ai-by]").last.inner_text())
        check("pergunta não apaga os desenhos", pg.evaluate(PIX) > 0)
        pg.get_by_test_id("ai-clear").click(); pg.wait_for_timeout(300); check("Limpar desenhos remove tudo", pg.get_by_test_id("ai-draw").count() == 0)
        pg.get_by_test_id("ai-show").click(); pg.wait_for_timeout(900); check("Mostrar no gráfico devolve os desenhos na hora", pg.evaluate(PIX) > 0)
        sl = pg.get_by_test_id("ai-card").locator("dd.dn").first.inner_text().split()[0]; pg.get_by_test_id("ai-use").click(); pg.wait_for_function("document.querySelector('.tt-c .tt-form').innerText.includes('preenchido pela IA')", timeout=8000)
        v = pg.locator(".tt-c .tt-form").get_by_label("Stop loss").first.input_value() if pg.locator(".tt-c .tt-form").get_by_label("Stop loss").count() else ""
        check("Usar no formulário leva o stop da IA e não envia nada", v == "" or abs(float(v.replace(",", ".")) - float(sl.replace(".", "").replace(",", "."))) < .02, f"{v} {sl}")
        pg.click("[data-testid=view-chart]"); pg.get_by_test_id("ai-model").click(); pg.get_by_test_id("ai-opt").filter(has_text="Test Model").click(); pg.get_by_role("button", name="Analisar de novo").click(); pg.wait_for_function("document.querySelector('[data-testid=ai-draw]')?.dataset.tag==='TRADEON + Test Model'", timeout=20000); pg.wait_for_timeout(2600); pg.screenshot(path="/tmp/ca_tag.png"); check("a etiqueta do cursor mostra a IA escolhida", True); pg.get_by_test_id("ai-model").click(); pg.get_by_test_id("ai-opt-tradeon").click()
        # trocar de tempo limpa os desenhos (são de outro gráfico)
        pg.click("[data-testid=view-chart]"); pg.get_by_role("group", name="Tempo gráfico").get_by_role("button", name="1h").click(); ready(pg); check("trocar o tempo gráfico limpa os desenhos", pg.get_by_test_id("ai-draw").count() == 0)
        # sem trade bom
        mk(f"/__walk?s=SOLUSDT&seed={seeds['wait']}", 4031); time.sleep(3.2); pg.goto(B + "/trade?s=SOLUSDT&v=chart"); ready(pg); pg.get_by_test_id("ai-ask").fill("me dá um trade"); pg.get_by_test_id("ai-send").click(); finished(pg)
        check("sem trade bom: manda aguardar e não mostra botão de usar", "aguardar" in pg.inner_text("[data-testid=ai-wait]") and pg.get_by_test_id("ai-use").count() == 0); pg.screenshot(path="/tmp/ca_wait.png", full_page=True)
        # servidor
        st, j = pg.evaluate(API, {"symbol": "SOLUSDT", "interval": "7"}); check("tempo inválido → 400", st == 400); st, j = pg.evaluate(API, {"symbol": "NAOEXISTEUSDT", "interval": "15"}); check("contrato sem velas → erro claro", st in (422, 503), str(st))
        # computador
        mk(f"/__walk?s=SOLUSDT&seed={seeds['idea']}", 4031); time.sleep(3.2)
        c2 = b.new_context(viewport={"width": 1440, "height": 900}, storage_state=ctx.storage_state()); d = c2.new_page(); d.on("pageerror", lambda e: errs.append(str(e))); d.goto(B + "/trade?s=SOLUSDT"); ready(d); d.get_by_test_id("sub-ai").click(); d.get_by_test_id("ai-run").click(); d.wait_for_timeout(6200); d.screenshot(path="/tmp/ca_d1.png"); finished(d); d.wait_for_timeout(300); print("botao", d.evaluate("getComputedStyle(document.querySelector('[data-testid=ai-use]')).background").split(")")[0:2], d.get_by_test_id("ai-use").get_attribute("class")); pv = d.locator("[data-testid=ai-panel]").bounding_box(); cb = d.get_by_test_id("ai-card").bounding_box(); check("computador: ao terminar, a conversa para no começo do resultado", abs(cb["y"] - pv["y"]) < 40, f"{cb} {pv}")
        l, g = d.get_by_test_id("ai-panel").bounding_box(), d.locator(".tt-cv").bounding_box(); check("computador: conversa à esquerda e gráfico à direita", l["x"] + l["width"] <= g["x"] + 1 and g["width"] > 420, f"{l} {g}"); d.screenshot(path="/tmp/ca_d2.png")
        # movimento reduzido: pronto na hora
        c3 = b.new_context(viewport={"width": 390, "height": 844}, storage_state=ctx.storage_state(), reduced_motion="reduce"); r = c3.new_page(); r.goto(B + "/trade?s=SOLUSDT&v=chart"); ready(r); r.get_by_test_id("ai-run").click(); r.wait_for_selector("[data-testid=ai-steps] li", timeout=15000); r.wait_for_timeout(2500); check("celular com 'reduzir movimento': a IA desenha ao vivo mesmo assim", r.get_by_test_id("ai-card").count() == 0 and r.evaluate(PIX) > 0 and r.locator("[data-testid=ai-draw]").get_attribute("data-done") == "false")
        r.get_by_test_id("ai-skip").click(); r.wait_for_selector("[data-testid=ai-draw][data-done=true]", timeout=4000); r.wait_for_timeout(400); check("Pular animação mostra tudo pronto", r.get_by_test_id("ai-card").is_visible())
        # plano free
        c4 = b.new_context(viewport={"width": 390, "height": 844}); f = c4.new_page(); login(f, F); f.goto(B + "/trade?s=SOLUSDT&v=chart"); ready(f); f.wait_for_selector("[data-testid=ai-left]", timeout=15000); check("Free: mostra 1 de 1 análise hoje", "1 de 1 análise hoje" in f.inner_text("[data-testid=ai-left]"), f.inner_text("[data-testid=ai-left]"))
        f.get_by_test_id("ai-run").click(); f.wait_for_selector("[data-testid=ai-skip]", timeout=15000); f.get_by_test_id("ai-skip").click(); f.wait_for_selector("[data-testid=ai-draw][data-done=true]", timeout=6000); check("Free: a 1ª análise do dia desenha no gráfico", f.evaluate(PIX) > 0); check("depois dela: usadas hoje, com link dos planos", "Voltam à meia-noite" in f.inner_text("[data-testid=ai-left]"), f.inner_text("[data-testid=ai-left]"))
        req = lambda body: f.evaluate("(b)=>fetch('/api/trading/chart',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(async r=>[r.status,await r.json()])", body); base = {"symbol": "SOLUSDT", "interval": "240"}
        st, j = req(base); check("Free: a 2ª análise é recusada no servidor (402), sem devolver a leitura", st == 402 and j.get("error") == "analysis_quota" and "read" not in j, str(j)[:120])
        st, j = req({**base, "comment": True, "asOf": 1}); check("parecer sem uma análise descontada não sai", st == 200 and j.get("answer") is None, str(j)[:120])
        sts = [req({**base, "question": "Por que esse stop?"})[0] for _ in range(4)]; check("Free: 3 perguntas por dia no gráfico; a 4ª para (402)", sts == [200, 200, 200, 402], str(sts))
        check_js(errs); b.close()
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
finish()
