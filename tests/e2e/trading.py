"""E2E da IA de oportunidades: pedido em linguagem natural, filtros, até 3 setups revalidados com tamanho pelo risco,
análise completa, gráfico, atualização, ticket de confirmação (sem envio de ordem) e permissões por plano. Requer `npm run build`."""
import json, re, subprocess, os, time, urllib.request, shutil
from playwright.sync_api import sync_playwright
from common import *

shutil.rmtree(".next/cache/fetch-cache", ignore_errors=True)
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
ENV = {"OPP_RATE_PER_MIN": "200", "SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": "http://127.0.0.1:4010/ok", "NEWS_API_BASE_URL": "http://127.0.0.1:4010/ok", "NEWS_API_KEY": "t",
       "REGISTER_RATE_IP_PER_HOUR": "1000", "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123",
       "ENGINE_CRYPTO_BASE_URL": "http://127.0.0.1:4010/finder", "BYBIT_PUBLIC_URL": "http://127.0.0.1:4010/bybitpub"}
s1 = start(3973, ENV); B = "http://127.0.0.1:3973"
def mk(path, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + path).read().decode()
def login(pg, email):
    pg.goto(B + "/login"); pg.wait_for_selector("form"); pg.fill("#email", email); pg.fill("#password", "Senha@123")
    pg.get_by_role("button", name=re.compile("^(Entrar|Sign in)")).click(); pg.wait_for_url(B + "/", timeout=15000); pg.wait_for_load_state("networkidle")
