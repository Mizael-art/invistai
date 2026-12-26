"""Gera os prints do Aprender (guia do app) com marcadores numerados.
Roda o app com dados simulados (conta demo, corretora de teste), tira os prints no tamanho de celular e grava, para cada print,
a posição (em %) dos elementos indicados — o guia desenha os números em cima da imagem. Uso: npm run build && python3 scripts/guide-shots.py"""
import base64, json, os, re, subprocess, sys, time, urllib.request, uuid
sys.path.insert(0, "tests/e2e")
from playwright.sync_api import sync_playwright
from common import mock, start, stop, enable_2fa

OUT = "public/aprender"; os.makedirs(OUT, exist_ok=True)
m = mock(); sb = subprocess.Popen(["node", "tests/mock-supabase.mjs"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1)
X = "http://127.0.0.1:4010"; K = "k" * 48
ENV = {"SUPABASE_URL": "http://127.0.0.1:4020", "SUPABASE_ANON_KEY": "anon-test", "COINGECKO_BASE_URL": X + "/ok", "NEWS_API_BASE_URL": X + "/ok", "NEWS_API_KEY": "t", "REGISTER_RATE_IP_PER_HOUR": "1000",
       "BILLING_DB_SECRET": "test-billing-secret-0123456789abcdef-0123", "BROKER_ENC_KEY": base64.b64encode(b"k" * 32).decode(), "BOT_SECRET": K,
       "BYBIT_BASE_URL": X + "/bybitx", "BYBIT_TESTNET_URL": X + "/bybitt"}
s1 = start(3990, ENV); B = "http://127.0.0.1:3990"
def mk(p, port=4020): return urllib.request.urlopen(f"http://127.0.0.1:{port}" + p).read().decode()
def api(pg, method, path, body=None):
    s, t = pg.evaluate("([m,p,b])=>fetch(p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined}).then(async r=>[r.status,await r.text()])", [method, path, body])
    try: return s, json.loads(t)
    except Exception: return s, {}
SHOTS = {}
def shot(pg, sid, pins, full=False, clip_sel=None):
    """pins: [(seletor, rótulo)] — o número de cada marcador segue a ordem da lista."""
    pg.wait_for_timeout(700)
    vp = pg.viewport_size; clip = None
    if clip_sel:
        bb = pg.locator(clip_sel).first.bounding_box(); clip = {"x": 0, "y": max(0, bb["y"] - 8), "width": vp["width"], "height": min(bb["height"] + 16, 1400)}
    path = f"{OUT}/{sid}.png"; pg.screenshot(path=path, clip=clip, full_page=full)
    sy = pg.evaluate("scrollY"); H = pg.evaluate("document.documentElement.scrollHeight")
    base = {"width": vp["width"], "height": clip["height"] if clip else H if full else vp["height"]}
    out = []
    for i, (sel, label) in enumerate(pins, 1):
        loc = pg.locator(sel).first; bb = loc.bounding_box() if loc.count() else None
        if not bb: print("  sem elemento:", sid, sel); continue
        # marcador no canto superior esquerdo do elemento (não cobre o texto)
        y = bb["y"] + min(6, bb["height"] / 4) + (sy if full else 0) - (clip["y"] if clip else 0)
        cx = (bb["x"] + 2) / base["width"] * 100; cy = y / base["height"] * 100
        out.append({"n": i, "x": round(max(3, min(97, cx)), 2), "y": round(max(2, min(98, cy)), 2), "label": label})
    SHOTS[sid] = {"w": base["width"], "h": base["height"], "pins": out}; print("print:", sid, len(out), "marcadores")
try:
    mk("/__reset")
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="pt-BR"); pg = ctx.new_page()
        email = "ok5501@teste.com"; mk(f"/__set_plan?email={email}&plan=max")
        # visitante
        pg.goto(B + "/login"); pg.wait_for_selector("form"); shot(pg, "login", [("#email", "Seu e-mail"), ("#password", "Sua senha"), ("form button[type=submit]", "Entrar"), ("a[href*=cadastro], a[href*=registr]", "Criar conta grátis")])
        pg.fill("#email", email); pg.fill("#password", "Senha@123"); pg.get_by_role("button", name=re.compile("^Entrar")).click(); pg.wait_for_url(B + "/", timeout=15000); pg.wait_for_load_state("networkidle")
        # criar demo
        pg.click("[data-testid=acct-switch]"); pg.wait_for_selector("[data-testid=acct-sheet]"); pg.fill("[data-testid=demo-balance]", "10000")
        shot(pg, "demo-criar", [("[data-testid=acct-real]", "Conta real (sua corretora)"), ("[data-testid=demo-balance]", "Saldo da demo que você quer"), (".acs-quick", "Atalhos de saldo"), ("[data-testid=demo-create]", "Criar e usar a demo")])
        pg.click("[data-testid=demo-create]"); pg.wait_for_function("document.querySelector('[data-testid=acct-switch]')?.innerText.includes('Conta demo')", timeout=20000)
        st, j = api(pg, "GET", "/api/broker"); D = next(c["id"] for c in j["connections"] if c["exchange"] == "demo")
        api(pg, "POST", f"/api/broker/{D}/orders", {"clientId": uuid.uuid4().hex, "symbol": "BTCUSDT", "side": "long", "type": "market", "qty": 0.02, "stopLoss": 62000, "takeProfit": 70000, "leverage": 5, "confirmed": True})
        api(pg, "POST", f"/api/broker/{D}/orders", {"clientId": uuid.uuid4().hex, "symbol": "ETHUSDT", "side": "short", "type": "market", "qty": 0.3, "stopLoss": 3400, "takeProfit": 3000, "leverage": 3, "confirmed": True})
        pg.goto(B + "/"); pg.wait_for_selector("[data-testid=bal-equity]", timeout=20000); pg.wait_for_timeout(1200)
        shot(pg, "inicio", [("[data-testid=acct-switch]", "Trocar de conta (real ↔ demo)"), ("[data-testid=bal-equity]", "Seu patrimônio"), ("[data-testid=bal-eye]", "Esconder valores"), (".qg", "Atalhos"), ("header button[aria-label*=otific], header a[href='/notificacoes']", "Avisos (sino)"), ("a.bn-c", "Operar")])
        pg.evaluate("window.scrollTo(0, document.querySelector('.ml')?.getBoundingClientRect().top + scrollY - 80 || 600)"); pg.wait_for_timeout(500)
        shot(pg, "mercados", [(".ml [role=tablist], .ml-tabs", "Listas: favoritos, em alta, maiores altas…"), ("[data-testid=ml-row]", "Toque para abrir o contrato no Operar")])
        # Operar
        pg.goto(B + "/trade?s=BTCUSDT"); pg.wait_for_selector("[data-testid=view-chart]"); pg.click("[data-testid=view-chart]"); pg.wait_for_timeout(2500)
        shot(pg, "operar-grafico", [(".bx-sym button, .tt-symbtn", "Escolher o contrato"), ("[data-testid=acct-switch]", "Conta em uso"), ("[data-testid=view-trade]", "Ir para o formulário de ordem"), ("[data-testid=sub-ai]", "IA TRADEON analisa este gráfico"), (".bx-bar", "Atalho Long / Short")])
        pg.click("[data-testid=view-trade]"); pg.wait_for_timeout(1500)
        frm = ".tt-c"
        shot(pg, "operar-ordem", [(f"{frm} .tt-lev", "Alavancagem"), (f"{frm} [aria-label='Tipo de ordem']", "Mercado ou Limite"), (f"{frm} [aria-label=Quantidade]", "Quantidade"), (f"{frm} [data-testid=pct-slider]", "Quanto do saldo usar (%)"), (f"{frm} [data-testid=tpsl]", "Alvo e stop (opcional)"), (f"{frm} .tt-go.tt-long", "Comprar (Long)"), (f"{frm} .tt-go.tt-short", "Vender (Short)"), (".bxb-side.ask", "Livro de ofertas (preços de venda e compra)")])
        pg.locator("[data-testid=pos-card]").first.scroll_into_view_if_needed(); pg.wait_for_timeout(800)
        shot(pg, "operar-posicao", [("[data-testid=pos-card] .bxp-sym", "Contrato da posição"), ("[data-testid=pos-pnl]", "Lucro ou prejuízo agora"), ("[data-testid=pos-card] .liq", "Preço de liquidação (evite chegar perto)"), ("[data-testid=pos-tpsl-row]", "Alvo e stop da posição"), ("[data-testid=pos-set-tpsl]", "Mudar alvo/stop"), ("[data-testid=pos-trailing]", "Stop que acompanha o lucro"), ("[data-testid=pos-close]", "Fechar a posição")], clip_sel="[data-testid=pos-card]")
        pg.click("[data-testid=pos-set-tpsl]"); pg.wait_for_selector("[data-testid=pos-sheet]"); pg.locator("[data-testid=pos-sheet] .chip").first.click(); pg.wait_for_timeout(300)
        shot(pg, "operar-tpsl", [("[aria-label='Take profit da posição']", "Alvo: fecha no lucro"), ("[aria-label='Stop loss da posição']", "Stop: limita o prejuízo"), (".bxs-est", "Quanto você ganharia no alvo"), ("[data-testid=sheet-confirm]", "Confirmar")])
        pg.keyboard.press("Escape")
        # IA
        pg.click("[data-testid=view-chart]"); pg.click("[data-testid=sub-ai]"); pg.wait_for_timeout(1500)
        shot(pg, "ia-terminal", [("[data-testid=sub-ai]", "Aba IA TRADEON"), ("[aria-label='Tempo gráfico']", "Tempo das velas"), ("[data-testid=ai-run]", "Pedir a análise"), ("[data-testid=ai-ask]", "Perguntar sobre o gráfico")])
        pg.click("[data-testid=ai-run]"); pg.wait_for_timeout(10500); print("  ia:", pg.inner_text("[data-testid=ai-panel]")[:200].replace("\n", " | "))
        if pg.locator("[data-testid=ai-card], [data-testid=ai-wait]").count(): shot(pg, "ia-resultado", [("[data-testid=ai-card], [data-testid=ai-wait]", "Resposta da IA: trade com entrada, stop e alvo — ou 'aguardar'"), ("[data-testid=ai-use]", "Levar para o formulário")])
        # Robôs
        pg.goto(B + "/robos"); pg.wait_for_selector("[data-testid=tb-create]"); pg.wait_for_timeout(800)
        shot(pg, "robos-vitrine", [("[data-testid=tb-tab-pub]", "Vitrine: robôs de outros usuários"), ("[data-testid=tb-tab-mine]", "Seus robôs"), ("[data-testid=tb-create]", "Criar um robô"), (".tbz-types", "Tipos: Grid, DCA e Combo")])
        pg.click("[data-testid=tb-create]"); pg.wait_for_selector("[data-testid=tb-sheet]"); pg.wait_for_timeout(1500)
        shot(pg, "robos-criar", [(".tbs-type", "Tipo de robô"), ("[aria-label=Conexão]", "Conta (demo ou real)"), ("[aria-label=Contrato]", "Contrato"), (".tbs-sug", "Preencher faixa automática"), ("[aria-label=Stop]", "Stop obrigatório do robô"), ("[data-testid=tb-inv]", "Quanto investir"), ("[data-testid=tb-confirm]", "Digite ATIVAR para ligar")], full=True)
        pg.keyboard.press("Escape"); pg.goto(B + "/robos")
        # Avisos e alertas
        pg.goto(B + "/notificacoes"); pg.wait_for_selector("[data-testid=trade-alerts]"); pg.locator("[data-testid=trade-alerts]").scroll_into_view_if_needed()
        shot(pg, "alertas", [("[data-testid=push-enable], [data-testid=push-on]", "Receber avisos no celular"), ("[aria-label=Contrato]", "Contrato"), ("[aria-label=Condição]", "Acima ou abaixo de"), ("[aria-label='Preço do alerta']", "Preço"), ("[data-testid=alert-create]", "Criar alerta")], clip_sel="[data-testid=trade-alerts]")
        # Corretora (conectar)
        pg.click("[data-testid=acct-switch]") if pg.locator("[data-testid=acct-switch]").count() else None
        pg.goto(B + "/corretora?c=new"); pg.evaluate("document.cookie='iv_acct=real; path=/'"); pg.goto(B + "/corretora?c=new"); pg.wait_for_selector("[data-testid=bk-form]")
        shot(pg, "corretora-conectar", [("label:has(input[value=bybit])", "Escolha a corretora"), ("label:has(input[name=mode][value=trade])", "Ler e operar"), ("[data-testid=bk-key]", "Chave da API (API Key)"), ("[data-testid=bk-secret]", "Segredo (API Secret)"), ("[data-testid=bk-connect]", "Conectar")], full=True)
        # Segurança
        pg.goto(B + "/perfil#seguranca"); pg.wait_for_selector("[data-testid=tfa-start]"); pg.click("[data-testid=tfa-start]"); pg.wait_for_selector("[data-testid=tfa-secret]"); pg.locator("[data-testid=security]").scroll_into_view_if_needed()
        shot(pg, "seguranca-2fa", [(".sec-qr", "Leia este QR no app autenticador"), ("[data-testid=tfa-secret]", "Ou digite esta chave"), ("[data-testid=tfa-code]", "Código de 6 números do app"), ("[data-testid=tfa-enable]", "Ligar")], clip_sel="[data-testid=security]")
        pg.goto(B + "/perfil#cores"); pg.wait_for_selector("[data-testid=palette]"); pg.locator("[data-testid=palette]").scroll_into_view_if_needed()
        shot(pg, "perfil-cores", [("[data-testid=palette]", "Cor do app")], clip_sel="#cores")
        b.close()
    # imagens em WebP (menores) e as posições dos marcadores
    from PIL import Image
    for sid in SHOTS:
        im = Image.open(f"{OUT}/{sid}.png").convert("RGB"); im.thumbnail((780, 4000)); im.save(f"{OUT}/{sid}.webp", "WEBP", quality=80); os.remove(f"{OUT}/{sid}.png")
    json.dump(SHOTS, open("lib/guide/shots.json", "w"), ensure_ascii=False, indent=1); print("ok:", len(SHOTS), "prints")
finally:
    stop(s1); stop(m); os.killpg(os.getpgid(sb.pid), 15)
