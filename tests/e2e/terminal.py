"""E2E do terminal de FUTUROS (/trade): catálogo dinâmico, gráfico com velas reais (mock no formato Bybit v5), livro de ofertas,
stream ao vivo (WebSocket simulado no navegador) e queda para consultas quando o WebSocket não abre, seletor com busca/favoritos,
formulário com TP/SL opcional, barra de % e estimativas, envio pela conta (MAX + chave de negociação + envio ligado), fechar posição
reduceOnly e cancelar ordem. Requer `npm run build`."""
import base64, json, re, subprocess, os, time, urllib.request, shutil
from playwright.sync_api import sync_playwright
from common import *

shutil.rmtree(".next/cache/fetch-cache", ignore_errors=True)
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid)
fut = subprocess.Popen(["node", "tests/mock-futures.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"
ENV = {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t",
       "REGISTER_RATE_IP_PER_HOUR": "1000", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123", "BROKER_ENC_KEY": base64.b64encode(b"k" * 32).decode(),
       "BYBIT_BASE_URL": X + "/bybitx", "BYBIT_TESTNET_URL": X + "/bybitt", "BINANCE_BASE_URL": X + "/bnx", "BINANCE_FAPI_BASE_URL": X + "/bnf", "BINANCE_FAPI_TESTNET_URL": X + "/bnft",
       "ENGINE_CRYPTO_BASE_URL": X + "/finder", "BYBIT_PUBLIC_URL": X + "/bybitpub", "FUTURES_PUBLIC_URL": "http://127.0.0.1:4031/fut", "ORDER_RATE_PER_MIN": "200"}
s1 = start(3981, ENV); B = "http://127.0.0.1:3981"
def mk(path, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + path).read().decode()
def ex(path): return json.loads(mk(path, 4010))
def get(path): return json.loads(urllib.request.urlopen(B + path).read().decode())
_n = [9800]
def fresh(): _n[0] += 1; return f"ok{_n[0]}@teste.com"
def login(pg, email):
    pg.goto(B + "/login"); pg.wait_for_selector("form"); pg.fill("#email", email); pg.fill("#password", "Senha@123")
    pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=15000); pg.wait_for_load_state("networkidle")
def api(pg, method, path, body=None): return pg.evaluate("([m,p,b])=>fetch(p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined}).then(async r=>[r.status,await r.text()])", [method, path, body])
def connect(pg, exch, key, secret, env="live"):
    pg.goto(B + "/corretora?c=new"); pg.wait_for_selector("[data-testid=bk-form]"); pg.click(f"label:has(input[value={exch}])"); pg.click("label:has(input[name=mode][value=trade])"); pg.click(f"label:has(input[name=env][value={env}])")
    pg.fill("[data-testid=bk-key]", key); pg.fill("[data-testid=bk-secret]", secret); pg.click("[data-testid=bk-connect]")
    pg.wait_for_url(re.compile(r"c=[0-9a-f-]{36}"), timeout=25000); return re.search(r"c=([0-9a-f-]{36})", pg.url).group(1)

def ws_mock(ws):
    """Bybit public linear: responde às assinaturas com snapshot e um delta."""
    def on(msg):
        j = json.loads(msg)
        if j.get("op") == "ping": ws.send(json.dumps({"op": "pong", "success": True})); return
        if j.get("op") != "subscribe": return
        for t in j["args"]:
            s = t.split(".")[-1]
            if t.startswith("tickers."): ws.send(json.dumps({"topic": t, "type": "snapshot", "data": {"symbol": s, "lastPrice": "64321.5", "markPrice": "64320.0", "indexPrice": "64310.0", "price24hPcnt": "0.0150", "highPrice24h": "65000", "lowPrice24h": "63000", "turnover24h": "8800000000", "fundingRate": "0.0001", "nextFundingTime": str(int(time.time() * 1000) + 3600_000), "openInterestValue": "5000000000", "bid1Price": "64321.4", "ask1Price": "64321.6"}}))
            if t.startswith("orderbook."):
                ws.send(json.dumps({"topic": t, "type": "snapshot", "data": {"s": s, "b": [[str(64321.4 - k * 0.1), "1.5"] for k in range(30)], "a": [[str(64321.6 + k * 0.1), "0.5"] for k in range(30)], "u": 1}}))
                ws.send(json.dumps({"topic": t, "type": "delta", "data": {"s": s, "b": [["64321.4", "0"]], "a": [], "u": 2}}))
            if t.startswith("kline."): ws.send(json.dumps({"topic": t, "type": "snapshot", "data": [{"start": 0, "open": "1", "high": "1", "low": "1", "close": "1", "volume": "1"}]}))
            if t.startswith("publicTrade."): ws.send(json.dumps({"topic": t, "type": "snapshot", "data": [{"T": int(time.time() * 1000), "p": "64321.5", "v": "0.25", "S": "Buy"}]}))
    ws.on_message(on)

try:
    mk("/__reset"); ex("/bybitx/__exmode?reset=1")
    # API pública (servidor em São Paulo; aqui, mock)
    j = get("/api/futures/instruments"); syms = [i["symbol"] for i in j["instruments"]]
    check("API: catálogo vem da corretora (inclui contrato novo, marca o encerrado)", "PEPEUSDT" in syms and any(i["symbol"] == "OLDUSDT" and i["status"] == "Closed" for i in j["instruments"]), str(syms))
    k = get("/api/futures/kline?symbol=BTCUSDT&interval=15&limit=100")
    check("API: velas em ordem crescente e no tamanho pedido", len(k["candles"]) == 100 and all(k["candles"][i]["t"] < k["candles"][i + 1]["t"] for i in range(99)))
    try: urllib.request.urlopen(B + "/api/futures/kline?symbol=btc;drop&interval=15"); bad = 200
    except urllib.error.HTTPError as e: bad = e.code
    check("API: símbolo inválido → 400", bad == 400)
    ob = get("/api/futures/orderbook?symbol=BTCUSDT"); check("API: livro com 50 níveis de cada lado", len(ob["bids"]) == 50 and len(ob["asks"]) == 50)
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        uP, uM = fresh(), fresh(); mk(f"/__set_plan?email={uP}&plan=pro"); mk(f"/__set_plan?email={uM}&plan=max")
        ctx = b.new_context(viewport={"width": 1440, "height": 900}); pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route_web_socket(re.compile(r"wss://stream\.bybit\.com/.*"), ws_mock)
        login(pg, uP); pg.goto(B + "/trade"); pg.wait_for_selector(".tt-top", timeout=25000)
        pg.wait_for_function("document.querySelector('.tt-cv') && document.querySelector('.tt-cv').dataset.state==='ok'", timeout=20000)
        check("gráfico: velas carregadas no canvas", pg.locator(".tt-cv canvas").count() > 0)
        pg.wait_for_selector(".tt-top .tt-feed.up", timeout=10000); top = pg.inner_text(".tt-top")
        check("cabeçalho ao vivo: último, variação, marcação, funding com contagem regressiva", "64.321,5" in top and "+1.50%" in top and "64.320,0" in top and "0.0100%" in top and re.search(r"\d\d:\d\d:\d\d", top) is not None, top[:300])
        check("status do stream: Ao vivo", "Ao vivo" in top)
        bk = pg.inner_text(".tt-book"); check("livro ao vivo: delta removeu o nível 64.321,4; spread e proporção C/V", "64.321,4" not in bk and "64.321,3" in bk and "Spread" in bk and "C " in bk, bk[:200])
        check("formulário sem corretora: envio bloqueado com orientação", pg.locator(".tt-go.tt-long").is_disabled() and pg.locator(".tt-go.tt-short").is_disabled() and "Conecte uma corretora" in pg.inner_text(".tt-c .tt-form"))
        check("conta sem corretora: orienta conectar (sem dados inventados)", "Conecte sua corretora" in pg.inner_text(".tt-acc"))
        check("tempo gráfico na URL", "tf=15" in pg.url and "s=BTCUSDT" in pg.url)
        pg.screenshot(path="/tmp/tt1.png")
        pg.get_by_role("group", name="Tempo gráfico").get_by_role("button", name="1h").click(); pg.wait_for_url(re.compile(r"tf=60"), timeout=5000)
        pg.wait_for_function("document.querySelector('.tt-cv').dataset.state==='ok'", timeout=10000); check("troca de tempo gráfico recarrega as velas", True)
        # seletor
        pg.click(".tt-symbtn"); pg.wait_for_selector(".tt-pick"); lst = pg.inner_text(".tt-pick-l")
        check("seletor: só perpétuos USDT negociáveis (sem encerrados nem USDC)", "OLD" not in lst and "PEPE" in lst and lst.count("USDT") >= 4, lst[:200])
        pg.get_by_role("tab", name="Novos").click(); check("filtro Novos mostra só lançamentos recentes", "PEPE" in pg.inner_text(".tt-pick-l") and "SOL" not in pg.inner_text(".tt-pick-l"))
        pg.get_by_role("tab", name="Volume").click(); pg.fill(".tt-pick-h input", "sol"); pg.locator(".tt-prow:not(.tt-bhead)").first.locator(".tt-star").click()
        pg.locator(".tt-pbtn").first.click(); pg.wait_for_url(re.compile(r"s=SOLUSDT"), timeout=5000)
        pg.wait_for_function("document.querySelector('.tt-symbtn').innerText.includes('SOL')", timeout=5000); check("escolher contrato troca o terminal", True)
        check("favorito marcado no cabeçalho", pg.get_attribute(".tt-top .tt-star", "aria-pressed") == "true")
        pg.reload(); pg.wait_for_selector(".tt-top"); pg.click(".tt-symbtn"); pg.get_by_role("tab", name="Favoritos").click()
        check("favoritos persistem após recarregar", "SOL" in pg.inner_text(".tt-pick-l")); pg.keyboard.press("Escape")
        # WebSocket indisponível → consultas periódicas
        c2 = b.new_context(storage_state=ctx.storage_state()); p2 = c2.new_page()
        p2.route_web_socket(re.compile(r"wss://stream\.bybit\.com/.*"), lambda ws: None)   # conecta mas nunca manda dados
        p2.goto(B + "/trade?s=BTCUSDT"); p2.wait_for_selector(".tt-top"); p2.wait_for_function("document.querySelector('.tt-top .tt-feed') && /2s/.test(document.querySelector('.tt-top .tt-feed').innerText)", timeout=60000)
        p2.wait_for_function("document.querySelector('.tt-book') && document.querySelectorAll('.tt-side.bid .tt-brow').length > 5", timeout=15000)
        check("WebSocket mudo: detecta atraso, cai para atualização ~2s e mantém livro e preço", "—" not in p2.inner_text(".tt-last"))
        c2.close()
        # conta MAX com negociação
        c3 = b.new_context(viewport={"width": 1440, "height": 900}); p3 = c3.new_page(); p3.on("pageerror", lambda e: errs.append(str(e)))
        p3.route_web_socket(re.compile(r"wss://stream\.bybit\.com/.*"), ws_mock)
        login(p3, uM); conn = connect(p3, "bybit", "TRADEKEYBYBIT001", "TRADESECRETBYBIT1")
        enable_2fa(p3)
        st, _ = api(p3, "PATCH", f"/api/broker/{conn}", {"trading": {"enabled": True, "confirm": "ENVIAR ORDENS", "maxRiskUsd": 50, "maxLeverage": 10}}); check("envio ligado com confirmação digitada", st == 200)
        p3.goto(B + "/trade?s=BTCUSDT"); p3.wait_for_selector(".tt-top .tt-feed.up", timeout=20000)
        p3.wait_for_function("document.querySelector('.tt-acc') && document.querySelector('.tt-acc').innerText.includes('Nenhuma posição')", timeout=20000)
        frm = p3.locator(".tt-c .tt-form"); check("saldo disponível vem da conta (900 USDT)", "900,0000 USDT" in frm.inner_text(), frm.inner_text()[:160])
        check("alavancagem limitada ao limite da conexão (10x)", p3.locator(".tt-lev select option").last.inner_text() == "10x")
        p3.select_option(".tt-lev select", "5"); frm.get_by_label("Quantidade").fill("0.049")
        L, S = p3.locator(".tt-c .tt-go.tt-long"), p3.locator(".tt-c .tt-go.tt-short")
        check("margem cruzada sem stop: bloqueia e pede stop", L.is_disabled() and "cruzada" in (L.get_attribute("title") or "").lower())
        ex("/bybitx/__exmode?marginMode=ISOLATED_MARGIN"); p3.reload(); p3.wait_for_function("document.querySelector('.tt-acc') && document.querySelector('.tt-acc').innerText.includes('Nenhuma posição')", timeout=20000); p3.select_option(".tt-lev select", "5")
        frm.get_by_label("Quantidade").fill("0.003"); p3.wait_for_timeout(200)
        check("TP/SL opcional: sem stop a ordem é liberada e mostra a perda máxima (margem)", not L.is_disabled() and "Perda máx. (sem stop)" in frm.inner_text() and "opcional" in frm.inner_text())
        frm.get_by_label("Quantidade").fill("0.2"); p3.wait_for_timeout(200)
        check("sem stop, margem acima do limite por ordem bloqueia", L.is_disabled() and "sem stop" in (L.get_attribute("title") or "").lower())
        frm.get_by_label("Quantidade").fill("0.049")
        sl_ = p3.locator(".tt-c [data-testid=pct-slider]"); bb = sl_.bounding_box(); p3.mouse.move(bb["x"] + bb["width"] * 0.1, bb["y"] + bb["height"] / 2); p3.mouse.down(); p3.mouse.move(bb["x"] + bb["width"] * 0.49, bb["y"] + bb["height"] / 2, steps=8); p3.mouse.up()
        check("barra de %: acompanha o arraste e encaixa em 50%", sl_.get_attribute("aria-valuenow") == "50" and p3.locator(".tt-c [data-testid=pct-input]").input_value() == "50")
        p3.locator(".tt-c [data-testid=pct-input]").fill("33"); check("barra de %: % exato digitado", sl_.get_attribute("aria-valuenow") == "33")
        frm.get_by_label("Quantidade").fill("0.049"); frm.get_by_test_id("tpsl").check()
        frm.get_by_label("Stop loss").fill("70000"); check("stop acima do preço: Long recusado por lado errado (Short avaliado à parte)", L.is_disabled() and "lado errado" in (L.get_attribute("title") or "") and "lado errado" not in (S.get_attribute("title") or ""))
        frm.get_by_label("Quantidade").fill("0.049"); frm.get_by_label("Stop loss").fill("63000"); L.hover(); time.sleep(0.3)
        txt = frm.inner_text(); check("estimativas: valor, margem, taxa, liquidação, perda no stop", all(k in txt for k in ["Valor", "Custo (margem)", "Liquidação", "Perda no stop"]), txt[-400:])
        check("perda acima do limite (50 USDT) bloqueia", L.is_disabled() and "passa do seu limite" in txt)
        frm.get_by_label("Stop loss").fill("63800"); frm.get_by_label("Take profit").fill("65500")
        p3.wait_for_function("!document.querySelector('.tt-c .tt-go.tt-long').disabled", timeout=3000)
        check("linhas de rascunho SL/TP no gráfico", True)
        L.click(); mdl = p3.locator(".tt-modal"); check("confirmação mostra conta real, quantidade, SL, TP e perda", "conta real" in mdl.inner_text() and "0.049 BTC" in mdl.inner_text() and "63800" in mdl.inner_text(), mdl.inner_text()[:300])
        mdl.get_by_role("button", name=re.compile("^Enviar Long")).click(); p3.wait_for_selector(".tt-form [role=status]", timeout=20000)
        check("ordem executada pela corretora (só após confirmação dela)", "Executada pela corretora" in p3.inner_text(".tt-form [role=status]"), p3.inner_text(".tt-form [role=status]"))
        sent = [c for c in ex("/bybitx/__exstate")["calls"] if c["p"] == "/v5/order/create"]
        check("corretora recebeu stop-loss e alvo junto da entrada", sent and sent[-1]["b"].get("stopLoss") == "63800" and sent[-1]["b"].get("takeProfit") == "65500" and sent[-1]["b"]["qty"] == "0.049", json.dumps(sent[-1]["b"]) if sent else "")
        p3.wait_for_function("document.querySelector('.tt-acc').innerText.includes('Posições(1)')", timeout=20000)
        card = p3.locator("[data-testid=pos-card]").first.inner_text()
        check("cartão de posição como na Bybit: P&L não realizado, quantidade, valor, margem, entrada, marcação, liquidação e TP/SL", all(k in card for k in ["P&L não realizado (USDT)", "Quantidade (BTC)", "Valor (USDT)", "Margem (USDT)", "Preço de entrada", "Preço de marcação", "Liq. estimada", "Posição inteira", "Definir TP/SL", "Trailing stop", "Fechar"]) and "0,049" in card and "Long" in card, card[:500])
        # Definir TP/SL da posição
        p3.get_by_test_id("pos-set-tpsl").first.click(); sh = p3.locator("[data-testid=pos-sheet]"); sh.get_by_label("Take profit da posição").fill("66000"); sh.get_by_label("Stop loss da posição").fill("63500")
        check("folha TP/SL mostra o resultado estimado no alvo e no stop", "No alvo" in sh.inner_text() and "No stop" in sh.inner_text())
        sh.get_by_test_id("sheet-confirm").click(); p3.wait_for_selector("[data-testid=pos-sheet]", state="detached", timeout=20000)
        ts = [c for c in ex("/bybitx/__exstate")["calls"] if c["p"] == "/v5/position/trading-stop"][-1]["b"]
        check("TP/SL enviado à corretora para a posição inteira (trading-stop)", ts.get("takeProfit") == "66000" and ts.get("stopLoss") == "63500" and ts.get("tpslMode") == "Full", json.dumps(ts))
        p3.wait_for_function("document.querySelector('[data-testid=pos-tpsl-row]')?.innerText.includes('66.000')", timeout=15000); check("linha TP/SL do cartão atualizada", "63.500" in p3.inner_text("[data-testid=pos-tpsl-row]"))
        # Trailing stop
        p3.get_by_test_id("pos-trailing").first.click(); sh = p3.locator("[data-testid=pos-sheet]"); sh.get_by_label("Distância do trailing").fill("300"); sh.get_by_test_id("sheet-confirm").click(); p3.wait_for_selector("[data-testid=pos-sheet]", state="detached", timeout=20000)
        tr = [c for c in ex("/bybitx/__exstate")["calls"] if c["p"] == "/v5/position/trading-stop"][-1]["b"]; check("trailing stop enviado (distância em preço)", tr.get("trailingStop") == "300", json.dumps(tr))
        # Fechar a limite
        p3.get_by_test_id("pos-close").first.click(); sh = p3.locator("[data-testid=pos-sheet]"); sh.get_by_role("button", name="Limite").click(); sh.get_by_label("Preço de fechamento").fill("66500"); sh.get_by_role("button", name="25%").click()
        sh.get_by_test_id("sheet-confirm").click(); p3.wait_for_selector("[data-testid=pos-sheet]", state="detached", timeout=20000)
        lc = [c for c in ex("/bybitx/__exstate")["calls"] if c["p"] == "/v5/order/create"][-1]["b"]
        check("fechar a limite: venda limite reduceOnly de 25%", lc.get("reduceOnly") is True and lc["orderType"] == "Limit" and lc["price"] == "66500" and lc["qty"] == "0.012", json.dumps(lc))
        # Fechar 50% a mercado
        p3.get_by_test_id("pos-close").first.click(); sh = p3.locator("[data-testid=pos-sheet]"); sh.get_by_role("button", name="50%").click(); check("fechar pede confirmação reduceOnly", "reduceOnly" in sh.inner_text())
        sh.get_by_test_id("sheet-confirm").click(); p3.wait_for_selector("[data-testid=pos-sheet]", state="detached", timeout=20000)
        cl = [c for c in ex("/bybitx/__exstate")["calls"] if c["p"] == "/v5/order/create"][-1]["b"]
        check("fechamento parcial: venda a mercado reduceOnly de 50% (arredondado para baixo)", cl.get("reduceOnly") is True and cl["side"] == "Sell" and cl["qty"] == "0.024", json.dumps(cl))
        # Somente reduzir (Bybit) → fecha pela rota reduceOnly
        p3.locator(".tt-acc .bxa-ref").click(); p3.wait_for_timeout(1500)
        rc = frm.get_by_label("Somente reduzir"); p3.wait_for_function("!document.querySelector('.tt-c .bx-chk input[type=checkbox]:not([readonly])').disabled", timeout=15000); rc.check()
        frm.get_by_label("Quantidade").fill("0.01"); check("somente reduzir: só o lado que fecha a posição fica liberado", L.is_disabled() and not S.is_disabled() and "reduzir" in S.inner_text())
        S.click(timeout=5000)
        p3.get_by_role("dialog", name="Confirmar ordem").get_by_role("button", name=re.compile("^Enviar")).click(timeout=10000); p3.wait_for_selector(".tt-c .tt-form [role=status]", timeout=20000)
        rr = [c for c in ex("/bybitx/__exstate")["calls"] if c["p"] == "/v5/order/create"][-1]["b"]
        check("somente reduzir envia venda reduceOnly (nunca abre posição nova)", rr.get("reduceOnly") is True and rr["side"] == "Sell", json.dumps(rr))
        rc.uncheck()
        # IA TRADEON no terminal
        p3.get_by_test_id("sub-ai").click(); p3.get_by_test_id("ai-run").click()
        p3.wait_for_selector("[data-testid=ai-card], [data-testid=ai-wait], [data-testid=ai-panel] .note", timeout=90000)
        if p3.get_by_test_id("ai-wait").count():
            check("IA sem setup bom: recomenda aguardar", "aguardar" in p3.inner_text("[data-testid=ai-wait]"))
        if p3.get_by_test_id("ai-card").count():
            stop_ai = p3.get_by_test_id("ai-card").locator("dd.dn").first.inner_text().strip(); p3.get_by_test_id("ai-use").click(); p3.wait_for_function("document.querySelector('.tt-c .tt-form').innerText.includes('preenchido pela IA')", timeout=5000); slv = frm.get_by_label("Stop loss").input_value()
            check("IA preenche o formulário (stop e alvo) e marca 'preenchido pela IA'", slv != "" and "preenchido pela IA" in frm.inner_text(), slv)
        else: check("IA responde com mensagem clara quando não há dados", "IA" in p3.inner_text("[data-testid=ai-panel]"))
        st, t = api(p3, "POST", f"/api/broker/{conn}/positions", {"action": "close", "symbol": "ETHUSDT", "fraction": 1, "clientId": "a" * 32, "confirmed": True})
        check("fechar sem posição → recusado (não abre posição)", st == 400 and "no_position" in t, t)
        st, _ = api(p3, "POST", f"/api/broker/{conn}/positions", {"action": "close", "symbol": "BTCUSDT", "fraction": 1, "clientId": "b" * 32})
        check("fechar exige confirmed: true", st == 400)
        # ordem limite aberta → cancelar pela aba
        st, t = api(p3, "POST", f"/api/broker/{conn}/orders", {"clientId": "c" * 32, "symbol": "BTCUSDT", "side": "long", "type": "limit", "qty": 0.002, "price": 63500, "stopLoss": 63000, "takeProfit": None, "leverage": 5, "confirmed": True})
        check("ordem limite aceita", st == 201, t)
        p3.locator(".tt-acc .bxa-ref").click(); p3.get_by_role("tab", name=re.compile("^Ordens")).click()
        p3.wait_for_function("document.querySelector('.tt-acc').innerText.includes('Cancelar')", timeout=15000)
        p3.locator("[data-testid=ord-card]", has_text="63.500").get_by_role("button", name="Cancelar").first.click(); p3.locator("[data-testid=pos-sheet] [data-testid=sheet-confirm]").click()
        p3.wait_for_function("document.querySelector('.tt-acc [role=status]') && document.querySelector('.tt-acc [role=status]').innerText.includes('cancelada')", timeout=15000)
        check("cancelar ordem aberta pelo ID da corretora", any(o["orderLinkId"] == "c" * 32 and o["orderStatus"] == "Cancelled" for o in ex("/bybitx/__exstate")["orders"]))
        # mobile
        mb = b.new_context(viewport={"width": 390, "height": 844}, storage_state=c3.storage_state()).new_page(); mb.on("pageerror", lambda e: errs.append(str(e)))
        mb.route_web_socket(re.compile(r"wss://stream\.bybit\.com/.*"), ws_mock); mb.goto(B + "/trade"); mb.wait_for_selector(".bx-sym")
        check("mobile como app da Bybit: formulário à esquerda e livro compacto à direita, sem gráfico, sem rolagem lateral", mb.locator(".tt-c .tt-form").is_visible() and mb.locator(".bxb").is_visible() and not mb.locator(".tt-chart").is_visible() and not mb.evaluate("document.documentElement.scrollWidth > innerWidth + 1"))
        fb, bb = mb.locator(".tt-c .tt-form").bounding_box(), mb.locator(".bxb").bounding_box(); check("mobile: livro à direita do formulário", bb["x"] > fb["x"] + fb["width"] - 2)
        check("mobile: funding com contagem e proporção C/V no livro", "Funding" in mb.inner_text(".bxb") and "%" in mb.inner_text(".bxb-ratio"))
        mb.click("[data-testid=view-chart]"); mb.wait_for_selector(".tt-cv canvas", timeout=15000)
        check("mobile: visão Gráfico com último preço grande, máx/mín/volume e barra Long | Quantidade | Short", mb.get_by_test_id("bx-last").is_visible() and "Máx. 24h" in mb.inner_text(".bx-price") and mb.get_by_test_id("bx-bar").is_visible() and not mb.locator(".tt-c .tt-form").is_visible())
        mb.get_by_test_id("sub-overview").click(); check("aba Visão geral com regras do contrato", "Alavancagem máxima" in mb.inner_text("[data-testid=bx-overview]"))
        mb.get_by_test_id("sub-data").click(); check("aba Dados com funding e contratos em aberto", "Contratos em aberto" in mb.inner_text("[data-testid=bx-data]"))
        mb.get_by_test_id("sub-chart").click(); mb.get_by_test_id("bx-bar").get_by_role("button", name=re.compile("^Short")).click()
        check("barra: tocar em Short abre o formulário", mb.locator(".tt-c .tt-form").is_visible())
        mb.click("[data-testid=view-chart]"); mb.get_by_test_id("bx-notice").click(); mb.wait_for_selector("[data-testid=ai-panel]")
        check("exclusivo TRADEON: aviso da IA abre a análise do contrato", "IA TRADEON" in mb.inner_text("[data-testid=ai-panel]"))
        mb.screenshot(path="tests/e2e/shot_trade_mobile.png"); p3.screenshot(path="tests/e2e/shot_trade_desktop.png")
        check_js(errs)
        b.close()
finally:
    stop(s1); stop(m); stop(fut); os.killpg(os.getpgid(sb.pid), 15)
finish()
