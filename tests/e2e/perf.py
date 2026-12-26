"""E2E do Desempenho da IA (/desempenho): vazio sem inventar, registro só com segredo, números e lista após encerrar, tick responde. Requer `npm run build`."""
import json, subprocess, os, time, urllib.request
from playwright.sync_api import sync_playwright
from common import *
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"; S = "test-billing-secret-0123456789abcdef-0123"; K = "k" * 32
s1 = start(3987, {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t", "BILLING_DB_SECRET": S, "BOT_SECRET": K}); B = "http://127.0.0.1:3987"
def rpc(fn, body):
    r = urllib.request.Request("http://127.0.0.1:4020/rest/v1/rpc/" + fn, data=json.dumps(body).encode(), headers={"content-type": "application/json", "apikey": "anon-test"}, method="POST")
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read() or b"null")
    except urllib.error.HTTPError as e: return e.code, None
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        pg = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True).new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(B + "/desempenho"); pg.wait_for_selector("[data-testid=perf]")
        check("sem análises: estado vazio honesto, sem números inventados", pg.locator("[data-testid=perf-empty]").count() == 1 and "%" not in pg.inner_text("[data-testid=perf]").split("Resultado passado")[0])
        row = {"symbol": "ETHUSDT", "side": "short", "mode": "day", "entry": 3000, "entry_type": "mercado", "stop": 3060, "target": 2880, "rr": 2, "quality": 70, "fallback": False, "expires_at": "2099-01-01T00:00:00Z"}
        check("gravar sem o segredo é recusado", rpc("ai_call_record", {"secret": "x" * 40, "p_rows": [row]})[0] == 403)
        rpc("ai_call_record", {"secret": S, "p_rows": [row, {**row, "symbol": "BTCUSDT", "side": "long", "entry": 100, "stop": 98, "target": 104}]})
        _, op = rpc("ai_calls_open", {"secret": S}); ids = {c["symbol"]: c["id"] for c in op}
        rpc("ai_calls_update", {"secret": S, "ops": [{"id": ids["ETHUSDT"], "status": "target", "exit": 2880, "r": 2}, {"id": ids["BTCUSDT"], "status": "stop", "exit": 98, "r": -1}]})
        pg.reload(); pg.wait_for_selector("[data-testid=perf-row]"); t = pg.inner_text("[data-testid=perf]")
        check("mostra encerradas, acerto e soma em R (inclui a perdedora)", pg.inner_text("[data-testid=perf-closed]") == "2" and "50%" in t and "+1R" in t, t[:400])
        check("lista com alvo e stop", "Bateu o alvo" in t and "Bateu o stop" in t and "-1R" in t and pg.locator("[data-testid=perf-row]").count() == 2)
        check("aviso de risco e explicação do R", "não garante" in t and "−1R é bater o stop" in t)
        check("sem rolagem lateral no celular", not pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1"))
        st = urllib.request.urlopen(B + "/api/tradebots/tick?k=" + K); j = json.loads(st.read())
        check("tick do minuto inclui o acompanhamento da IA", "aiCalls" in j, str(j)[:200])
        check_js(errs); b.close()
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
finish()
