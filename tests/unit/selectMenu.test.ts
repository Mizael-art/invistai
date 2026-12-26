import { describe, expect, it } from "vitest";
import { menuKey, menuLayout } from "@/lib/selectMenu";
const o = (...l: string[]) => l.map((label) => ({ value: label, label }));
describe("menu das caixas de seleção", () => {
  it("alavancagem vira grade; tipo de ordem e períodos ficam em lista", () => {
    expect(menuLayout(Array.from({ length: 18 }, (_, i) => `${i + 1}x`))).toEqual({ grid: true, cols: 5 });
    expect(menuLayout(["Mercado", "Condicional (gatilho)", "Limite"]).grid).toBe(false); expect(menuLayout(["1", "2", "3"]).grid).toBe(false);
  });
  it("setas, Home e End ficam dentro da lista", () => {
    const l = o("a", "b", "c"); expect(menuKey("ArrowDown", 0, l, 1)).toBe(1); expect(menuKey("ArrowDown", 2, l, 1)).toBe(2); expect(menuKey("ArrowUp", 0, l, 1)).toBe(0); expect(menuKey("End", 0, l, 1)).toBe(2); expect(menuKey("Home", 2, l, 1)).toBe(0); expect(menuKey("ArrowRight", 0, l, 1)).toBeNull();
  });
  it("na grade, para baixo pula uma linha", () => { const l = o(..."abcdefghijkl"); expect(menuKey("ArrowDown", 1, l, 5)).toBe(6); expect(menuKey("ArrowRight", 1, l, 5)).toBe(2); expect(menuKey("ArrowDown", 9, l, 5)).toBe(9); });
  it("pula opção desativada", () => { const l = o("a", "b", "c").map((x, i) => ({ ...x, disabled: i === 1 })); expect(menuKey("ArrowDown", 0, l, 1)).toBe(2); });
  it("digitar procura pelo começo e dá a volta", () => { const l = o("Mercado", "Condicional", "Limite", "Longo"); expect(menuKey("l", 0, l, 1)).toBe(2); expect(menuKey("L", 2, l, 1)).toBe(3); expect(menuKey("l", 3, l, 1)).toBe(2); expect(menuKey("z", 1, l, 1)).toBe(1); });
});
