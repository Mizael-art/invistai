/** TRADEON para computador. A interface do terminal vem do servidor do TRADEON e só existe para este programa; aqui ficam janelas, bandeja, avisos, atualização e registro.
 *  Este programa não guarda senha nem chave, não lê a página e não envia ordens. */
const { app, BrowserWindow, Menu, Notification, Tray, dialog, nativeImage, nativeTheme, powerMonitor, screen, session, shell } = require("electron");
const path = require("node:path"), fs = require("node:fs"), R = require("./regras");
// só para teste neste computador, com o app sem instalar: npm start -- --local=3111
const local = !app.isPackaged && /^\d{2,5}$/.test(app.commandLine.getSwitchValue("local")) ? `http://localhost:${app.commandLine.getSwitchValue("local")}` : null, BASE = local ?? R.SITE, CASA = `${BASE}/grafico`;
const janelas = new Map(); let bandeja = null, saindo = false, novo = null; const dado = (n) => path.join(app.getPath("userData"), n), ICONE = path.join(__dirname, "icon.png");

// identificação para o servidor. Vale para o programa inteiro e antes da primeira janela: trocar por janela às vezes se perdia ao abrir
app.userAgentFallback = R.agente(app.userAgentFallback, app.getVersion());

// ---------- registro: o que aconteceu com o programa, sem endereços completos nem dados da conta ----------
function log(t, x = "") { try { const f = dado("tradeon.log"); if (fs.existsSync(f) && fs.statSync(f).size > 1e6) fs.renameSync(f, dado("tradeon.antigo.log")); fs.appendFileSync(f, `${new Date().toISOString()} ${t} ${R.limpo(x)}\n`); } catch { /* sem escrita: segue sem registro */ } }
process.on("uncaughtException", (e) => log("erro", e.stack)); process.on("unhandledRejection", (e) => log("promessa", e?.message));
function ler(n, d) { try { return { ...d, ...JSON.parse(fs.readFileSync(dado(n), "utf8")) }; } catch { return d; } }
function gravar(n, v) { try { fs.writeFileSync(dado(n), JSON.stringify(v)); } catch { /* sem permissão: usa o padrão da próxima vez */ } }
let op = { bandeja: true, avisado: false };

