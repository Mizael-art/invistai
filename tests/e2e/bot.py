"""E2E do bot SIMULADO: ciclo agendado protegido por segredo, leitura do mercado (mock Bybit), gravação no banco (mock),
painel só para admin, aviso de simulação, pesquisa de backtest visível. Requer `npm run build`."""
import json, re, subprocess, os, time, urllib.request
from playwright.sync_api import sync_playwright
from common import *
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid)
fut = subprocess.Popen(["node", "tests/mock-futures.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"; K = "k" * 48
ENV = {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t",
       "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123", "FUTURES_PUBLIC_URL": "http://127.0.0.1:4031/fut", "BOT_SECRET": K}
s1 = start(3983, ENV); B = "http://127.0.0.1:3983"
def mk(path, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + path).read().decode()
def get(path):
    try: r = urllib.request.urlopen(B + path, timeout=60); return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read().decode() or "{}")
def login(pg, email):
    pg.goto(B + "/login"); pg.wait_for_selector("form"); pg.fill("#email", email); pg.fill("#password", "Senha@123")
    pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=15000)
try:
    mk("/__reset")
    st, _ = get("/api/bot/tick?k=errado"); check("ciclo sem segredo → 403", st == 403)
    st, j = get(f"/api/bot/tick?k={K}"); check("ciclo com segredo roda e avalia as velas (sem ordens reais)", st == 200 and j.get("ok") and j.get("evaluated") is True, json.dumps(j)[:200])
    st, j2 = get(f"/api/bot/tick?k={K}"); check("segundo ciclo na mesma hora não reavalia nem duplica", st == 200 and j2.get("evaluated") is False and j2.get("opened") == 0, json.dumps(j2)[:200])
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        c = b.new_context(viewport={"width": 1366, "height": 900}); pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        login(pg, "ok5101@teste.com"); pg.goto(B + "/bot"); pg.wait_for_load_state("networkidle")
        check("não-admin não acessa o painel do bot", not pg.url.endswith("/bot"))
        mk("/__set_admin?email=ok5102@teste.com"); c2 = b.new_context(viewport={"width": 1366, "height": 900}); p2 = c2.new_page(); p2.on("pageerror", lambda e: errs.append(str(e)))
        login(p2, "ok5102@teste.com"); p2.goto(B + "/bot"); p2.wait_for_selector("[data-testid=bot-acc-principal]", timeout=20000)
        t = p2.inner_text("main")
        check("painel: aviso de SIMULAÇÃO e as duas contas (validada e laboratório)", "SIMULAÇÃO" in t and "Bot swing (validado)" in t and "Laboratório day trade" in t and "1.000,00 USDT" in t, t[:300])
        check("aba Abertas mostra cartões de posição (ou aviso sem posição)", p2.locator("[data-testid=bot-pos]").count() > 0 or "Nenhuma posição aberta" in p2.inner_text("main"))
        check("três contas: principal, laboratório swing e day", "Laboratório swing" in t)
        vt = p2.inner_text("[data-testid=bot-validation]"); check("validação à frente: cada estratégia com progresso até 40 trades e regra explícita", p2.locator("[data-testid=bv-row]").count() >= 7 and "0/40 trades" in vt and "vai sozinha para a conta principal" in vt and "Em validação" in vt, vt[:300])
        r0 = p2.inner_text(".bot-res") if p2.locator(".bot-res").count() else ""
        p2.get_by_role("tab", name="Registro").click(); check("registro mostra a criação das contas", "Conta simulada criada" in p2.inner_text(".bot-log"))
        p2.get_by_role("tab", name="Pesquisa e backtest").click(); r = p2.inner_text(".bot-res")
        check("pesquisa: aprovadas e reprovadas com critério explícito", "aprovada" in r and "reprovada" in r and "fora da amostra" in r)
        check("pesquisa: reteste em 30 criptos com o resultado da Tartaruga", "30 criptos" in r and "não se sustentou" in r)
        p2.goto(B + "/"); p2.click("[data-testid=user-menu]") if p2.locator("[data-testid=user-menu]").count() else None
        mb = b.new_context(viewport={"width": 390, "height": 844}, storage_state=c2.storage_state()).new_page(); mb.goto(B + "/bot"); mb.wait_for_selector("[data-testid=bot-acc-principal]")
        check("mobile: sem rolagem horizontal da página", not mb.evaluate("document.documentElement.scrollWidth > innerWidth + 1"))
        check_js(errs); b.close()
finally:
    stop(s1); stop(m); stop(fut); os.killpg(os.getpgid(sb.pid), 15)
finish()
