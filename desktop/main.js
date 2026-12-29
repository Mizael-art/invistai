/** TRADEON para computador: uma janela própria que abre o TRADEON de verdade. Tudo o que muda no site muda aqui na hora.
 *  Este programa não guarda senha nem chave, não lê a página e não envia ordens. */
const { app, BrowserWindow, Menu, Notification, dialog, nativeTheme, screen, session, shell } = require("electron");
const path = require("node:path"), fs = require("node:fs"), R = require("./regras");

// só para teste neste computador, com o app sem instalar: npm start -- --local=3111
const local = !app.isPackaged && /^\d{2,5}$/.test(app.commandLine.getSwitchValue("local")) ? `http://localhost:${app.commandLine.getSwitchValue("local")}` : null, BASE = local ?? R.SITE;
let win = null, tentar = null; const estado = () => path.join(app.getPath("userData"), "janela.json");

function lerJanela() { try { const j = JSON.parse(fs.readFileSync(estado(), "utf8")), b = j.b; const visivel = screen.getAllDisplays().some(({ workArea: a }) => b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 60); return visivel ? { ...b, max: !!j.max } : { max: !!j.max }; } catch { return { max: true }; } }
function guardar() { if (!win || win.isDestroyed()) return; try { fs.writeFileSync(estado(), JSON.stringify({ b: win.getNormalBounds(), max: win.isMaximized() })); } catch { /* sem permissão de escrita: abre no tamanho padrão da próxima vez */ } }
const abrirFora = (u) => { if (R.fora(u)) void shell.openExternal(u); };

function criar() {
  const { max, ...b } = lerJanela();
  win = new BrowserWindow({ width: 1360, height: 860, ...b, minWidth: 380, minHeight: 560, show: false, title: "TRADEON", icon: path.join(__dirname, "icon.png"), backgroundColor: "#080A09", autoHideMenuBar: true, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: true } });
  if (max) win.maximize(); win.once("ready-to-show", () => win.show()); win.on("close", guardar); win.on("closed", () => { win = null; });
  const w = win.webContents; w.setUserAgent(`${w.getUserAgent().replace(/\s(tradeon-desktop|TRADEON|Electron)\/\S+/gi, "")} TradeonPC/${app.getVersion()}`);
  // links: o TRADEON fica na janela; o resto abre no navegador
  w.setWindowOpenHandler(({ url }) => { if (R.dentro(url, BASE)) void win.loadURL(url); else abrirFora(url); return { action: "deny" }; });
  const barra = (e, url) => { if (!R.dentro(url, BASE)) { e.preventDefault(); abrirFora(url); } }; w.on("will-navigate", (e) => barra(e, e.url)); w.on("will-redirect", (e) => { if (e.isMainFrame) barra(e, e.url); });
  w.on("did-fail-load", (_e, cod, _d, _u, principal) => { if (!principal || cod === -3) return; void win.loadFile("offline.html"); clearTimeout(tentar); tentar = setTimeout(() => { if (win) void win.loadURL(BASE).catch(() => {}); }, 5000); });
  w.on("render-process-gone", () => { if (win) win.reload(); });
  w.on("context-menu", (_e, p) => { const m = []; if (p.misspelledWord) for (const s of p.dictionarySuggestions.slice(0, 4)) m.push({ label: s, click: () => w.replaceMisspelling(s) }); if (p.isEditable) m.push({ role: "cut", label: "Recortar" }, { role: "copy", label: "Copiar" }, { role: "paste", label: "Colar" }); else if (p.selectionText.trim()) m.push({ role: "copy", label: "Copiar" }); if (m.length) Menu.buildFromTemplate(m).popup({ window: win }); });
  void win.loadURL(BASE).catch(() => {});
}
function menu() {
  const ir = (label, accelerator, f) => ({ label, accelerator, click: () => win && f(win.webContents) });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "TRADEON", submenu: [ir("Início", "Alt+Home", (w) => void w.loadURL(BASE)), ir("Gráfico", "Ctrl+G", (w) => void w.loadURL(`${BASE}/grafico`)), ir("Voltar", "Alt+Left", (w) => w.navigationHistory.canGoBack() && w.navigationHistory.goBack()), ir("Avançar", "Alt+Right", (w) => w.navigationHistory.canGoForward() && w.navigationHistory.goForward()), ir("Atualizar", "F5", (w) => w.reload()), { type: "separator" }, { label: "Sobre", click: () => void dialog.showMessageBox(win, { title: "TRADEON", message: `TRADEON para computador ${app.getVersion()}`, detail: "Mostra o TRADEON ao vivo, sempre na versão mais nova." }) }, { role: "quit", label: "Sair" }] },
    { label: "Editar", submenu: [{ role: "undo", label: "Desfazer" }, { role: "redo", label: "Refazer" }, { role: "cut", label: "Recortar" }, { role: "copy", label: "Copiar" }, { role: "paste", label: "Colar" }, { role: "selectAll", label: "Selecionar tudo" }] },
    { label: "Ver", submenu: [{ role: "zoomIn", label: "Aumentar", accelerator: "Ctrl+=" }, { role: "zoomOut", label: "Diminuir" }, { role: "resetZoom", label: "Tamanho normal" }, { role: "togglefullscreen", label: "Tela cheia" }] },
  ]));
}
/** Avisos do Windows (ordem executada, alvo, stop, alerta de preço): a mesma consulta que o site faz, com a sessão do usuário. */
function avisos() {
  let desde = new Date().toISOString(); const vistos = new Set();
  setInterval(async () => {
    if (!win || win.isFocused() || !Notification.isSupported() || !R.doSite(win.webContents.getURL(), BASE)) return;
    try { const r = await win.webContents.session.fetch(`${BASE}/api/notifications/recent?after=${encodeURIComponent(desde)}`, { cache: "no-store" }); if (!r.ok) return; const { items = [] } = await r.json();
      for (const n of items) { desde = n.created_at; if (vistos.has(n.id)) continue; vistos.add(n.id); const x = new Notification({ title: String(n.title), body: String(n.message ?? ""), icon: path.join(__dirname, "icon.png") }); x.on("click", () => { if (!win) return; if (win.isMinimized()) win.restore(); win.focus(); if (n.target) void win.loadURL(R.alvo(n.target, BASE)); }); x.show(); } } catch { /* sem rede: tenta na próxima volta */ }
  }, 20_000);
}

app.setAppUserModelId("br.com.tradeonaiapp.desktop");
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (!win) return criar(); if (win.isMinimized()) win.restore(); win.focus(); });
  app.whenReady().then(() => {
    nativeTheme.themeSource = "system"; const s = session.defaultSession, pode = new Set(["notifications", "fullscreen", "clipboard-sanitized-write"]);
    s.setPermissionRequestHandler((w, p, ok) => ok(pode.has(p) && R.doSite(w.getURL(), BASE))); s.setPermissionCheckHandler((_w, p, origem) => pode.has(p) && R.doSite(origem, BASE));
    menu(); criar(); avisos();
  });
  app.on("web-contents-created", (_e, w) => w.on("will-attach-webview", (e) => e.preventDefault())); app.on("window-all-closed", () => app.quit());
}
