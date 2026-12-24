"""E2E do envio de ordens (Bybit e Binance, real e testnet) com simuladores que verificam a assinatura HMAC.
Cobre: envio desligado por padrão, ligar com confirmação digitada, limites do dono no servidor e no banco, stop opcional (sem stop o risco é a margem),
idempotência, reconciliação quando a resposta se perde, recusa da corretora, cancelamento, proteção na Binance (Algo Service)
e desfazer a entrada se o stop for recusado, ticket na UI mostrando só o que a corretora confirmou. Requer `npm run build`."""
import base64, json, re, subprocess, os, time, urllib.request, shutil
from playwright.sync_api import sync_playwright
from common import *

shutil.rmtree(".next/cache/fetch-cache", ignore_errors=True)
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"
ENV = {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t",
       "REGISTER_RATE_IP_PER_HOUR": "1000", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123", "BROKER_ENC_KEY": base64.b64encode(b"k" * 32).decode(),
       "BYBIT_BASE_URL": X + "/bybitx", "BYBIT_TESTNET_URL": X + "/bybitt", "BINANCE_BASE_URL": X + "/bnx", "BINANCE_FAPI_BASE_URL": X + "/bnf", "BINANCE_FAPI_TESTNET_URL": X + "/bnft",
       "ENGINE_CRYPTO_BASE_URL": X + "/finder", "BYBIT_PUBLIC_URL": X + "/bybitpub", "ORDER_RATE_PER_MIN": "200"}
s1 = start(3979, ENV); B = "http://127.0.0.1:3979"
def mk(path, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + path).read().decode()
def ex(path): return json.loads(mk(path, 4010))
_n = [9700]
def fresh(): _n[0] += 1; return f"ok{_n[0]}@teste.com"
def login(pg, email):
    pg.goto(B + "/login"); pg.wait_for_selector("form"); pg.fill("#email", email); pg.fill("#password", "Senha@123")
    pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=15000); pg.wait_for_load_state("networkidle")
def go(pg, path, sel="main h1"): pg.goto(B + path); pg.wait_for_selector(sel, timeout=25000); pg.wait_for_load_state("networkidle")
def api(pg, method, path, body=None): return pg.evaluate("([m,p,b])=>fetch(p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined}).then(async r=>[r.status,await r.text()])", [method, path, body])
def connect(pg, exch, key, secret, env="live", mode="trade"):
    go(pg, "/corretora?c=new", "[data-testid=bk-form]"); pg.click(f"label:has(input[value={exch}])"); pg.click(f"label:has(input[name=mode][value={mode}])"); pg.click(f"label:has(input[name=env][value={env}])")
    pg.fill("[data-testid=bk-key]", key); pg.fill("[data-testid=bk-secret]", secret); 
    pg.click("[data-testid=bk-connect]"); pg.wait_for_url(re.compile(r"c=[0-9a-f-]{36}"), timeout=25000); pg.wait_for_selector("[data-testid=bk-trading]", timeout=25000); pg.wait_for_load_state("networkidle")
    return re.search(r"c=([0-9a-f-]{36})", pg.url).group(1)
