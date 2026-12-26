"""E2E: funções do Operar estilo Bybit — modo de margem real (cruzada/isolada), mudar alavancagem da posição, adicionar margem,
TP/SL parcial (condicional reduce-only), ordem condicional (gatilho) e histórico de ordens com filtros. Requer `npm run build`."""
import base64, json, re, subprocess, os, time, urllib.request, uuid
from playwright.sync_api import sync_playwright
from common import *
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"
ENV = {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t", "REGISTER_RATE_IP_PER_HOUR": "1000",
       "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123", "BROKER_ENC_KEY": base64.b64encode(b"k" * 32).decode(), "BYBIT_BASE_URL": X + "/bybitx", "BYBIT_TESTNET_URL": X + "/bybitt"}
s1 = start(3991, ENV); B = "http://127.0.0.1:3991"
def mk(path, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + path).read().decode()
def ex(path): return json.loads(mk(path, 4010))
def calls(p): return [c["b"] for c in ex("/bybitx/__exstate")["calls"] if c["p"] == p]
def login(pg, email):
    pg.goto(B + "/login"); pg.wait_for_selector("form"); pg.fill("#email", email); pg.fill("#password", "Senha@123")
    pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=15000); pg.wait_for_load_state("networkidle")
def api(pg, method, path, body=None):
    s, t = pg.evaluate("([m,p,b])=>fetch(p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined}).then(async r=>[r.status,await r.text()])", [method, path, body])
    try: return s, json.loads(t)
    except Exception: return s, {}
