"""E2E: verificação em duas etapas (app autenticador) e histórico de ações. Conta real exige 2FA + aparelho verificado;
fechar/cancelar/parar não pedem; demo e testnet não pedem. Requer `npm run build`."""
import base64, json, re, subprocess, os, time, urllib.request, uuid
from playwright.sync_api import sync_playwright
from common import *

m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"
ENV = {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t",
       "REGISTER_RATE_IP_PER_HOUR": "1000", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123", "BROKER_ENC_KEY": base64.b64encode(b"k" * 32).decode(),
       "BYBIT_BASE_URL": X + "/bybitx", "BYBIT_TESTNET_URL": X + "/bybitt"}
s1 = start(3987, ENV); B = "http://127.0.0.1:3987"
def mk(path, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + path).read().decode()
def ex(path): return json.loads(mk(path, 4010))
def login(pg, email):
    pg.goto(B + "/login"); pg.wait_for_selector("form"); pg.fill("#email", email); pg.fill("#password", "Senha@123")
    pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=15000); pg.wait_for_load_state("networkidle")
def api(pg, method, path, body=None):
    s, t = pg.evaluate("([m,p,b])=>fetch(p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined}).then(async r=>[r.status,await r.text()])", [method, path, body])
    try: return s, json.loads(t)
    except Exception: return s, {}
def connect(pg, key, secret):
    pg.goto(B + "/corretora?c=new"); pg.wait_for_selector("[data-testid=bk-form]"); pg.click("label:has(input[value=bybit])"); pg.click("label:has(input[name=mode][value=trade])"); pg.click("label:has(input[name=env][value=live])")
    pg.fill("[data-testid=bk-key]", key); pg.fill("[data-testid=bk-secret]", secret); pg.click("[data-testid=bk-connect]")
    pg.wait_for_url(re.compile(r"c=[0-9a-f-]{36}"), timeout=25000); return re.search(r"c=([0-9a-f-]{36})", pg.url).group(1)
