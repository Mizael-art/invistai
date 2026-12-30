/** Instalador mais novo do app de PC (gerado pelo GitHub Actions em .github/workflows/desktop.yml). */
export const PC_SETUP = "https://github.com/Mizael-art/invistai/releases/latest/download/TRADEON-Setup.exe";
/** O site aberto dentro do app de PC. */
export const inPcApp = (ua: string) => /\bTradeonPC\//.test(ua);
/** Versão do instalador que está no ar. Suba junto com desktop/package.json. */
export const PC_VERSION = "1.1.0";
export const pcVersion = (ua: string) => ua.match(/\bTradeonPC\/(\d+\.\d+\.\d+)/)?.[1] ?? null;
/** `a` é mais antiga que `b`? */
export const olderPc = (a: string, b = PC_VERSION) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
/** Computador com Windows que ainda usa o navegador. */
export const canPcApp = (ua: string) => /Windows NT/.test(ua) && !/Mobile|Phone/i.test(ua) && !inPcApp(ua);
