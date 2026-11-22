"""E2E do Achador de calls: varredura agendada (rota protegida), sinais confirmados, filtro Bybit, avisos no app e Web Push
(cifrado + VAPID), acompanhamento até alvo/stop, histórico, permissões por plano e rascunho de Call VIP pelo admin. Requer `npm run build`."""
import json, re, subprocess, os, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright
from common import *

keys = json.loads(subprocess.check_output(["node", "-e", """
import('web-push').then(w => { const v = w.generateVAPIDKeys(); const c = require('crypto'); const e = c.createECDH('prime256v1'); e.generateKeys();
  console.log(JSON.stringify({ vpub: v.publicKey, vpriv: v.privateKey, p256dh: e.getPublicKey().toString('base64url'), auth: c.randomBytes(16).toString('base64url') })); })"""], cwd=os.getcwd()).decode())
import shutil; shutil.rmtree(".next/cache/fetch-cache", ignore_errors=True)   # lista da Bybit de testes anteriores fica em cache de disco
m = mock()
sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
CRON = "cron-secret-0123456789abcdef-0123456789"
ENV = {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": "http://127.0.0.1:4010/ok", "NEWS_API_BASE_URL": "http://127.0.0.1:4010/ok", "NEWS_API_KEY": "t",
       "REGISTER_RATE_IP_PER_HOUR": "1000", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123", "CRON_SECRET": CRON,
       "ENGINE_CRYPTO_BASE_URL": "http://127.0.0.1:4010/finder", "BYBIT_PUBLIC_URL": "http://127.0.0.1:4010/bybitpub",
       "NEXT_PUBLIC_VAPID_PUBLIC_KEY": keys["vpub"], "VAPID_PRIVATE_KEY": keys["vpriv"], "VAPID_SUBJECT": "mailto:teste@tradeon.app"}
s1 = start(3975, ENV); B = "http://127.0.0.1:3975"
def mk(path, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + path).read().decode()
def cron(token=CRON):
    r = urllib.request.Request(B + "/api/cron/call-finder", method="POST", headers={"authorization": f"Bearer {token}"} if token else {})
    try: res = urllib.request.urlopen(r, timeout=90); return res.status, json.loads(res.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")
_n = [9700]
def fresh(): _n[0] += 1; return f"ok{_n[0]}@teste.com"
def login(pg, email):
    pg.goto(B + "/login"); pg.wait_for_selector("form"); pg.fill("#email", email); pg.fill("#password", "Senha@123")
    pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=15000); pg.wait_for_load_state("networkidle")