// ---------- janelas ----------
function lugar(id) { const j = ler(`janela${id === 1 ? "" : id}.json`, {}), b = j.b; const ve = b && screen.getAllDisplays().some(({ workArea: a }) => b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 60); return ve ? { ...b, max: !!j.max } : { max: id === 1 ? j.max ?? true : false }; }
const abrirFora = (u) => { if (R.fora(u)) void shell.openExternal(u); }, principal = () => janelas.get(1) ?? [...janelas.values()][0] ?? null, foco = () => BrowserWindow.getFocusedWindow() ?? principal();
const mostrar = (w = principal()) => { if (!w) return criar(1); if (w.isMinimized()) w.restore(); w.show(); w.focus(); };
// páginas sem a barra do terminal (entrar, pagamento, sem conexão) ganham uma faixa para arrastar a janela
const FAIXA = "html:not(:has(.pcx)){padding-top:36px!important}html:not(:has(.pcx))::before{content:'TRADEON';position:fixed;z-index:2147483647;top:0;left:0;right:0;height:36px;padding-left:14px;font:600 12px/36px 'Segoe UI',sans-serif;color:#A0A8A4;background:#0B0F0D;-webkit-app-region:drag;app-region:drag}";
function criar(id, url) {
  if (!id) { id = 2; while (janelas.has(id) && id < 9) id++; if (janelas.has(id)) return mostrar(janelas.get(id)); } const { max, ...b } = lugar(id);
  const win = new BrowserWindow({ width: 1440, height: 880, ...b, minWidth: 1000, minHeight: 620, show: false, title: "TRADEON", icon: ICONE, backgroundColor: "#0B0F0D", titleBarStyle: "hidden", titleBarOverlay: { color: "#00000000", symbolColor: "#8A938F", height: 40 }, autoHideMenuBar: true, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: true, backgroundThrottling: false } });
  janelas.set(id, win); if (max) win.maximize(); win.once("ready-to-show", () => win.show()); const guardar = () => { if (!win.isDestroyed()) gravar(`janela${id === 1 ? "" : id}.json`, { b: win.getNormalBounds(), max: win.isMaximized() }); };
  win.on("close", (e) => { guardar(); if (!saindo && op.bandeja && [...janelas.values()].filter((w) => w.isVisible()).length <= 1) { e.preventDefault(); win.hide(); if (!op.avisado && Notification.isSupported()) { op.avisado = true; gravar("opcoes.json", op); const n = new Notification({ title: "O TRADEON continua aberto", body: "Ele fica ao lado do relógio para avisar dos seus alertas. Para fechar de vez, clique no ícone e em Sair.", icon: ICONE }); n.on("click", () => mostrar(win)); n.show(); } } }); win.on("closed", () => janelas.delete(id));
  const w = win.webContents; let falhas = 0, quedas = 0, tentar = null;
  // links: o TRADEON fica no programa (Ctrl+clique abre outra janela); o resto abre no navegador
  w.setWindowOpenHandler(({ url: u, disposition: d }) => { if (!R.dentro(u, BASE)) abrirFora(u); else if (R.doSite(u, BASE) && ["new-window", "foreground-tab", "background-tab"].includes(d)) criar(0, u); else void win.loadURL(u); return { action: "deny" }; });
  const barra = (e, u) => { if (!R.dentro(u, BASE)) { e.preventDefault(); abrirFora(u); } }; w.on("will-navigate", (e) => barra(e, e.url)); w.on("will-redirect", (e) => { if (e.isMainFrame) barra(e, e.url); }); w.on("dom-ready", () => { void w.insertCSS(FAIXA).catch(() => {}); });
  w.on("did-finish-load", () => { if (R.dentro(w.getURL(), BASE)) falhas = 0; });
  w.on("did-fail-load", (_e, cod, _d, _u, main) => { if (!main || cod === -3) return; log("sem conexão", String(cod)); void win.loadFile("offline.html"); clearTimeout(tentar); tentar = setTimeout(() => { if (!win.isDestroyed()) void win.loadURL(R.janela(url ?? CASA, id)).catch(() => {}); }, Math.min(30_000, 3000 * 2 ** falhas++)); });
  w.on("render-process-gone", (_e, d) => { log("página caiu", `${d.reason} ${d.exitCode}`); if (d.reason === "clean-exit" || win.isDestroyed()) return; if (++quedas <= 3) win.reload(); else void dialog.showMessageBox(win, { type: "error", message: "O TRADEON fechou sozinho várias vezes", detail: "Feche outros programas pesados e abra de novo. Se continuar, mande o arquivo de registro para o suporte.", buttons: ["Tentar de novo", "Abrir registro"] }).then(({ response }) => { quedas = 0; if (response) shell.showItemInFolder(dado("tradeon.log")); win.reload(); }); }); setInterval(() => { quedas = 0; }, 6e5).unref();
  win.on("unresponsive", () => { log("travou"); void dialog.showMessageBox(win, { message: "O TRADEON não está respondendo", buttons: ["Esperar", "Recarregar"] }).then(({ response }) => { if (response && !win.isDestroyed()) { w.forcefullyCrashRenderer(); win.reload(); } }); });
  w.on("context-menu", (_e, p) => { const m = []; if (p.misspelledWord) for (const s of p.dictionarySuggestions.slice(0, 4)) m.push({ label: s, click: () => w.replaceMisspelling(s) }); if (p.linkURL && R.doSite(p.linkURL, BASE)) m.push({ label: "Abrir em outra janela", click: () => criar(0, p.linkURL) }); if (p.isEditable) m.push({ role: "cut", label: "Recortar" }, { role: "copy", label: "Copiar" }, { role: "paste", label: "Colar" }); else if (p.selectionText.trim()) m.push({ role: "copy", label: "Copiar" }); if (m.length) Menu.buildFromTemplate(m).popup({ window: win }); });
  void win.loadURL(R.janela(url ?? CASA, id)).catch(() => {}); return win;
}
const ir = (c) => { const w = foco(); if (!w) return void criar(1, BASE + c); mostrar(w); void w.loadURL(BASE + c); };
function menus() {
  const it = (label, accelerator, f) => ({ label, accelerator, click: () => { const w = foco(); if (w) f(w.webContents); } });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "TRADEON", submenu: [{ label: "Nova janela", accelerator: "Ctrl+N", click: () => criar(0) }, { label: "Gráficos", accelerator: "Ctrl+G", click: () => ir("/grafico") }, { label: "Scanner", accelerator: "Ctrl+Shift+S", click: () => ir("/scanner") }, { label: "Laboratório", accelerator: "Ctrl+Shift+L", click: () => ir("/lab") }, it("Voltar", "Alt+Left", (w) => w.navigationHistory.canGoBack() && w.navigationHistory.goBack()), it("Avançar", "Alt+Right", (w) => w.navigationHistory.canGoForward() && w.navigationHistory.goForward()), it("Atualizar", "F5", (w) => w.reload()), { type: "separator" }, { label: "Sobre", click: sobre }, { label: "Sair", accelerator: "Ctrl+Q", click: sair }] },
    { label: "Editar", submenu: [{ role: "undo", label: "Desfazer" }, { role: "redo", label: "Refazer" }, { role: "cut", label: "Recortar" }, { role: "copy", label: "Copiar" }, { role: "paste", label: "Colar" }, { role: "selectAll", label: "Selecionar tudo" }] },
    { label: "Ver", submenu: [{ role: "zoomIn", label: "Aumentar", accelerator: "Ctrl+=" }, { role: "zoomOut", label: "Diminuir" }, { role: "resetZoom", label: "Tamanho normal" }, { role: "togglefullscreen", label: "Tela cheia" }] }]));
  if (!bandeja) { bandeja = new Tray(nativeImage.createFromPath(ICONE).resize({ width: 16, height: 16 })); bandeja.setToolTip("TRADEON"); bandeja.on("click", () => mostrar()); }
  bandeja.setContextMenu(Menu.buildFromTemplate([{ label: "Abrir o TRADEON", click: () => mostrar() }, { label: "Nova janela", click: () => criar(0) }, { type: "separator" }, { label: "Gráficos", click: () => ir("/grafico") }, { label: "Scanner", click: () => ir("/scanner") }, { label: "Alertas", click: () => ir("/alertas") }, { type: "separator" }, { label: "Continuar ao lado do relógio quando eu fechar", type: "checkbox", checked: op.bandeja, click: (m) => { op.bandeja = m.checked; gravar("opcoes.json", op); } }, { label: "Abrir junto com o Windows", type: "checkbox", checked: app.getLoginItemSettings().openAtLogin, enabled: app.isPackaged, click: (m) => app.setLoginItemSettings({ openAtLogin: m.checked, args: ["--quieto"] }) }, { type: "separator" }, { label: novo ? `Instalar a versão ${novo} agora` : "Procurar atualização", click: () => (novo ? instalar() : void procurar(true)) }, { label: "Registro do programa", click: () => { log("registro aberto"); shell.showItemInFolder(dado("tradeon.log")); } }, { label: "Sobre", click: sobre }, { label: "Sair", click: sair }]));
}
const sobre = () => void dialog.showMessageBox({ title: "TRADEON", message: `TRADEON para computador ${app.getVersion()}`, detail: "Terminal profissional do TRADEON. As telas estão sempre na versão mais nova; este programa se atualiza sozinho." });
const sair = () => { saindo = true; app.quit(); };

