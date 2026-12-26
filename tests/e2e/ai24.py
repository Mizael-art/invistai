"""E2E da IA 24h: ciclo protegido, leitura do mercado, registro de entrada confirmada, conta demo com meta, acompanhamento até alvo/stop,
parecer da IA, avisos, permissões por plano, Achador redirecionado e gráfico com escala livre. Requer `npm run build`."""
import json, re, subprocess, os, time, urllib.request
from playwright.sync_api import sync_playwright
from common import *
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"; K = "k" * 48; H4 = 14400000; NOW = 124860 * H4 + 180000; NOW = (1797984000000 // H4) * H4 + 180000
s1 = start(3990, {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123",
    "FUTURES_PUBLIC_URL": "http://127.0.0.1:4031/fut", "BOT_SECRET": K, "AI24_TEST": "1", "AI_API_KEY": "sk-test-llm", "AI_BASE_URL": X + "/llm/openai", "AI_MODEL": "test-model"}); B = "http://127.0.0.1:3990"
def mk(p, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + p).read().decode()
def tick(now, k=K):
    try: r = urllib.request.urlopen(f"{B}/api/ai24/tick?k={k}&now={now}", timeout=70); return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")
A = lambda: json.loads(mk("/__ai24"))
def login(pg, e):
    pg.goto(B + "/login"); pg.fill("#email", e); pg.fill("#password", "Senha@123"); pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=20000)
