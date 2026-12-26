export interface MenuOpt { value: string; label: string; disabled?: boolean }
/** Muitos valores curtos (alavancagem 1x…50x) ficam em grade; o resto, em lista. */
export function menuLayout(labels: string[]): { grid: boolean; cols: number } {
  const grid = labels.length > 9 && labels.every((l) => l.length <= 5); return { grid, cols: grid ? 5 : 1 };
}
/** Próxima opção para a tecla; pula as desativadas. null = a tecla não é do menu. Letra ou número procura pelo começo do texto. */
export function menuKey(key: string, at: number, opts: MenuOpt[], cols: number): number | null {
  const last = opts.length - 1, walk = (from: number, step: number) => { for (let i = from; i >= 0 && i <= last; i += step) if (!opts[i].disabled) return i; return at; };
  switch (key) {
    case "ArrowDown": return at + cols <= last ? walk(at + cols, cols) : at; case "ArrowUp": return at - cols >= 0 ? walk(at - cols, -cols) : at;
    case "ArrowRight": return cols > 1 ? walk(at + 1, 1) : null; case "ArrowLeft": return cols > 1 ? walk(at - 1, -1) : null;
    case "Home": return walk(0, 1); case "End": return walk(last, -1);
  }
  if (key.length !== 1 || key === " ") return null;
  const k = key.toLocaleLowerCase("pt-BR"), hit = (i: number) => !opts[i].disabled && opts[i].label.toLocaleLowerCase("pt-BR").startsWith(k);
  for (let n = 1; n <= opts.length; n++) { const i = (at + n) % opts.length; if (hit(i)) return i; } return at;
}