// ---------- atualização: baixa sozinho e instala ao sair, ou na hora se a pessoa pedir ----------
let up = null; const instalar = () => { saindo = true; up?.quitAndInstall(true, true); };
async function procurar(avisar = false) { if (!app.isPackaged) { if (avisar) void dialog.showMessageBox({ message: "A atualização só funciona no programa instalado." }); return; } try { if (!up) { up = require("electron-updater").autoUpdater; up.autoDownload = true; up.autoInstallOnAppQuit = true; up.logger = null; up.on("error", (e) => log("atualização", e?.message)); up.on("update-downloaded", ({ version }) => { novo = version; log("versão baixada", version); menus(); if (Notification.isSupported()) { const n = new Notification({ title: `TRADEON ${version} pronto`, body: "Clique para instalar agora, ou ele instala quando você sair.", icon: ICONE }); n.on("click", instalar); n.show(); } }); } const r = await up.checkForUpdates(); if (avisar) void dialog.showMessageBox({ message: r?.isUpdateAvailable ? `Baixando a versão ${r.updateInfo.version}. Aviso quando estiver pronta.` : "Você já está na versão mais nova." }); } catch (e) { log("atualização", e?.message); if (avisar) void dialog.showMessageBox({ message: "Não consegui procurar a atualização agora.", detail: "Confira a internet e tente de novo." }); } }