def sheet_ok(pg): pg.locator("[data-testid=pos-sheet] [data-testid=sheet-confirm]").click(); pg.wait_for_selector("[data-testid=pos-sheet]", state="detached", timeout=20000)
try:
    mk("/__reset"); ex("/bybitx/__exmode?reset=1")
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        email = "ok6601@teste.com"; mk(f"/__set_plan?email={email}&plan=max")
        pg = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True).new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        login(pg, email)
        pg.goto(B + "/corretora?c=new"); pg.wait_for_selector("[data-testid=bk-form]"); pg.click("label:has(input[value=bybit])"); pg.click("label:has(input[name=mode][value=trade])"); pg.click("label:has(input[name=env][value=live])")
        pg.fill("[data-testid=bk-key]", "TRADEKEYBYBIT001"); pg.fill("[data-testid=bk-secret]", "TRADESECRETBYBIT1"); pg.click("[data-testid=bk-connect]"); pg.wait_for_url(re.compile(r"c=[0-9a-f-]{36}"), timeout=25000)
        conn = re.search(r"c=([0-9a-f-]{36})", pg.url).group(1); enable_2fa(pg)
        api(pg, "PATCH", f"/api/broker/{conn}", {"trading": {"enabled": True, "confirm": "ENVIAR ORDENS", "maxRiskUsd": 500, "maxLeverage": 20}})
        st, j = api(pg, "POST", f"/api/broker/{conn}/orders", {"clientId": uuid.uuid4().hex, "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.02, "stopLoss": 60000, "leverage": 5, "confirmed": True}); check("posição aberta", st == 201, str(j))
        ex("/bybitx/__exmode?marginMode=ISOLATED_MARGIN")
        pg.goto(B + "/trade?s=BTCUSDT"); pg.click("[data-testid=view-trade]"); pg.wait_for_selector("[data-testid=pos-card]", timeout=20000)
        check("modo de margem vem da corretora (Isolada 5x)", "Isolada 5x" in pg.inner_text("[data-testid=pos-lev]"), pg.inner_text("[data-testid=pos-lev]"))
        # alavancagem
        pg.click("[data-testid=pos-lev]"); pg.select_option("[aria-label='Nova alavancagem']", "10"); check("folha mostra margem e liquidação novas", "Liquidação aprox." in pg.inner_text("[data-testid=pos-sheet]")); sheet_ok(pg)
        lv = calls("/v5/position/set-leverage")[-1]; check("alavancagem da posição alterada na corretora (10x)", lv["buyLeverage"] == "10" and lv["symbol"] == "BTCUSDT", json.dumps(lv))
        st, j = api(pg, "POST", f"/api/broker/{conn}/positions", {"action": "leverage", "symbol": "BTCUSDT", "leverage": 30, "confirmed": True}); check("alavancagem acima do limite da conexão é recusada", st == 400 and j.get("error") == "leverage_limit", str(j))
        # margem isolada
        pg.click("[data-testid=pos-margin]"); pg.fill("[aria-label='Valor da margem']", "25"); sheet_ok(pg)
        am = (ex("/bybitx/__exstate").get("calls") and calls("/v5/position/add-margin")); check("adicionar margem (isolada) enviado", am and am[-1]["margin"] == "25.00", json.dumps(am[-1] if am else {}))
        # TP/SL parcial
        pg.click("[data-testid=pos-set-tpsl]"); pg.click("[data-testid=tpsl-partial]"); pg.get_by_role("button", name="50% da posição").click()
        pg.fill("[aria-label='Take profit da posição']", "68000"); pg.fill("[aria-label='Stop loss da posição']", "62000"); sheet_ok(pg)
        cr = calls("/v5/order/create")[-2:]
        check("TP/SL parcial: duas ordens condicionais reduce-only de 50% (0,01)", len(cr) == 2 and all(c.get("triggerPrice") and c.get("reduceOnly") is True and c["qty"] == "0.01" and c["side"] == "Sell" for c in cr) and {c["triggerPrice"] for c in cr} == {"68000", "62000"}, json.dumps(cr))
        check("gatilho na direção certa (alvo sobe=1, stop cai=2)", {c["triggerPrice"]: c["triggerDirection"] for c in cr} == {"68000": 1, "62000": 2})
        # ordem condicional pelo formulário
        frm = pg.locator(".tt-c"); frm.get_by_label("Tipo de ordem").select_option("conditional"); frm.get_by_label("Preço de gatilho").fill("66000"); frm.get_by_label("Quantidade").fill("0.005")
        check("condicional desliga TP/SL e explica", frm.locator("[data-testid=tpsl]").is_disabled() and "Abre a mercado quando" in frm.inner_text())
        frm.locator(".tt-go.tt-long").click(); pg.locator(".tt-modal").wait_for(); check("confirmação mostra o gatilho", "dispara em 66000" in pg.inner_text(".tt-modal"))
        pg.locator(".tt-modal button", has_text=re.compile("Enviar")).last.click(); pg.wait_for_selector(".tt-modal", state="detached", timeout=20000)
        co = calls("/v5/order/create")[-1]; check("ordem condicional enviada: mercado com gatilho acima (direção 1)", co["orderType"] == "Market" and co["triggerPrice"] == "66000" and co["triggerDirection"] == 1 and "price" not in co, json.dumps(co))
        n0 = sum(1 for o in ex("/bybitx/__exstate")["orders"] if o["orderStatus"] == "Filled"); mk("/bybitx/__mark?s=BTCUSDT&p=66100", 4010)
        check("quando o preço cruza o gatilho, a ordem executa", sum(1 for o in ex("/bybitx/__exstate")["orders"] if o["orderStatus"] == "Filled") > n0)
        # histórico de ordens
        pg.get_by_role("tab", name="Histórico de ordens").click(); pg.wait_for_selector("[data-testid=order-log]")
        rows = pg.locator("[data-testid=olog-row]").count(); t = pg.inner_text("[data-testid=order-log]")
        check("histórico lista as ordens com tipo e conta", rows >= 2 and "Condicional" in t and "Mercado" in t and "Real" in t, t[:300])
        pg.locator("[data-testid=order-log] .chip", has_text="Canceladas/recusadas").click(); check("filtro de status funciona", pg.locator("[data-testid=olog-row]").count() < rows)
        check("mobile: sem rolagem horizontal", not pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1"))
        # demo: alavancagem e condicional
        pg.goto(B + "/"); pg.click("[data-testid=acct-switch]"); pg.fill("[data-testid=demo-balance]", "5000"); pg.click("[data-testid=demo-create]"); pg.wait_for_function("document.querySelector('[data-testid=acct-switch]')?.innerText.includes('Conta demo')", timeout=20000)
        st, j = api(pg, "GET", "/api/broker"); D = next(c["id"] for c in j["connections"] if c["exchange"] == "demo")
        api(pg, "POST", f"/api/broker/{D}/orders", {"clientId": uuid.uuid4().hex, "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.01, "leverage": 5, "confirmed": True})
        st, j = api(pg, "POST", f"/api/broker/{D}/positions", {"action": "leverage", "symbol": "BTCUSDT", "leverage": 10, "confirmed": True}); check("demo: muda alavancagem da posição", st == 200, str(j))
        st, j = api(pg, "POST", f"/api/broker/{D}/positions", {"action": "margin", "symbol": "BTCUSDT", "amount": 10, "confirmed": True}); check("demo (cruzada): adicionar margem explica que é só isolada", st == 400 and j.get("error") == "not_isolated", str(j))
        st, j = api(pg, "POST", f"/api/broker/{D}/orders", {"clientId": uuid.uuid4().hex, "symbol": "ETHUSDT", "side": "short", "type": "conditional", "price": 3000, "qty": 0.1, "leverage": 5, "confirmed": True})
        check("demo: ordem condicional fica aguardando o gatilho", st == 201 and j.get("status") == "accepted", str(j))
        check_js(errs); b.close()
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
finish()