try:
    mk("/__reset"); mk("/__ai24?reset=1"); mk(f"/__now?t={NOW}", 4031); check("ciclo sem segredo → 403", tick(NOW, "x" * 48)[0] == 403)
    got = {"ok": None, "obs": None}; r = {}
    # um mercado de cada vez: primeiro uma moeda com entrada de 4h (vai para a conta), depois outra só com entrada de 1h (observação)
    def find(sym, base, want):
        for seed in range(base, base + 900):
            mk(f"/__walk?s={sym}&seed={seed}", 4031); mk("/__ai24?reset=1"); st, r = tick(NOW)
            if st != 200: check("ciclo responde", False, json.dumps(r)); return None
            if any(t["symbol"] == sym and want(t) for t in A()["t"]): return seed
    mk("/__walk?s=BTCUSDT&seed=2001", 4031); mk("/__walk?s=ETHUSDT&seed=1001", 4031); seed = (find("SOLUSDT", 1, lambda t: t["approved"]), find("ETHUSDT", 5000, lambda t: t["tf"] == "60")); mk("/__ai24?reset=1"); st, r = tick(NOW); a = A()["t"]
    got = {"ok": next((t for t in a if t["approved"]), None), "obs": next((t for t in a if not t["approved"]), None)}
    d = A(); check("ciclo lê o mercado e registra aprovada e observação", got["ok"] is not None and r["scanned"] == 4, f"seed {seed} {json.dumps(r)}"); T, O = got["ok"], got["obs"]
    check("aprovada: 4h, risco de até 1% de 1.000 e margem de até 10%", T["tf"] == "240" and 0 < T["risk_usd"] <= 10.001 and T["margin_usd"] <= 100.001 and T["blocks"] == [], json.dumps({k: T[k] for k in ("tf", "risk_usd", "margin_usd")})); check("observação: sem tamanho e com o motivo", O["qty"] == 0 and len(O["blocks"]) > 0, str(O["blocks"]))
    check("cada registro leva simulação de 10.000 cenários e teste no histórico", T["analysis"]["odds"]["replays"] == 10000 and "trade" in T["analysis"]["hist"]["text"]); check("aprovada sai por stop móvel e leva o mapa de tempos", T["analysis"]["exit"] == "trail" and [x["tf"] for x in T["analysis"]["tfs"]] == ["D", "240"], str(T["analysis"].get("tfs")))
    st, r2 = tick(NOW + 60000); check("novo ciclo na mesma vela não relê nem duplica", r2["read"] == 0 and r2["opened"] == 0 and len(A()["t"]) == len(d["t"]), json.dumps(r2)); check("parecer escrito por IA", any(t["comment"] for t in A()["t"]) and "Test Model" == next(t["comment_by"] for t in A()["t"] if t["comment"]))
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []; P, F = "ok9001@teste.com", "ok9002@teste.com"; c = b.new_context(viewport={"width": 1366, "height": 900}); pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); login(pg, P); mk(f"/__set_plan?email={P}&plan=max")
        pg.goto(B + "/achador"); pg.wait_for_selector("[data-testid=a24-account]", timeout=20000); check("endereço antigo do Achador abre a IA 24h", pg.url.endswith("/ia-24h")); t = pg.inner_text("main")
        check("conta demo de 1.000 com meta de 3% a 5% e mercado", "Meta: 3% a 5%" in t and "1.000" in t and "O mercado agora" in t and "Escrito por Test Model" in t); check("menu mostra IA 24h e não mostra Achador", "IA 24h" in pg.inner_text("body") and "Achador" not in pg.inner_text("body"))
        n = pg.get_by_test_id("a24-open").count(); check("operações abertas com motivo das que ficaram fora", n == len(d["t"]) and "Fora da conta" in t, str(n)); pg.wait_for_timeout(400); pg.screenshot(path="/tmp/a24_d.png", full_page=True)
        pg.get_by_label("Só as da conta").check(); check("filtro mostra só as da conta", pg.get_by_test_id("a24-open").count() == sum(1 for x in d["t"] if x["approved"]))
        pg.get_by_role("tab", name=re.compile("^Esperando")).click(); pg.wait_for_timeout(200); pg.get_by_role("tab", name="Moedas").click(); check("leitura moeda por moeda", pg.locator("[data-testid=a24-coins] tbody tr").count() >= 6); pg.get_by_role("tab", name="Passadas").click(); check("registro das passadas", "Releu" in pg.inner_text(".bot-log"))
        L = T["side"] == "long"; hi, lo = (T["entry"], T["stop"] * .999) if L else (T["stop"] * 1.001, T["entry"]); mk(f"/__spike?s={T['symbol']}&h={hi}&l={lo}", 4031); mk(f"/__now?t={NOW + 600000}", 4031); st, r3 = tick(NOW + 600000); x = next(t for t in A()["t"] if t["id"] == T["id"])
        check("bateu no stop: encerra sozinha, perda de pouco mais que o risco (taxas)", x["status"] == "stop" and -1.6 < x["r"] < -1 and abs(x["pnl"] - x["r"] * x["risk_usd"]) < 1e-6, json.dumps({k: x[k] for k in ("status", "r", "rr", "pnl")}))
        tick(NOW + 900000); pg.goto(B + f"/ia-24h?s={T['id']}"); pg.wait_for_selector("[data-testid=a24-closed]", timeout=20000); check("encerrada aparece com resultado e o saldo cai", "Stop" in pg.get_by_test_id("a24-closed").first.inner_text() and "−" in pg.inner_text("[data-testid=a24-account] .a24-goal"))
        # gráfico: régua de preço e movimento livre
        pg.goto(B + "/trade?s=BTCUSDT"); pg.wait_for_selector(".tt-cv[data-state=ok]", timeout=20000); pg.wait_for_timeout(700); bx = pg.locator(".tt-cv").bounding_box(); rx, cy = bx["x"] + bx["width"] - 25, bx["y"] + 200; check("escala automática no começo", pg.get_by_test_id("chart-auto").count() == 0)
        s0 = pg.locator(".tt-cv").screenshot(); pg.mouse.move(rx, cy); pg.mouse.down(); pg.mouse.move(rx, cy + 120, steps=8); pg.mouse.up(); pg.wait_for_timeout(300); s1_ = pg.locator(".tt-cv").screenshot(); check("arrastar a régua de preço achata o gráfico", s0 != s1_ and pg.get_by_test_id("chart-auto").is_visible())
        pg.mouse.move(bx["x"] + 200, cy); pg.mouse.down(); pg.mouse.move(bx["x"] + 260, cy + 90, steps=8); pg.mouse.up(); pg.wait_for_timeout(300); s2_ = pg.locator(".tt-cv").screenshot(); check("arrastar move livre", s1_ != s2_); pg.screenshot(path="/tmp/a24_g.png")
        pg.get_by_test_id("chart-auto").click(); pg.wait_for_timeout(200); check("Auto volta ao normal", pg.get_by_test_id("chart-auto").count() == 0); pg.mouse.click(bx["x"] + 200, cy); pg.wait_for_timeout(200); check("clique simples não solta a escala", pg.get_by_test_id("chart-auto").count() == 0)
        pg.mouse.move(bx["x"] + 200, cy); pg.mouse.down(); pg.mouse.move(bx["x"] + 230, cy + 80, steps=8); pg.mouse.up(); pg.wait_for_timeout(200); check("do automático, arrastar para baixo já solta a escala", pg.get_by_test_id("chart-auto").is_visible())
        c2 = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2, storage_state=c.storage_state()); q = c2.new_page(); q.goto(B + "/ia-24h"); q.wait_for_selector("[data-testid=a24-account]"); q.wait_for_timeout(500); check("celular sem vazar para o lado", not q.evaluate("document.documentElement.scrollWidth>innerWidth+1")); q.screenshot(path="/tmp/a24_m.png", full_page=True)
        q.goto(B + "/"); q.wait_for_selector("[data-testid=calls-recent]", timeout=20000); check("Início mostra as operações da IA", "R:R" in q.inner_text("[data-testid=calls-recent]"))
        c3 = b.new_context(); f = c3.new_page(); login(f, F); f.goto(B + "/ia-24h"); f.wait_for_load_state("networkidle"); f.wait_for_selector("[data-testid=a24-locked]", timeout=20000)
        for pl in ("free", "pro"):
            mk(f"/__set_plan?email={F}&plan={pl}"); f.reload(); f.wait_for_selector("[data-testid=a24-locked]", timeout=20000); v = f.evaluate("fetch('/api/ai24/view').then(r=>r.json())")
            check(f"{pl}: só o histórico; nada ao vivo na tela nem na API", f.get_by_test_id("a24-account").count() == 0 and f.get_by_test_id("a24-open").count() == 0 and v["locked"] is True and v["open"] == [] and v["watch"] == [] and v["market"] is None and all(t["status"] != "open" for t in v["closed"]), str(v)[:160])
        check_js(errs); b.close()
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
finish()