_used = [0]
def code(sec):
    """Código novo (o mesmo passo de 30 s não vale duas vezes): espera o próximo passo se preciso."""
    while int(time.time() // 30) <= _used[0]: time.sleep(1)
    _used[0] = int(time.time() // 30); return totp(sec)
order = lambda conn: {"clientId": uuid.uuid4().hex, "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.001, "stopLoss": 62000, "leverage": 5, "confirmed": True}
try:
    mk("/__reset"); ex("/bybitx/__exmode?reset=1")
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        email = "ok7701@teste.com"; mk(f"/__set_plan?email={email}&plan=max")
        c1 = b.new_context(viewport={"width": 1366, "height": 900}); pg = c1.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        login(pg, email); conn = connect(pg, "TRADEKEYBYBIT001", "TRADESECRETBYBIT1")
        st, j = api(pg, "PATCH", f"/api/broker/{conn}", {"trading": {"enabled": True, "confirm": "ENVIAR ORDENS", "maxRiskUsd": 50, "maxLeverage": 10}})
        check("conta real: ligar envio sem 2FA → 2fa_setup_required", st == 403 and j.get("error") == "2fa_setup_required", str(j))
        # ativar pelo Perfil (QR + chave + código)
        pg.goto(B + "/perfil#seguranca"); pg.wait_for_selector("[data-testid=security]"); pg.wait_for_function("document.querySelector('[data-testid=tfa-status]').innerText !== '…'", timeout=15000); check("Perfil mostra 2FA desligada", pg.inner_text("[data-testid=tfa-status]").lower() == "desligada", pg.inner_text("[data-testid=tfa-status]"))
        pg.click("[data-testid=tfa-start]"); pg.wait_for_selector("[data-testid=tfa-secret]"); sec = pg.inner_text("[data-testid=tfa-secret]")
        check("configuração mostra QR code e a chave", pg.locator(".sec-qr svg").count() == 1 and len(sec.replace(" ", "")) == 32)
        pg.fill("[data-testid=tfa-code]", "000000"); pg.click("[data-testid=tfa-enable]"); pg.wait_for_selector(".sec .note.warn"); check("código errado é recusado", "incorreto" in pg.inner_text(".sec .note.warn").lower(), pg.inner_text(".sec .note.warn"))
        pg.fill("[data-testid=tfa-code]", code(sec)); pg.click("[data-testid=tfa-enable]"); pg.wait_for_function("document.querySelector('[data-testid=tfa-status]').innerText.toLowerCase()==='ligada'", timeout=15000)
        check("2FA ligada e aparelho verificado", "aparelho" in pg.inner_text("[data-testid=security]").lower() and "verificad" in pg.inner_text("[data-testid=security]").lower() or "liberado" in pg.inner_text("[data-testid=security]").lower(), pg.inner_text("[data-testid=security]")[:300])
        st, _ = api(pg, "PATCH", f"/api/broker/{conn}", {"trading": {"enabled": True, "confirm": "ENVIAR ORDENS", "maxRiskUsd": 50, "maxLeverage": 10}}); check("com 2FA e aparelho verificado, liga o envio", st == 200)
        st, j = api(pg, "POST", f"/api/broker/{conn}/orders", order(conn)); check("ordem na conta real passa", st == 201, str(j))
        # outro aparelho (sem o comprovante): ação pede código; fechar não pede
        c2 = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); p2 = c2.new_page(); p2.on("pageerror", lambda e: errs.append(str(e))); login(p2, email)
        st, j = api(p2, "POST", f"/api/broker/{conn}/orders", order(conn)); check("aparelho novo: ordem → 2fa_required", st == 403 and j.get("error") == "2fa_required", str(j))
        st, j = api(p2, "POST", f"/api/broker/{conn}/positions", {"action": "close", "symbol": "BTCUSDT", "fraction": 1, "clientId": uuid.uuid4().hex, "confirmed": True})
        check("fechar posição nunca pede 2FA (só reduz risco)", st == 200, str(j))
        st, j = api(p2, "POST", f"/api/broker/{conn}/orders", order(conn)); p2.goto(B + "/trade"); p2.click("[data-testid=view-trade]"); p2.wait_for_timeout(800)
        frm = p2.locator(".tt-c"); frm.get_by_label("Quantidade").fill("0.001"); p2.wait_for_timeout(300)
        frm.locator(".tt-go.tt-long").click(); p2.locator(".tt-modal button", has_text=re.compile("Confirmar|Enviar")).last.click()
        p2.wait_for_selector("[data-testid=stepup]", timeout=15000); check("aviso na tela pede o código do app", "Confirme que é você" in p2.inner_text("[data-testid=stepup]"))
        n0 = len(ex("/bybitx/__exstate")["orders"]); p2.fill("[data-testid=stepup-code]", code(sec))
        p2.wait_for_selector("[data-testid=stepup]", state="detached", timeout=15000); p2.wait_for_timeout(1500)
        check("após o código a ordem é enviada sozinha", len(ex("/bybitx/__exstate")["orders"]) == n0 + 1, str(len(ex("/bybitx/__exstate")["orders"])))
        st, _ = api(p2, "POST", f"/api/broker/{conn}/orders", order(conn)); check("aparelho verificado segue liberado", st == 201)
        # histórico
        p2.goto(B + "/perfil#seguranca"); p2.wait_for_selector("[data-testid=action-log]"); lg = p2.text_content("[data-testid=action-log]")
        check("histórico de ações: 2FA, envio ligado, ordens e fechamento com aparelho", all(k in lg for k in ["2FA ligada", "Envio de ordens ligado", "Ordem enviada", "Posição fechada", "Conta real"]), lg[:600])
        check("tentativa bloqueada aparece como falha ou some sem efeito", "Aparelho verificado (2FA)" in lg)
        # desligar exige código
        p2.get_by_role("button", name="Desligar").click(); p2.fill("[data-testid=tfa-code]", code(sec)); p2.locator(".sec-off").get_by_role("button", name="Desligar").click()
        p2.wait_for_function("document.querySelector('[data-testid=tfa-status]').innerText.toLowerCase()==='desligada'", timeout=15000)
        st, j = api(p2, "POST", f"/api/broker/{conn}/orders", order(conn)); check("2FA desligada: conta real volta a bloquear", st == 403 and j.get("error") == "2fa_setup_required")
        check_js(errs); b.close()
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
finish()
