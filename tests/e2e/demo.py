"""E2E: CONTA DEMO (troca de conta igual à corretora, saldo escolhido, ordens/alvo/stop/robôs com preços reais simulados),
NOTIFICAÇÕES de trade (sino + aviso na tela) e ALERTAS de preço, e PALETAS de cor. Requer `npm run build`."""
import base64, json, re, subprocess, os, time, urllib.request, uuid
from playwright.sync_api import sync_playwright
from common import *

m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"; K = "k" * 48
ENV = {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t",
       "REGISTER_RATE_IP_PER_HOUR": "1000", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123", "BROKER_ENC_KEY": base64.b64encode(b"k" * 32).decode(), "BOT_SECRET": K}
s1 = start(3986, ENV); B = "http://127.0.0.1:3986"
def mk(path, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + path).read().decode()
def price(sym, p=None): mk(f"/fut/__price?s={sym}" + (f"&p={p}" if p else ""), 4031); time.sleep(5.5)   # cache de 5 s dos preços
def get(path):
    try: r = urllib.request.urlopen(B + path, timeout=90); return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read().decode() or "{}")
def tick(): return get(f"/api/tradebots/tick?k={K}")
def notes(): return json.loads(mk("/__notes"))
def login(pg, email):
    pg.goto(B + "/login"); pg.wait_for_selector("form"); pg.fill("#email", email); pg.fill("#password", "Senha@123")
    pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=15000); pg.wait_for_load_state("networkidle")
def api(pg, method, path, body=None):
    s, t = pg.evaluate("([m,p,b])=>fetch(p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined}).then(async r=>[r.status,await r.text()])", [method, path, body])
    try: return s, json.loads(t)
    except Exception: return s, {}
