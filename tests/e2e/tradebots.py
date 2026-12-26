"""E2E dos ROBÔS DE TRADE reais (/robos): vitrine aberta, criação com confirmação digitada, limites do banco (um robô por contrato,
alavancagem da conexão, VIP/MAX para publicar), ciclo do agendador protegido por segredo enviando ordens à corretora (mock Bybit),
grade completando par com lucro, cópia de robô público, "Parar todos" cancelando ordens e fechando a posição do robô. Requer `npm run build`."""
import base64, json, re, subprocess, os, time, urllib.request
from playwright.sync_api import sync_playwright
from common import *

m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"; K = "k" * 48
ENV = {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t",
       "REGISTER_RATE_IP_PER_HOUR": "1000", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123", "BROKER_ENC_KEY": base64.b64encode(b"k" * 32).decode(),
       "BYBIT_BASE_URL": X + "/bybitx", "BYBIT_TESTNET_URL": X + "/bybitt", "BINANCE_BASE_URL": X + "/bnx", "BINANCE_FAPI_BASE_URL": X + "/bnf", "BINANCE_FAPI_TESTNET_URL": X + "/bnft", "BOT_SECRET": K}
s1 = start(3985, ENV); B = "http://127.0.0.1:3985"
def mk(path, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + path).read().decode()
def ex(path): return json.loads(mk(path, 4010))
def get(path):
    try: r = urllib.request.urlopen(B + path, timeout=90); return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read().decode() or "{}")
def tick(): return get(f"/api/tradebots/tick?k={K}")
def login(pg, email):
    pg.goto(B + "/login"); pg.wait_for_selector("form"); pg.fill("#email", email); pg.fill("#password", "Senha@123")
    pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=15000); pg.wait_for_load_state("networkidle")
def api(pg, method, path, body=None):
    s, t = pg.evaluate("([m,p,b])=>fetch(p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined}).then(async r=>[r.status,await r.text()])", [method, path, body])
    try: return s, json.loads(t)
    except Exception: return s, {}
def connect(pg, exch, key, secret):
    pg.goto(B + "/corretora?c=new"); pg.wait_for_selector("[data-testid=bk-form]"); pg.click(f"label:has(input[value={exch}])"); pg.click("label:has(input[name=mode][value=trade])"); pg.click("label:has(input[name=env][value=live])")
    pg.fill("[data-testid=bk-key]", key); pg.fill("[data-testid=bk-secret]", secret); pg.click("[data-testid=bk-connect]")
    pg.wait_for_url(re.compile(r"c=[0-9a-f-]{36}"), timeout=25000); return re.search(r"c=([0-9a-f-]{36})", pg.url).group(1)
