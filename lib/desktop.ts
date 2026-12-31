/** Instalador mais novo do app de PC (gerado pelo GitHub Actions em .github/workflows/desktop.yml). */
export const PC_SETUP = "https://github.com/Mizael-art/invistai/releases/latest/download/TRADEON-Setup.exe";
/** Nas versões 1.0.0 e 1.1.0 a identificação TradeonPC às vezes se perdia ao abrir e sobrava a de fábrica: "TRADEON/1.1.0 ... Electron/45". Vale também. */
const AGENT = /\b(?:TradeonPC|TRADEON(?=.*\bElectron\/))\/(\d+\.\d+\.\d+)/;
/** O site aberto dentro do app de PC. */
export const inPcApp = (ua: string) => AGENT.test(ua);
/** Versão do instalador que está no ar. Suba junto com desktop/package.json. */
export const PC_VERSION = "1.1.1";
export const pcVersion = (ua: string) => ua.match(AGENT)?.[1] ?? null;
/** `a` é mais antiga que `b`? */
export const olderPc = (a: string, b = PC_VERSION) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
/** Computador com Windows que ainda usa o navegador. */
export const canPcApp = (ua: string) => /Windows NT/.test(ua) && !/Mobile|Phone/i.test(ua) && !inPcApp(ua);