def go(pg, path, sel="main h1"): pg.goto(B + path); pg.wait_for_selector(sel, timeout=25000); pg.wait_for_load_state("networkidle")
def api(pg, method, path, body=None): return pg.evaluate("([m,p,b])=>fetch(p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined}).then(async r=>[r.status,await r.text()])", [method, path, body])
def fs(): return json.loads(mk("/__finder"))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        mk("/__reset"); mk("/__finder_mode?mode=normal", 4010)
        uF, uP, uA = fresh(), fresh(), fresh(); mk(f"/__set_plan?email={uF}&plan=free"); mk(f"/__set_plan?email={uP}&plan=pro"); mk(f"/__set_plan?email={uA}&plan=free"); mk(f"/__set_admin?email={uA}")
        check("agendador sem segredo: 401", cron(None)[0] == 401); check("agendador com segredo errado: 401", cron("x" * 40)[0] == 401)
        P = b.new_context(viewport={"width": 1440, "height": 900}); pp = P.new_page(); pp.on("pageerror", lambda e: errs.append(str(e)[:80])); login(pp, uP)
        go(pp, "/achador"); check("antes da 1ª varredura: aviso honesto e lista vazia", "primeira varredura ainda não rodou" in pp.get_by_test_id("fd-status").inner_text() and pp.get_by_test_id("fd-empty").is_visible())
        mk(f"/__finder_push?email={uP}&endpoint=http://127.0.0.1:4010/push/pro1&p256dh={keys['p256dh']}&auth={keys['auth']}")
        mk(f"/__finder_push?email={uP}&endpoint=http://127.0.0.1:4010/push/pro2/gone&p256dh={keys['p256dh']}&auth={keys['auth']}")
        check("preferência: ligar push e qualidade mínima 55 (API)", api(pp, "PUT", "/api/finder/alerts", {"inapp": True, "push": True, "min_quality": 55})[0] == 200)
        st, r = cron(); sig = {s["symbol"]: s for s in r.get("signals", [])}
        check("varredura roda e encontra os 3 setups confirmados (compra, venda e varrida)", st == 200 and set(sig) == {"SIGUSDT", "SHTUSDT", "SWPUSDT"}, json.dumps(r)[:300])
        check("filtro Bybit: par fora da Bybit nem é analisado; neutro sem sinal", r["scanned"] == 4 and "NOBYUSDT" not in sig, json.dumps(r)[:200])
        check("setups certos: SIG compra no FVG, SHT venda, SWP varrida + CHOCH", sig["SIGUSDT"]["side"] == "long" and sig["SIGUSDT"]["setup"] == "fvg_retest" and sig["SHTUSDT"]["side"] == "short" and sig["SWPUSDT"]["setup"] == "sweep_choch")
        f = fs(); rows = {s["symbol"]: s for s in f["signals"]}
        check("sinais gravados com stop estrutural, alvos e R:R ≥ 2", all(s["rr"] >= 2 and len(s["targets"]) >= 1 for s in rows.values()) and rows["SHTUSDT"]["stop"] > rows["SHTUSDT"]["entry"] > rows["SHTUSDT"]["targets"][0])
        pushes = json.loads(mk("/__push", 4010))
        check("push enviado ao aparelho: 3 avisos cifrados (aes128gcm) com VAPID e urgência alta", len([x for x in pushes if x["path"] == "/push/pro1"]) == 3 and all(x["enc"] == "aes128gcm" and x["vapid"] and x["urgency"] == "high" and x["bytes"] > 100 for x in pushes), json.dumps(pushes)[:300])
        check("inscrição expirada (410) é removida", [x["endpoint"] for x in fs()["push"]] == ["http://127.0.0.1:4010/push/pro1"])
        mine = [n for n in f["notifs"] if n["kind"] == "call_signal"]
        check("aviso no app para PRO e admin (padrão ligado); FREE não recebe", len({n["user_id"] for n in mine}) == 2 and len(mine) == 6, str(len(mine)))
        go(pp, "/achador", "[data-testid=fd-active]")
        cards = pp.get_by_test_id("fd-card"); t = pp.get_by_test_id("fd-active").inner_text()
        check("tela mostra os 3 sinais ativos com direção, setup, níveis e evidências", cards.count() == 3 and all(x in t for x in ["SIG/USDT", "SHT/USDT", "SWP/USDT", "COMPRA", "VENDA", "FVG após BOS/CHOCH", "Varrida de liquidez + CHOCH", "Entrada", "Stop", "Alvo 1", "R:R", "15m:"]), t[:300])
        check("status da varredura: 4 pares analisados", "4 pares analisados" in pp.get_by_test_id("fd-status").inner_text())
        check("botão 'Analisar com a IA' leva o ativo para a IA", "/ia?ask=Analise%20SIG" in pp.locator("[data-testid=fd-card]", has_text="SIG/USDT").get_by_role("link", name="Analisar com a IA").get_attribute("href"))
        check("PRO não vê botão de admin", pp.locator("[data-testid=fd-tocall]").count() == 0)
        st, r2 = cron(); check("2ª varredura: sem duplicar (ativo já tem sinal) e acompanha os 3", st == 200 and r2["found"] == 0 and r2["tracked"] == 3 and len(fs()["signals"]) == 3, json.dumps(r2)[:200])
        mk("/__finder_mode?mode=target", 4010); st, r3 = cron(); rows = {s["symbol"]: s for s in fs()["signals"]}
        check("acompanhamento: compra bate o alvo final; venda contra o movimento vai para stop", rows["SIGUSDT"]["status"] == "target" and rows["SHTUSDT"]["status"] == "stopped" and rows["SWPUSDT"]["status"] == "active", json.dumps({k: v["status"] for k, v in rows.items()}))
        res = [n["title"] for n in fs()["notifs"] if n["kind"] == "call_signal_result" and n["user_id"] == fs()["notifs"][0]["user_id"]]
        check("resultado notificado no app", any("alvo final atingido" in x for x in res) and any("stop atingido" in x for x in res), str(res))
        go(pp, "/achador?s=" + rows["SIGUSDT"]["id"], "[data-testid=fd-hist]")
        h = pp.get_by_test_id("fd-hist").inner_text(); k = pp.get_by_test_id("fd-stats").inner_text()
        check("histórico: alvo final e stop, estatística real (2 encerrados, 50% bateram 1º alvo) e aviso de amostra pequena", "Alvo final" in h and "Stop" in h and pp.get_by_test_id("fd-t1").inner_text() == "50%" and "Amostra pequena" in k, k[:200])
        check("item vindo do aviso fica destacado", pp.locator(f"#s-{rows['SIGUSDT']['id']}.sel").count() == 1)
        # preferências pela tela
        pp.get_by_test_id("fd-inapp").uncheck(); pp.wait_for_timeout(700)
        check("desligar aviso no app pela tela", fs()["alerts"][0][1]["inapp"] is False)
        pp.get_by_test_id("fd-minq").select_option("80"); pp.wait_for_timeout(700); check("qualidade mínima salva", fs()["alerts"][0][1]["min_quality"] == 80)
        check("API de alertas valida valores", api(pp, "PUT", "/api/finder/alerts", {"inapp": True, "push": False, "min_quality": 10})[0] == 400)
        # inscrição de aparelho (API)
        check("push: endpoint não-https recusado", api(pp, "POST", "/api/push", {"endpoint": "http://x.com/a", "keys": {"p256dh": keys["p256dh"], "auth": keys["auth"]}})[0] == 400)
        for i in range(6): api(pp, "POST", "/api/push", {"endpoint": f"https://fcm.googleapis.com/fcm/send/t{i}", "keys": {"p256dh": keys["p256dh"], "auth": keys["auth"]}})
        mine = [x["endpoint"] for x in fs()["push"]]
        check("push: no máximo 5 aparelhos por conta (troca o mais antigo)", len(mine) == 5 and "https://fcm.googleapis.com/fcm/send/t5" in mine and "http://127.0.0.1:4010/push/pro1" not in mine, str(mine))
        check("push: remover aparelho", api(pp, "DELETE", "/api/push", {"endpoint": "https://fcm.googleapis.com/fcm/send/t5"})[0] == 200 and len(fs()["push"]) == 4)
        # FREE
        F = b.new_context(); pf = F.new_page(); login(pf, uF); go(pf, "/achador")
        check("FREE: convite do plano, sem sinais", pf.get_by_test_id("paywall").is_visible() and pf.locator("[data-testid=fd-card]").count() == 0 and "SIG/USDT" not in pf.content())
        check("FREE: API de alertas 403", api(pf, "PUT", "/api/finder/alerts", {"inapp": True, "push": False, "min_quality": 60})[0] == 403)
        check("FREE não cria call a partir de sinal", api(pf, "POST", f"/api/admin/signals/{rows['SWPUSDT']['id']}")[0] in (400, 403))
        # admin → rascunho de Call VIP
        A = b.new_context(viewport={"width": 1440, "height": 900}); pa = A.new_page(); login(pa, uA); go(pa, "/achador", "[data-testid=fd-active]")
        pa.locator("[data-testid=fd-card]", has_text="SWP/USDT").get_by_test_id("fd-tocall").click(); pa.wait_for_url(re.compile(r"/admin/calls/[0-9a-f-]+$"), timeout=15000)
        calls = json.loads(mk("/__calls"))["calls"]; c = [x for x in calls if x["symbol"] == "SWP/USDT"]
        check("admin cria rascunho de Call VIP com os níveis do sinal (publicar continua manual)", len(c) == 1 and c[0]["status"] == "draft" and c[0]["direction"] == "long" and c[0]["entry"] == rows["SWPUSDT"]["entry"] and "Achador" in c[0]["analyst"], json.dumps(c)[:200])
        go(pa, "/achador", "[data-testid=fd-active]"); check("sinal já convertido mostra atalho para o rascunho", pa.locator("[data-testid=fd-card]", has_text="SWP/USDT").get_by_role("link", name="Ver rascunho da call").count() == 1)
        # celular
        mb = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True).new_page(); login(mb, uP); go(mb, "/achador", "[data-testid=fd-alerts]")
        check("mobile: sem rolagem horizontal", mb.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
        check("menu: Achador de calls no 'Mais'", mb.locator("a[href='/achador']").count() >= 1)
        mb.screenshot(path="docs/screenshots/achador_mobile.png", full_page=True); pp.screenshot(path="docs/screenshots/achador_desktop.png", full_page=True)
        check("service worker publicado", urllib.request.urlopen(B + "/sw.js").read().decode().count("showNotification") == 1)
        check_js(errs)
        b.close()
finally:
    stop(s1); stop(m); stop(sb)
finish()
