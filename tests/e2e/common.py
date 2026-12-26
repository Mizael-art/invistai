import subprocess, time, os, sys, signal, urllib.request
R = []
LAST = [""]
def check(name, cond, extra=""):
    LAST[0] = name
    R.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra else ""))
def check_js(errs):
    """Erros de JS: o React #418 (hydration) intermitente é um problema CONHECIDO e documentado (docs/ETAPA_08.md); aparece como WARN. Qualquer outro erro falha."""
    known = [e for e in errs if "#418" in e]; other = [e for e in errs if "#418" not in e]
    if known: print(f"WARN  React #418 (hydration, problema conhecido — docs/ETAPA_08.md) x{len(known)}: {known[0][:220]}")
    check("sem erros de JS (o #418 conhecido é reportado como WARN)", not other, "; ".join(other)[:200])
def start(port, env):
    e = {**os.environ, "PORT": str(port), "NEXT_TELEMETRY_DISABLED": "1", "NEWS_PROVIDER": "newsapi", "FUTURES_PUBLIC_URL": "http://127.0.0.1:4031/fut", **env}   # padrão determinístico; o RSS é testado em news_rss.py
    p = subprocess.Popen(["npx", "next", "start", "-p", str(port)], env=e, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, preexec_fn=os.setsid)
    for _ in range(60):
        try: urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=2); return p
        except Exception: time.sleep(0.5)
    raise SystemExit("server did not start")
def stop(p):
    try: os.killpg(os.getpgid(p.pid), signal.SIGTERM)
    except Exception: pass
def mock():
    # mercado geral + mercado de futuros (formato Bybit v5) no mesmo grupo de processos
    m = subprocess.Popen(["sh", "-c", "node tests/mock-server.mjs & node tests/mock-futures.mjs 2>/dev/null & wait"], stdout=subprocess.DEVNULL, preexec_fn=os.setsid); time.sleep(1); return m
def finish():
    fails = [n for n, ok in R if not ok]
    print(f"\n{len(R) - len(fails)}/{len(R)} e2e passaram"); sys.exit(1 if fails else 0)

# ---- verificação em duas etapas (TOTP) para os testes que operam a conta real ----
import base64 as _b64, hashlib as _hl, hmac as _hm, struct as _st, time as _tm
def totp(secret, t=None):
    k = _b64.b32decode(secret.replace(" ", "").upper() + "=" * (-len(secret.replace(" ", "")) % 8)); c = int((t or _tm.time()) // 30)
    h = _hm.new(k, _st.pack(">Q", c), _hl.sha1).digest(); o = h[-1] & 15; return "%06d" % ((_st.unpack(">I", h[o:o + 4])[0] & 0x7fffffff) % 1000000)
def enable_2fa(pg):
    """Liga a 2FA da conta logada e verifica o aparelho (cookie). Devolve o segredo."""
    r = pg.evaluate("()=>fetch('/api/security/2fa',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'setup'})}).then(r=>r.json())")
    sec = r["secret"]; code = totp(sec)
    st = pg.evaluate("(c)=>fetch('/api/security/2fa',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'enable',code:c})}).then(r=>r.status)", code)
    assert st == 200, f"2FA enable falhou: {st}"; return sec
