/** Instalador mais novo do app de PC (gerado pelo GitHub Actions em .github/workflows/desktop.yml). */
export const PC_SETUP = "https://github.com/Mizael-art/invistai/releases/latest/download/TRADEON-Setup.exe";
/** O site aberto dentro do app de PC. */
export const inPcApp = (ua: string) => /\bTradeonPC\//.test(ua);
/** Computador com Windows que ainda usa o navegador. */
export const canPcApp = (ua: string) => /Windows NT/.test(ua) && !/Mobile|Phone/i.test(ua) && !inPcApp(ua);
