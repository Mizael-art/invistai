/** Quem rola a página: no app instalado no celular é o miolo (.app-sc, ver globals.css); no navegador é o documento. */
export function pageScroller(): HTMLElement {
  const el = document.querySelector<HTMLElement>(".app-sc");
  return el && getComputedStyle(el).overflowY !== "visible" ? el : document.documentElement;
}