// ---------- avisos do Windows: a mesma consulta que o site faz, com a sessão da pessoa ----------
function avisos() {
  let desde = new Date().toISOString(); const vistos = new Set();
  setInterval(async () => { const w = principal(); if (!w || w.isDestroyed() || [...janelas.values()].some((x) => x.isFocused()) || !Notification.isSupported()) return;
    try { const r = await session.defaultSession.fetch(`${BASE}/api/notifications/recent?after=${encodeURIComponent(desde)}`, { cache: "no-store", credentials: "include" }); if (!r.ok) return; const { items = [] } = await r.json();
      for (const n of items) { desde = n.created_at; if (vistos.has(n.id)) continue; vistos.add(n.id); if (vistos.size > 500) vistos.delete(vistos.values().next().value); const x = new Notification({ title: String(n.title), body: String(n.message ?? ""), icon: ICONE }); x.on("click", () => { const q = principal(); mostrar(q); if (n.target && q) void q.loadURL(R.alvo(n.target, BASE)); }); x.show(); } } catch { /* sem rede: tenta na próxima volta */ } }, 20_000);
}
app.setAppUserModelId("br.com.tradeonaiapp.desktop");
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => mostrar());
  app.whenReady().then(() => {
    op = ler("opcoes.json", op); nativeTheme.themeSource = "system"; log("abriu", app.getVersion()); const s = session.defaultSession, pode = new Set(["notifications", "fullscreen", "clipboard-sanitized-write", "clipboard-read"]);
    s.setPermissionRequestHandler((w, p, ok) => ok(pode.has(p) && R.doSite(w.getURL(), BASE))); s.setPermissionCheckHandler((_w, p, origem) => pode.has(p) && R.doSite(origem, BASE));
    menus(); const w = criar(1); if (process.argv.includes("--quieto")) { w.removeAllListeners("ready-to-show"); } avisos(); setTimeout(() => void procurar(), 15_000); setInterval(() => void procurar(), 6 * 36e5);
    // voltou da suspensão: recarrega se a página ficou sem conexão
    powerMonitor.on("resume", () => { log("voltou da suspensão"); for (const x of janelas.values()) if (!R.dentro(x.webContents.getURL(), BASE)) void x.loadURL(CASA).catch(() => {}); });
  });
  app.on("before-quit", () => { saindo = true; }); app.on("web-contents-created", (_e, w) => w.on("will-attach-webview", (e) => e.preventDefault())); app.on("child-process-gone", (_e, d) => log("processo caiu", `${d.type} ${d.reason}`)); app.on("window-all-closed", () => app.quit());
}