def orders(sym): return [o for o in ex("/bybitx/__exstate")["orders"] if o["symbol"] == sym]
def net(sym): return round(sum((float(o["cumExecQty"]) if o["orderStatus"] == "Filled" else 0) * (1 if o["side"] == "Buy" else -1) for o in orders(sym)), 8)
GRID = {"lower": 135, "upper": 155, "grids": 10, "mode": "arith", "direction": "long", "stopLoss": 130}
try:
    mk("/__reset"); ex("/bybitx/__exmode?reset=1")
    st, _ = get("/api/tradebots/tick?k=errado"); check("ciclo dos robôs sem segredo → 403", st == 403)
    st, j = get("/api/tradebots/public?type=grid"); check("vitrine pública responde sem login (vazia no início, nada inventado)", st == 200 and j.get("bots") == [], str(j)[:200])
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        v = b.new_context(viewport={"width": 1366, "height": 900}).new_page(); v.on("pageerror", lambda e: errs.append(str(e)))
        v.goto(B + "/robos"); v.wait_for_selector("[data-testid=tb-pub-empty]")
        t = v.inner_text("main"); check("visitante vê a vitrine com abas Grid / DCA / Combo e aviso honesto de vazio", all(x in t for x in ["Grid de futuros", "DCA (Martingale)", "Combo de futuros", "Nenhum robô público"]), t[:300])
        # conta MAX com corretora e envio ligado
        uM = "ok8801@teste.com"; mk(f"/__set_plan?email={uM}&plan=max")
        c1 = b.new_context(viewport={"width": 1366, "height": 900}); pg = c1.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        login(pg, uM); conn = connect(pg, "bybit", "TRADEKEYBYBIT001", "TRADESECRETBYBIT1")
        enable_2fa(pg)
        st, _ = api(pg, "PATCH", f"/api/broker/{conn}", {"trading": {"enabled": True, "confirm": "ENVIAR ORDENS", "maxRiskUsd": 50, "maxLeverage": 10}}); check("envio de ordens ligado na conexão", st == 200)
        pg.goto(B + "/robos?s=SIGUSDT"); pg.click("[data-testid=tb-create]"); pg.wait_for_selector("[data-testid=tb-sheet]")
        pg.wait_for_function("document.querySelector('[data-testid=tb-mark]').innerText !== '—'", timeout=20000)
        check("folha de criação: preço de marcação real da corretora e aviso de ordens reais", "145,3" in pg.inner_text("[data-testid=tb-mark]") and "ordens reais" in pg.inner_text("[data-testid=tb-sheet]"))
        pg.fill("[aria-label='Preço mínimo']", "135"); pg.fill("[aria-label='Preço máximo']", "155"); pg.fill("[aria-label=Grades]", "10"); pg.fill("[aria-label=Stop]", "130")
        pg.select_option("[aria-label=Alavancagem]", "2"); pg.fill("[data-testid=tb-inv]", "100")
        check("sem digitar ATIVAR o botão fica bloqueado", pg.is_disabled("[data-testid=tb-go]"))
        opts = pg.eval_on_selector_all("[aria-label=Alavancagem] option", "els => els.length"); check("alavancagem limitada ao máximo da conexão (10x)", opts == 10, str(opts))
        pg.screenshot(path="/tmp/tb_sheet.png"); pg.fill("[data-testid=tb-confirm]", "ativar"); pg.click("[data-testid=tb-go]"); pg.wait_for_selector("[data-testid=tb-mine]", timeout=20000)
        check("robô criado aparece em Meus robôs como Iniciando", "Iniciando" in pg.inner_text("[data-testid=tb-mine]"))
        base = {"connection_id": conn, "type": "grid", "symbol": "SIGUSDT", "params": GRID, "investment": 100, "leverage": 2, "confirm": "ATIVAR"}
        st, j = api(pg, "POST", "/api/tradebots", base); check("segundo robô no mesmo contrato é recusado (posição única)", st == 400 and j.get("error") == "symbol_busy", str(j))
        st, j = api(pg, "POST", "/api/tradebots", {**base, "symbol": "SHTUSDT", "params": {**GRID, "lower": 60, "upper": 75, "stopLoss": 58}, "leverage": 20}); check("alavancagem acima do limite da conexão é recusada", st == 400 and j.get("error") == "leverage_too_high", str(j))
        st, j = api(pg, "POST", "/api/tradebots", {**base, "symbol": "SHTUSDT", "params": {**GRID, "lower": 60, "upper": 75, "stopLoss": 62}}); check("stop dentro da faixa é recusado (stop obrigatório)", st == 400 and "Stop" in j.get("message", ""), str(j))
        st, j = api(pg, "POST", "/api/tradebots", {**base, "symbol": "SHTUSDT", "confirm": "sim"}); check("sem confirmação digitada → 400", st == 400)
        # agendador: primeira passada coloca a grade na corretora
        st, j = tick(); check("ciclo processa o robô", st == 200 and j.get("processed", 0) >= 1, str(j))
        os_ = orders("SIGUSDT"); lim = [o for o in os_ if o["orderType"] == "Limit" and o["orderStatus"] == "New"]
        check("grade enviada: compra inicial a mercado + ordens limite dos dois lados com prefixo do robô", any(o["orderType"] == "Market" for o in os_) and len(lim) == 11 and all(o["orderLinkId"].startswith("tb") for o in os_), str(len(lim)))
        check("vendas da grade long são reduce-only", all(o["reduceOnly"] for o in lim if o["side"] == "Sell"))
        check("stop da posição colocado na corretora", any(c["p"] == "/v5/position/trading-stop" and c["b"].get("stopLoss") == "130.00" for c in ex("/bybitx/__exstate")["calls"]))
        mk("/bybitx/__mark?s=SIGUSDT&p=144.5", 4010); tick(); mk("/bybitx/__mark?s=SIGUSDT&p=147.5", 4010); tick()
        pg.click("[data-testid=tb-tab-mine]"); pg.reload(); pg.click("[data-testid=tb-tab-mine]"); pg.wait_for_selector("[data-testid=tb-mine]")
        card = pg.inner_text("[data-testid=tb-mine]"); check("robô em execução com ciclo completo e lucro realizado", "Em execução" in card and re.search(r"Ciclos completos\s*\n?\s*[1-9]", card) is not None, card[:400])
        pg.screenshot(path="/tmp/tb_mine.png"); pg.get_by_role("button", name="Registro").first.click(); check("registro mostra a grade completando", "Grade completou" in pg.inner_text("[data-testid=tb-log]"))
        # publicar (MAX) → vitrine → outro usuário copia
        pg.click("[data-testid=tb-publish]"); pg.wait_for_function("document.body.innerText.includes('publicado')")
        st, j = get("/api/tradebots/public?type=grid"); pb = (j.get("bots") or [None])[0]
        check("vitrine mostra o robô com ROI/PnL reais e sem dados pessoais", pb and pb["symbol"] == "SIGUSDT" and pb["pnl"] > 0 and "user_id" not in pb and "connection_id" not in pb, str(pb)[:300])
        uF = "ok8802@teste.com"; c2 = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); p2 = c2.new_page(); p2.on("pageerror", lambda e: errs.append(str(e)))
        login(p2, uF); p2.goto(B + "/robos"); p2.wait_for_selector("[data-testid=tb-pub]")
        check("mobile: cartão da vitrine com ROI, Copiado por e botão Copiar", all(x in p2.inner_text("[data-testid=tb-pub]") for x in ["ROI", "Copiado por", "Copiar"]))
        p2.screenshot(path="/tmp/tb_pub_m.png"); check("mobile: sem rolagem horizontal", not p2.evaluate("document.documentElement.scrollWidth > innerWidth + 1"))
        p2.click("[data-testid=tb-copy]"); p2.wait_for_selector("[data-testid=tb-sheet]"); p2.wait_for_selector("[data-testid=tb-err]")
        check("plano sem corretora: copiar pede para conectar e não deixa ativar", "Conecte uma corretora" in p2.inner_text("[data-testid=tb-err]") and p2.is_disabled("[data-testid=tb-go]"))
        p2.screenshot(path="/tmp/tb_sheet_m.png"); check("cópia vem com parâmetros do robô original", p2.input_value("[aria-label='Preço mínimo']") == "135")
        sh = p2.evaluate("(()=>{const r=document.querySelector('[data-testid=tb-sheet]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1})()"); check("mobile: folha de criação cabe na tela", sh)
        st, j = api(p2, "POST", "/api/tradebots", base); check("sem plano com corretora a API recusa", st == 403 and j.get("error") == "plan_required", str(j))
        # DCA por API e Parar todos
        st, j = api(pg, "POST", "/api/tradebots", {"connection_id": conn, "type": "dca", "symbol": "SHTUSDT", "params": {"side": "long", "baseUsd": 20, "safetyCount": 3, "stepPct": 2, "stepScale": 1, "volScale": 1.5, "tpPct": 1.5, "slPct": 10, "cycles": 0}, "investment": 60, "leverage": 2, "confirm": "ATIVAR"})
        check("DCA criado", st == 201, str(j)); tick()
        so = [o for o in orders("SHTUSDT") if o["orderType"] == "Limit"]; check("DCA: entrada a mercado + 3 reforços limite", len(so) == 3 and any(o["orderType"] == "Market" for o in orders("SHTUSDT")), str(len(so)))
        tick(); check("DCA: alvo reduce-only colocado sobre o preço médio", any(o["reduceOnly"] and o["side"] == "Sell" and o["orderStatus"] == "New" for o in orders("SHTUSDT")))
        pg.reload(); pg.click("[data-testid=tb-tab-mine]"); pg.click("[data-testid=tb-stopall]"); pg.click("[data-testid=tb-stopall-yes]"); pg.wait_for_function("document.body.innerText.includes('Pedido de parada')")
        tick()
        check("parar: todas as ordens dos robôs canceladas", not [o for o in orders("SIGUSDT") + orders("SHTUSDT") if o["orderStatus"] == "New"])
        check("parar: posições dos robôs fechadas a mercado (líquido zero)", abs(net("SIGUSDT")) < 1e-9 and abs(net("SHTUSDT")) < 1e-9, f"{net('SIGUSDT')} {net('SHTUSDT')}")
        pg.reload(); pg.click("[data-testid=tb-tab-mine]"); pg.wait_for_selector("[data-testid=tb-mine]")
        sts = pg.eval_on_selector_all("[data-testid=tb-status]", "els => els.map(e => e.innerText)"); check("robôs marcados como Encerrado", sts and all(s == "Encerrado" for s in sts), str(sts))
        st, j = tick(); check("ciclo seguinte não mexe em robôs encerrados", st == 200 and j.get("processed") == 0, str(j))
        check_js(errs); b.close()
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
finish()
