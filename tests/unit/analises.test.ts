import { describe, expect, it } from "vitest";
import { julgamento, leitura, novidade, quadro } from "@/lib/analises";
const T = "O preço segue apertado entre duas linhas. ".repeat(9), bom = { nota: 8, titulo: "AVAX: triângulo perto do fim", texto: T, confirma: 22, desfaz: 18 }, j = (o: object, lado: "alta" | "baixa" | null = "alta", p = 20) => julgamento({ ...bom, ...o }, lado, p, "Grupo X");
describe("reanálise dos prints", () => {
  it("só lê gráfico de uma cripto", () => { expect(leitura({ analise: true, moeda: "avax/usdt", lado: "alta", desenho: "x" })).toEqual({ moeda: "AVAX", lado: "alta", desenho: "x" }); expect(leitura({ analise: false, moeda: "BTC" })).toBeNull(); expect(leitura({ analise: "true", moeda: "BTC" })).toBeNull(); expect(leitura({ analise: true, moeda: null })).toBeNull(); });
  it("publica nota 7 ou mais, com os níveis, a autoria da IA e o crédito do gráfico", () => {
    const r = j({}); expect(r.ok).toBe(true); if (r.ok) { expect(r.post).toContain("Confirma a ideia: acima de US$ 22"); expect(r.post).toContain("Desfaz a ideia: abaixo de US$ 18"); expect(r.post).toContain("Análise feita pela IA Gemini. Gráfico: Grupo X. Não é recomendação"); } expect(j({ confirma: 18, desfaz: 22 }, "baixa").ok).toBe(true);
  });
  it("recusa nota baixa, níveis inventados, lado errado, link, promessa e texto curto", () => {
    for (const o of [{ nota: 6.9, motivo: "fraca" }, { nota: "9" }, { nota: 11 }, { confirma: 40 }, { desfaz: 21 }, { confirma: null }, { texto: T + " https://golpe.com" }, { texto: T + " Lucro certo." }, { texto: "curto" }, { titulo: "" }, { texto: T + " Entre no Telegram." }]) expect(j(o).ok, JSON.stringify(o).slice(-60)).toBe(false); expect(j({}, null).ok).toBe(false);
  });
  it("atualização usa o preço real, não o que o grupo disse", () => { const r = novidade({ util: true, texto: "A moeda andou a favor da ideia e segue acima da linha de apoio do gráfico." }, "TRUTH", 0.0047, 0.0045, "Grupo X", true); expect(r.ok && r.post).toContain("+4,4% desde a análise"); expect(novidade({ util: false }, "A", 1, 1, "g", false).ok).toBe(false); });
  it("resumo das velas", () => { const c = Array.from({ length: 220 }, (_, i) => ({ t: i, o: 100 + i, h: 102 + i, l: 99 + i, c: 101 + i, v: 1 })), q = quadro(c); expect(q).toMatchObject({ preco: 320, maxima20: 321, minima20: 299, rsi14: 100 }); expect(q.media200).toBe(220.5); expect(q.velas).toHaveLength(12); });
});