cid = lambda: uuid.uuid4().hex
try:
    mk("/__reset")
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        login(pg, "ok9901@teste.com")          # plano grátis
        pg.wait_for_selector("[data-testid=acct-switch]"); check("Início: seletor de conta aparece (Conta real)", "Conta real" in pg.inner_text("[data-testid=acct-switch]"))
        pg.click("[data-testid=acct-switch]"); pg.wait_for_selector("[data-testid=acct-sheet]")
        pg.fill("[data-testid=demo-balance]", "5000"); pg.click("[data-testid=demo-create]")
        pg.wait_for_function("document.querySelector('[data-testid=acct-switch]')?.innerText.includes('Conta demo')", timeout=20000)
        pg.wait_for_selector("[data-testid=bal-equity]", timeout=20000)
        check("Início mostra a conta demo com o saldo escolhido", "5.000" in pg.inner_text("[data-testid=bal-equity]") and "DEMO" in pg.inner_text("[data-testid=bal]"), pg.inner_text("[data-testid=bal]")[:200])
        st, j = api(pg, "GET", "/api/broker"); demo = next((c for c in j.get("connections", []) if c["exchange"] == "demo"), None)
        check("conta demo vira uma conexão com envio ligado", demo and demo["trading_enabled"], str(j)[:300])
        D = demo["id"]
        # ordem a mercado com stop e alvo (plano grátis pode operar na demo)
        st, o = api(pg, "POST", f"/api/broker/{D}/orders", {"clientId": cid(), "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.01, "stopLoss": 60000, "takeProfit": 70000, "leverage": 10, "confirmed": True})
        check("ordem a mercado na demo é executada (plano grátis)", st == 201 and o.get("status") == "filled", str(o))
        st, o2 = api(pg, "POST", f"/api/broker/{D}/orders", {"clientId": cid(), "symbol": "ETHUSDT", "side": "long", "type": "limit", "qty": 0.1, "price": 3050, "stopLoss": 2900, "takeProfit": None, "leverage": 5, "confirmed": True})
        check("ordem limite fica aberta", st == 201 and o2.get("status") == "accepted", str(o2))
        st, o3 = api(pg, "POST", f"/api/broker/{D}/orders", {"clientId": cid(), "symbol": "SOLUSDT", "side": "long", "type": "market", "qty": 1000, "stopLoss": 140, "leverage": 1, "confirmed": True})
        check("sem margem a demo recusa como a corretora", st in (201, 400) and (o3.get("status") == "rejected" or o3.get("error")), str(o3))
        pg.wait_for_selector("[data-testid=toast]", timeout=25000); t = pg.inner_text("[data-testid=toasts]")
        check("aviso na tela: ordem executada (demo)", "Ordem executada (demo)" in t and "BTCUSDT" in t, t)
        pg.goto(B + "/corretora"); pg.wait_for_selector("[data-testid=bk-account]")
        body = pg.inner_text("main"); check("Ativos na demo: posição, ordem aberta e selo DEMO", "DEMO" in body and "BTCUSDT" in pg.inner_text("[data-testid=bk-positions]") and "ETHUSDT" in pg.inner_text("[data-testid=bk-orders]"), body[:300])
        # preços se movem: limite executa, alerta dispara, stop fecha
        st, a = api(pg, "POST", "/api/alerts", {"symbol": "BTCUSDT", "op": "below", "price": 62000, "note": "teste"}); check("alerta de preço criado", st == 201)
        price("ETHUSDT", 3000); price("BTCUSDT", 59500); st, j = tick()
        check("agendador roda demo e alertas", st == 200 and j.get("alerts", 0) >= 1 and j.get("demo", 0) >= 1, str(j))
        ns = [n["title"] for n in notes()]
        check("notificações: alerta BTC abaixo, ordem limite executada e stop", any("BTC abaixo de 62.000" in x for x in ns) and any("Ordem executada (demo) · ETHUSDT" in x for x in ns) and any("Stop executado (demo) · BTCUSDT" in x for x in ns), str(ns))
        pg.goto(B + "/notificacoes"); pg.wait_for_selector("[data-testid=trade-alerts]")
        tx = pg.inner_text("main"); check("central de notificações mostra stop e alerta", "Stop executado (demo)" in tx and "BTC abaixo de" in tx, tx[:400])
        check("alerta não repetido fica inativo", "disparou" in pg.inner_text("[data-testid=alert-list]"))
        pg.fill("[aria-label='Preço do alerta']", "75000"); pg.select_option("[aria-label=Condição]", "above"); pg.click("[data-testid=alert-create]")
        pg.wait_for_function("document.querySelector('[data-testid=alert-msg]')?.innerText.includes('acima de')"); check("criar alerta pela tela", "acima de 75.000" in pg.inner_text("[data-testid=alert-msg]"))
        # robô na demo (plano grátis)
        st, r = api(pg, "POST", "/api/tradebots", {"connection_id": D, "type": "dca", "symbol": "SOLUSDT", "params": {"side": "long", "baseUsd": 20, "safetyCount": 2, "stepPct": 2, "stepScale": 1, "volScale": 1.5, "tpPct": 1.5, "slPct": 10, "cycles": 0}, "investment": 40, "leverage": 2, "confirm": "ATIVAR"})
        check("robô DCA criado na demo sem plano MAX", st == 201, str(r)); price("SOLUSDT"); tick()
        st, j = api(pg, "GET", "/api/tradebots"); bot = j["bots"][0]["bot"]
        check("robô da demo em execução", bot["status"] == "running", str(bot)[:200])
        # trocar para a conta real: plano grátis vê o paywall, sem perder a demo
        pg.goto(B + "/corretora"); pg.click("[data-testid=acct-switch]"); pg.click("[data-testid=acct-real]"); pg.wait_for_function("document.querySelector('[data-testid=acct-switch]')?.innerText.includes('Conta real')")
        check("conta real no plano grátis: convite aos planos pagos", "Pro e Max" in pg.inner_text("main"))
        st, _ = api(pg, "POST", f"/api/broker/{D}/orders", {"clientId": cid(), "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.01, "stopLoss": 55000, "leverage": 10, "confirmed": True})
        check("ordens na conexão demo seguem permitidas pelo ID", st == 201)
        # reiniciar a demo
        pg.click("[data-testid=acct-switch]"); pg.fill("[data-testid=demo-balance]", "1000"); pg.click("[data-testid=demo-reset]"); pg.click("[data-testid=demo-create]")
        pg.wait_for_selector("[data-testid=bk-equity]", timeout=20000); check("reiniciar a demo zera com o novo saldo", "1.000,00" in pg.inner_text("[data-testid=bk-equity]"), pg.inner_text("[data-testid=bk-equity]"))
        st, j = api(pg, "GET", "/api/tradebots"); check("reiniciar para os robôs da demo", j["bots"][0]["bot"]["status"] == "stopped")
        check("mobile: sem rolagem horizontal em Ativos", not pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1"))
        # paletas
        pg.goto(B + "/perfil"); pg.wait_for_selector("[data-testid=palette]"); pg.click("[data-testid=palette] [data-accent=blue]")
        acc = pg.evaluate("[document.documentElement.dataset.accent, getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()]")
        check("paleta azul aplica na hora", acc[0] == "blue" and acc[1].lower() == "#3b82f6", str(acc))
        pg.reload(); check("paleta fica salva após recarregar", pg.evaluate("document.documentElement.dataset.accent") == "blue")
        pg.goto(B + "/trade"); pg.wait_for_selector("[data-testid=acct-switch]"); pg.click("[data-testid=view-trade]"); pg.wait_for_timeout(1500)
        pg.locator("[data-testid=tpsl]").first.check(); pg.screenshot(path="/tmp/demo_trade_blue.png")
        st, _ = api(pg, "POST", f"/api/broker/{D}/orders", {"clientId": cid(), "symbol": "ETHUSDT", "side": "long", "type": "market", "qty": 0.05, "stopLoss": 2800, "takeProfit": 3400, "leverage": 5, "confirmed": True})
        pg.reload(); pg.click("[data-testid=view-trade]"); pg.wait_for_selector("[data-testid=pos-card]", timeout=20000); pg.locator("[data-testid=pos-card]").scroll_into_view_if_needed(); pg.screenshot(path="/tmp/demo_pos.png")
        pg.get_by_test_id("pos-trailing").click(); sh = pg.locator("[data-testid=pos-sheet]"); sh.get_by_label("Distância do trailing").fill("30"); sh.get_by_test_id("sheet-confirm").click(); pg.wait_for_selector("[data-testid=pos-sheet]", state="detached", timeout=20000)
        pg.wait_for_function("document.querySelector('[data-testid=pos-tpsl-row]')?.innerText.includes('Trailing')", timeout=15000); check("demo: trailing stop na posição", "Trailing" in pg.inner_text("[data-testid=pos-tpsl-row]"))
        pg.goto(B + "/perfil"); pg.click("[data-testid=palette] [data-accent=gold]"); check("volta ao dourado", pg.evaluate("document.documentElement.dataset.accent") is None)
        check_js(errs); b.close()
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
finish()