_c = [0]
def cid(): _c[0] += 1; return f"{_c[0]:032x}"
def order(pg, conn, **kw):
    o = {"clientId": cid(), "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.01, "price": None, "stopLoss": 63500, "takeProfit": 65500, "leverage": 3, "confirmed": True}; o.update(kw)
    st, t = api(pg, "POST", f"/api/broker/{conn}/orders", o); return st, json.loads(t), o
try:
    mk("/__reset"); ex("/bybitx/__exmode?reset=1")
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        uP, uM = fresh(), fresh(); mk(f"/__set_plan?email={uP}&plan=pro"); mk(f"/__set_plan?email={uM}&plan=max")
        P = b.new_context(); pp = P.new_page(); login(pp, uP)
        st, _ = api(pp, "POST", "/api/broker/00000000-0000-4000-8000-000000000000/orders", {"clientId": "a" * 32, "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.01, "stopLoss": 1, "leverage": 1, "confirmed": True})
        check("PRO: envio de ordens bloqueado (plano MAX)", st == 403)
        M = b.new_context(viewport={"width": 1366, "height": 900}); pg = M.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:120])); pg.on("dialog", lambda d: d.accept()); login(pg, uM)
        t = connect(pg, "bybit", "TRADEKEYBYBIT001", "TRADESECRETBYBIT1", env="testnet")
        check("conexão testnet: selo 'Testnet' e envio DESLIGADO por padrão", "Testnet" in pg.inner_text("[data-testid=bk-trading]") and pg.inner_text("[data-testid=ts-state]") == "Desligado")
        st, j, _ = order(pg, t); check("com envio desligado, a API recusa (trading_disabled) e nada chega à corretora", st == 400 and j["error"] == "trading_disabled" and not ex("/bybitx/__exstate")["orders"])
        st, j, _ = order(pg, t, confirmed=False); check("sem confirmação explícita no pedido → 400", st == 400)
        check("ligar exige digitar ENVIAR ORDENS", pg.get_by_test_id("ts-on").is_disabled())
        st, _ = api(pg, "PATCH", f"/api/broker/{t}", {"trading": {"enabled": True, "confirm": "sim"}}); check("API também exige a confirmação digitada", st == 400)
        pg.fill("[data-testid=ts-risk]", "20"); pg.fill("[data-testid=ts-lev]", "5"); pg.fill("[data-testid=ts-confirm]", "enviar ordens"); pg.get_by_test_id("ts-on").click()
        pg.wait_for_function("document.querySelector('[data-testid=ts-state]')?.textContent==='Ligado'", timeout=15000)
        check("envio ligado com limites do dono (20 USDT, 5x)", pg.input_value("[data-testid=ts-risk]") == "20" and pg.input_value("[data-testid=ts-lev]") == "5")
        st, j, o = order(pg, t)
        s0 = ex("/bybitx/__exstate"); eo = s0["orders"][0] if s0["orders"] else {}
        check("ordem a mercado executada: status vem da corretora (filled) com stop anexado", st == 201 and j["status"] == "filled" and j["protection"] == "attached" and j["exchangeOrderId"] == eo.get("orderId"), json.dumps(j)[:200])
        check("foi para a TESTNET, com stop/alvo e ID idempotente", eo.get("env") == "testnet" and eo.get("stopLoss") == "63500" and eo.get("takeProfit") == "65500" and eo.get("orderLinkId") == o["clientId"] and eo.get("qty") == "0.01")
        check("alavancagem configurada antes da ordem", any(c["p"] == "/v5/position/set-leverage" and c["b"]["buyLeverage"] == "3" for c in s0["calls"]))
        st2, j2 = api(pg, "POST", f"/api/broker/{t}/orders", o); j2 = json.loads(j2)
        check("reenvio do mesmo pedido não duplica (devolve a ordem existente)", st2 == 200 and j2.get("existing") and j2["id"] == j["id"] and len(ex("/bybitx/__exstate")["orders"]) == 1)
        n0 = len(ex("/bybitx/__exstate")["orders"])
        st, j, _ = order(pg, t, qty=0.05); check("perda estimada acima do limite → risk_limit, nada enviado", st == 400 and j["error"] == "risk_limit")
        st, j, _ = order(pg, t, stopLoss=64500); check("stop acima do preço num long → recusado (stop_crossed)", st == 400 and j["error"] == "stop_crossed")
        st, j, _ = order(pg, t, leverage=6); check("alavancagem acima do limite → leverage_limit", st == 400 and j["error"] == "leverage_limit")
        st, j, _ = order(pg, t, takeProfit=63000); check("alvo do lado errado → recusado", st == 400 and j["error"] == "target_wrong_side")
        st, j, _ = order(pg, t, qty=0.0001); check("abaixo do mínimo do contrato → recusado", st == 400 and j["error"] == "below_min_qty")
        st, j = api(pg, "POST", f"/api/broker/{t}/orders", {"clientId": cid(), "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.001, "leverage": 5, "confirmed": True}); check("margem cruzada sem stop: recusada (a perda não para na margem)", st == 400 and "cross_no_stop" in j, j)
        ex("/bybitx/__exmode?marginMode=ISOLATED_MARGIN")
        st, j = api(pg, "POST", f"/api/broker/{t}/orders", {"clientId": cid(), "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.01, "leverage": 3, "confirmed": True}); check("sem stop: perda máxima = margem, acima do limite → risk_limit", st == 400 and "risk_limit" in j, j)
        st, j = api(pg, "POST", f"/api/broker/{t}/orders", {"clientId": cid(), "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.001, "stopLoss": None, "leverage": 5, "confirmed": True})
        nb = [c for c in ex("/bybitx/__exstate")["calls"] if c["p"] == "/v5/order/create"][-1]["b"] if st == 201 else {}
        check("sem stop dentro do limite: aceita e não envia stop à corretora (TP/SL opcional)", st == 201 and "stopLoss" not in nb, j + str(nb))
        check("nenhuma das ordens recusadas chegou à corretora", len(ex("/bybitx/__exstate")["orders"]) == n0 + 1)   # +1 = a ordem sem stop aceita acima
        st, j, o = order(pg, t, type="limit", price=63000, qty=0.005, stopLoss=62500, takeProfit=64900)
        check("ordem limitada: aceita e ABERTA (não 'executada')", st == 201 and j["status"] == "accepted")
        st, c = api(pg, "POST", f"/api/broker/orders/{j['id']}", {"action": "cancel"}); c = json.loads(c)
        check("cancelar ordem aberta: confirmado pela corretora", st == 200 and c["status"] == "cancelled" and ex("/bybitx/__exstate")["orders"][-1]["orderStatus"] == "Cancelled")
        ex("/bybitx/__exmode?create=drop"); st, j, _ = order(pg, t)
        check("resposta perdida: reconcilia pelo ID e mostra o estado real (filled), sem reenviar", st == 201 and j["status"] == "filled", json.dumps(j)[:160])
        ex("/bybitx/__exmode?create=reject"); st, j, _ = order(pg, t)
        check("corretora recusa (saldo): status 'rejected' com o motivo", st == 201 and j["status"] == "rejected" and "not enough" in (j["error"] or ""))
        ex("/bybitx/__exmode?create=ok")
        # UI: ticket a partir das oportunidades, só mostra 'executada' depois da corretora confirmar
        go(pg, "/oportunidades", "[data-testid=op-run]"); pg.get_by_test_id("op-run").click(); pg.wait_for_selector("[data-testid=setup-card]", timeout=60000)
        pg.get_by_test_id("sc-trade").first.click(); tt = pg.get_by_test_id("trade-ticket")
        check("ticket: conexão com envio ligado, selo Testnet e botão Enviar desabilitado até confirmar", tt.get_by_test_id("tt-env").inner_text() == "Testnet" and tt.get_by_test_id("tt-send").is_disabled())
        tt.get_by_role("checkbox").check(); tt.get_by_test_id("tt-send").click(); pg.wait_for_selector("[data-testid=tt-result]", timeout=30000)
        r = tt.get_by_test_id("tt-result")
        check("após o envio: 'Ordem executada pela corretora' com ID da corretora", r.get_attribute("data-status") == "filled" and "executada pela corretora" in r.inner_text() and "ID na corretora" in r.inner_text(), r.inner_text()[:150])
        last = ex("/bybitx/__exstate")["orders"][-1]
        check("ordem do ticket saiu com stop e alvo do setup", last["symbol"] == "SIGUSDT" and last["stopLoss"] != "" and last["takeProfit"] != "" and last["side"] == "Buy")
        check("botão vira 'Enviada' (sem envio duplo)", tt.get_by_test_id("tt-send").is_disabled() and tt.get_by_test_id("tt-send").inner_text() == "Enviada")
        pg.keyboard.press("Escape")
        go(pg, f"/corretora?c={t}", "[data-testid=bk-sent]")
        rows = pg.locator("[data-testid=bk-sent] tbody tr")
        check("Minha corretora: histórico das ordens com estado confirmado (executada/cancelada/recusada)", rows.count() >= 5 and pg.locator("[data-testid=bk-sent] tr[data-status=filled]").count() >= 3 and pg.locator("[data-testid=bk-sent] tr[data-status=rejected]").count() >= 1 and pg.locator("[data-testid=bk-sent] tr[data-status=cancelled]").count() >= 1)
        pg.get_by_test_id("ts-off").click(); pg.wait_for_function("document.querySelector('[data-testid=ts-state]')?.textContent==='Desligado'", timeout=15000)
        st, j, _ = order(pg, t); check("desligar o envio vale na hora", st == 400 and j["error"] == "trading_disabled")
        # Binance, conta real: stop e alvo pelo Algo Service; se o stop for recusado, a entrada é desfeita
        bn = connect(pg, "binance", "TESTKEYBNTRADE01", "TESTSECRETBNTRAD1", env="live")
        check("conexão real: selo 'Conta real'", "Conta real" in pg.inner_text("[data-testid=bk-trading]"))
        pg.fill("[data-testid=ts-confirm]", "ENVIAR ORDENS"); pg.get_by_test_id("ts-on").click(); pg.wait_for_selector("[data-testid=stepup]", timeout=15000)
        check("conta real sem 2FA: ligar o envio pede para ativar a verificação em duas etapas", "Ative a verificação em duas etapas" in pg.inner_text("[data-testid=stepup]"))
        pg.get_by_role("button", name="Agora não").click()
        st, j = api(pg, "POST", f"/api/broker/{bn}/orders", {"clientId": cid(), "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.001, "stopLoss": 60000, "leverage": 5, "confirmed": True})
        check("API: ordem na conta real sem 2FA → 403 2fa_setup_required", st == 403 and "2fa_setup_required" in str(j), str(j))
        sec = enable_2fa(pg)
        pg.fill("[data-testid=ts-confirm]", "ENVIAR ORDENS"); pg.get_by_test_id("ts-on").click(); pg.wait_for_function("document.querySelector('[data-testid=ts-state]')?.textContent==='Ligado'", timeout=15000)
        st, j, o = order(pg, bn)
        S = ex("/bnf/__exstate"); al = [a for a in S["algos"] if a["clientAlgoId"].startswith(o["clientId"])]
        check("Binance: entrada executada + stop e alvo (STOP_MARKET/TAKE_PROFIT_MARKET, closePosition, preço de marca)", st == 201 and j["status"] == "filled" and j["protection"] == "placed"
              and sorted(a["type"] for a in al) == ["STOP_MARKET", "TAKE_PROFIT_MARKET"] and all(a["closePosition"] == "true" and a["workingType"] == "MARK_PRICE" for a in al), json.dumps(j)[:150])
        check("Binance real: chamadas na URL de produção (não testnet)", all(c.get("env") == "live" for c in S["calls"] if c.get("ex") == "binance"))
        ex("/bnf/__exmode?algo=reject"); st, j, _ = order(pg, bn)
        S = ex("/bnf/__exstate")
        check("stop recusado → posição desfeita na hora (nunca fica sem stop) e status informa", st == 201 and j["status"] == "cancelled" and j["protection"] == "failed" and "desfeita" in (j["error"] or "") and any(c.get("flatten") == "BTCUSDT" for c in S["calls"]))
        ex("/bnf/__exmode?algo=ok")
        # chave somente leitura não liga envio
        ro = connect(pg, "bybit", "TESTKEYBYBIT0001", "TESTSECRETBYBIT0001", mode="read")
        check("chave somente leitura: sem opção de ligar envio", pg.locator("[data-testid=ts-on]").count() == 0 and "somente leitura" in pg.inner_text("[data-testid=bk-trading]"))
        st, j = api(pg, "PATCH", f"/api/broker/{ro}", {"trading": {"enabled": True, "confirm": "ENVIAR ORDENS"}}); check("API: ligar envio numa chave só leitura → trade_permission_required", st == 400 and "trade_permission_required" in j)
        st, lst = api(pg, "GET", "/api/broker/orders"); lst = json.loads(lst)["orders"]
        check("API de histórico: só ordens desta conta, com origem 'site'", st == 200 and len(lst) >= 7 and all(o["source"] == "site" for o in lst))
        mp = b.new_context(viewport={"width": 390, "height": 844}, storage_state=M.storage_state()).new_page(); go(mp, f"/corretora?c={t}", "[data-testid=bk-trading]")
        check("mobile: sem rolagem horizontal na corretora", not mp.evaluate("document.documentElement.scrollWidth > innerWidth + 1"))
        check("sem erros de JS", not errs, "; ".join(errs)[:200])
        b.close()
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
finish()