try:
    mk("/__reset"); mk("/__finder_mode?mode=normal", 4010)
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 1366, "height": 900}); pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        # sem plano: paywall
        login(pg, "ok8801@teste.com"); pg.goto(B + "/oportunidades"); pg.wait_for_selector("main h1")
        check("plano grátis: oportunidades bloqueadas (paywall)", pg.get_by_test_id("paywall-cta").count() == 1)
        st, _ = pg.evaluate("()=>fetch('/api/trading/opportunities',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}).then(async r=>[r.status,await r.text()])")
        check("API recusa plano grátis (403)", st == 403)
        ctx.clear_cookies(); mk("/__set_plan?email=ok8802@teste.com&plan=pro"); login(pg, "ok8802@teste.com")
        pg.goto(B + "/oportunidades"); pg.wait_for_selector("[data-testid=op-run]")
        check("usuário escolhe SÓ o estilo: 4 modos e um botão, sem campos de risco/alavancagem/stop", pg.locator(".op-m").count() == 4 and pg.locator("main textarea, main input").count() == 0)
        check("explica que a IA define o resto (risco padrão 10 USDT sem corretora)", "A IA escolhe o ativo" in pg.inner_text(".op-f") and "10 USDT" in pg.inner_text(".op-f"))
        pg.get_by_test_id("op-run").click()
        pg.wait_for_selector("[data-testid=op-result]", timeout=60000)
        cards = pg.get_by_test_id("setup-card"); n = cards.count()
        check("IA definiu risco e alavancagem do estilo (day trade: 10 USDT, até 5x)", all(k in pg.inner_text(".op-sum") for k in ["Day trade", "10 USDT", "5x"]), pg.inner_text(".op-sum")[:120])
        check("até 3 setups distintos, ranqueados", 1 <= n <= 3 and pg.locator(".sc-rank").first.inner_text() == "1", str(n))
        c0 = cards.first; t0 = c0.inner_text()
        check("cartão: entrada, stop, alvos, R:R, risco no stop, tamanho, alavancagem e pontuação", all(k in t0.upper() for k in ["ENTRADA", "STOP-LOSS", "ALVO 1", "R:R", "RISCO NO STOP", "TAMANHO", "ALAVANCAGEM", "PONTUAÇÃO"]))
        loss = float(re.search(r"RISCO NO STOP\s*([\d.,]+) USDT", t0.upper()).group(1).replace(".", "").replace(",", "."))
        check("perda estimada no stop respeita o risco configurado (≤ 10 USDT)", 0 < loss <= 10.2, str(loss))
        check("status de validação visível (pronta/aguardando) e horário da análise", re.search(r"Pronta para entrada|Aguardando entrada", t0) is not None and "Análise" in t0)
        c0.get_by_role("button", name="Ver análise completa").click()
        full = c0.locator(".sc-full").inner_text()
        check("análise completa: ranking explicado, justificativa, riscos, invalidação, cenário alternativo, custos, funding e fonte", all(k in full for k in ["Por que está em 1º", "Justificativa", "Principais riscos", "Invalidação", "Cenário alternativo", "Taxas estimadas", "Funding", "Fonte"]))
        c0.get_by_role("button", name="Ver no gráfico").click(); pg.wait_for_selector(".stc svg", timeout=15000)
        check("gráfico do setup com velas reais e linhas de entrada/stop/alvos", pg.locator(".stc svg rect").count() > 20 and "Stop" in pg.inner_text(".stc"))
        c0.get_by_role("button", name="Atualizar análise").click(); pg.wait_for_function("!document.querySelector('[data-testid=setup-card] [aria-busy=true]')", timeout=60000)
        check("atualizar análise revalida o cartão", pg.get_by_test_id("setup-card").count() == n)
        c0.get_by_test_id("sc-trade").click(); tt = pg.get_by_test_id("trade-ticket")
        tx = tt.inner_text()
        check("ticket: conta de destino, ativo/direção, tipo de ordem, quantidade, SL, TP, alavancagem, margem, perda no stop, taxas e slippage", all(k in tx for k in ["Corretora e conta de destino", "Ativo e direção", "Tipo de ordem", "Quantidade", "Stop-loss", "Take-profit", "Alavancagem", "Margem estimada", "Perda estimada no stop", "Taxas estimadas", "Slippage"]))
        check("sem corretora com envio ligado: ticket deixa claro que nada é enviado", "nada foi enviado" in tx.lower() and "Envio direto desligado" in tx and tt.get_by_test_id("tt-send").count() == 0)
        check("copiar/abrir bloqueados até confirmar os riscos", tt.get_by_test_id("tt-copy").is_disabled() and tt.get_by_test_id("tt-open").get_attribute("aria-disabled") == "true")
        tt.get_by_role("checkbox").check()
        href = tt.get_by_test_id("tt-open").get_attribute("href") or ""
        check("após confirmar: link para a corretora no par certo", href.startswith("https://www.bybit.com/trade/usdt/") and href.endswith("USDT"), href)
        pg.keyboard.press("Escape"); check("Esc fecha o ticket", pg.get_by_test_id("trade-ticket").count() == 0)
        # sem setup confirmado: por padrão recomenda AGUARDAR; "ver mesmo assim" traz o melhor disponível, marcado como mais fraco
        for mode, label in [("scalp", "Scalp"), ("swing", "Swing"), ("hold", "Hold")]:
            pg.locator(".op-m", has_text=label).click(); pg.get_by_test_id("op-run").click()
            pg.wait_for_function("document.querySelector('[data-testid=op-run]') && !document.querySelector('[data-testid=op-run]').disabled", timeout=90000); pg.wait_for_selector("[data-testid=op-result]", timeout=10000)
            n2 = pg.get_by_test_id("setup-card").count()
            if n2 == 0:
                check(f"{label}: sem setup aprovado → recomenda aguardar e oferece 'ver mesmo assim'", "aguardar" in pg.inner_text("[data-testid=op-result]").lower() and pg.get_by_test_id("op-fallback").count() == 1)
                pg.get_by_test_id("op-fallback").click(); pg.wait_for_function("document.querySelector('[data-testid=op-run]') && !document.querySelector('[data-testid=op-run]').disabled", timeout=90000); pg.wait_for_selector("[data-testid=op-result]", timeout=10000)
                n2 = pg.get_by_test_id("setup-card").count()
            check(f"{label}: entrega trade quando há setup ou quando o usuário pede o melhor disponível", n2 >= 1, str(n2))
            if mode == "scalp":
                c1 = pg.get_by_test_id("setup-card").first
                check("scalp sem setup aprovado: cartão 'Melhor disponível', aviso claro, stop e alvo definidos", c1.get_by_test_id("sc-fallback").count() == 1 and "melhor trade disponível" in pg.inner_text(".op-sum").lower() and "STOP-LOSS" in c1.inner_text().upper())
            if mode == "hold": check("hold: futuros 1x (sem spot)", "futuros · alavancagem até 1x" in pg.inner_text(".op-sum"), pg.inner_text(".op-sum")[:120])
        # limites do usuário respeitados na API
        st, body = pg.evaluate("()=>fetch('/api/trading/opportunities',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'day',riskUsd:3,maxLeverage:2})}).then(async r=>[r.status,await r.json()])")
        ok = st == 200 and all(o["sizing"]["lossAtStop"] <= 3.06 and o["sizing"]["leverage"] <= 2 for o in body["opportunities"])
        check("API: perda no stop ≤ risco e alavancagem ≤ limite do usuário", ok, json.dumps([(o["symbol"], o["sizing"]["lossAtStop"], o["sizing"]["leverage"]) for o in body.get("opportunities", [])]))
        st, _ = pg.evaluate("()=>fetch('/api/trading/opportunities',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({maxLeverage:500})}).then(async r=>[r.status,await r.text()])")
        check("API valida parâmetros (alavancagem acima de 50 → 400)", st == 400)
        mb = b.new_context(viewport={"width": 390, "height": 844}, storage_state=ctx.storage_state()).new_page(); mb.goto(B + "/oportunidades"); mb.wait_for_selector("[data-testid=op-run]")
        check("mobile: sem rolagem horizontal", not mb.evaluate("document.documentElement.scrollWidth > innerWidth + 1"))
        check("sem erros de JS", not errs, "; ".join(errs)[:200])
        b.close()
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
finish()
