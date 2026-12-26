/** TRADEON Academy — conteúdo, presets, desafios do Lab e calculadora. */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validate } from "@/lib/academy/parse";
import { PRESETS, presetCandles } from "@/lib/academy/charts";
import { CHALLENGES, buildChallenge } from "@/lib/academy/lab";
import { calcRisk, simulate } from "@/lib/academy/risk";
import { generate } from "@/lib/academy/gen";
import { loadCurriculum, buildSql } from "../../scripts/academy/build-seed";

const cur = loadCurriculum();
const FIGURE_NAMES = [...readFileSync(join("features", "academy", "Figures.tsx"), "utf8").matchAll(/^  "?([a-z0-9-]+)"?: \{ title:/gm)].map((m) => m[1]);

describe("conteúdo", () => {
  it("9 módulos, aulas desenvolvidas e sem erros de validação", () => {
    expect(validate(cur)).toEqual([]);
    expect(cur.modules.map((m) => m.slug)).toEqual(["m01-mercado", "m02-bybit", "m03-spot-futures", "m04-analise-tecnica", "m05-smc", "m06-estrategias", "m07-risco", "m08-ecossistema", "m09-mindset"]);
    for (const m of cur.modules) { expect(m.lessons.length).toBeGreaterThanOrEqual(15); expect(m.exam.length + m.lessons.reduce((a, l) => a + l.quiz.length, 0)).toBeGreaterThanOrEqual(m.exam_size); }
  });
  it("toda diretiva ::chart / ::fig e todo gráfico de questão existe", () => {
    const all = cur.modules.flatMap((m) => [...m.lessons.flatMap((l) => [l.body, ...l.quiz.map((q) => (q.chart ? `::chart ${q.chart}` : ""))]), ...m.exam.map((q) => (q.chart ? `::chart ${q.chart}` : ""))]).join("\n");
    for (const [, n] of all.matchAll(/::chart (\S+)/g)) expect(PRESETS[n], n).toBeDefined();
    for (const [, n] of all.matchAll(/::fig (\S+)/g)) expect(FIGURE_NAMES, n).toContain(n);
  });
  it("todos os links externos são https e vídeos do YouTube têm data de conferência", () => {
    for (const m of cur.modules) for (const v of [...m.videos, ...m.lessons.flatMap((l) => l.videos)]) {
      expect(v.url).toMatch(/^https:\/\//);
      if (v.kind === "video") expect(v.verified, v.url).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it("não ensina a contornar restrição regional da Bybit", () => {
    const m2 = cur.modules.find((m) => m.slug === "m02-bybit")!; const txt = m2.lessons.map((l) => l.body).join("\n").toLowerCase();
    expect(txt).toContain("não ensina"); expect(txt).not.toMatch(/use (uma )?vpn para/);
  });
  it("a migração de seed está em dia com o conteúdo", () => {
    expect(readFileSync(join("supabase", "migrations", "20260101000020_academy_seed.sql"), "utf8")).toBe(buildSql());
  });
});

describe("gráficos e Lab", () => {
  it("presets geram candles válidos e determinísticos", () => {
    for (const [k, p] of Object.entries(PRESETS)) {
      const c = presetCandles(p); expect(c.length, k).toBeGreaterThan(5);
      for (const x of c) { expect(x.h).toBeGreaterThanOrEqual(Math.max(x.o, x.c)); expect(x.l).toBeLessThanOrEqual(Math.min(x.o, x.c)); }
      expect(presetCandles(p)).toEqual(c);
    }
  });
  it("o FVG didático existe de fato nos candles", () => {
    const c = presetCandles(PRESETS.fvg); expect(c.slice(17, 24).some((_, i) => c[17 + i + 2] && c[17 + i + 2].l > c[17 + i].h)).toBe(true);
  });
  it("cada desafio separa a parte pública do gabarito", () => {
    for (const ch of CHALLENGES) {
      const b = buildChallenge(ch); const pub = JSON.stringify(b.data);
      expect(pub).not.toMatch(/"correct"|"explain"|"invalidation"/);
      expect(b.data.tasks.map((t) => t.id)).toEqual(b.key.tasks.map((t) => t.id));
      for (const t of b.key.tasks) { expect(t.points).toBeGreaterThan(0); if (t.type === "zone") expect(Number(t.hi)).toBeGreaterThan(Number(t.lo)); }
      if (ch.kind === "trade" || ch.kind === "prediction") expect(b.reveal.candles.length, ch.id).toBeGreaterThan(5);
    }
    expect(CHALLENGES.length).toBeGreaterThanOrEqual(8);
  });
});

describe("calculadora e simulação", () => {
  it("calcula posição pelo risco", () => {
    const r = calcRisk({ capital: 2000, riskPct: 1, entry: 50, stop: 48, target: 56, leverage: 5 })!;
    expect(r.side).toBe("long"); expect(r.riskMoney).toBe(20); expect(r.qty).toBeCloseTo(10); expect(r.margin).toBeCloseTo(100); expect(r.rr).toBeCloseTo(3);
    expect(calcRisk({ capital: 1000, riskPct: 1, entry: 100, stop: 98, leverage: 50 })!.liqBeforeStop).toBe(true);
    expect(calcRisk({ capital: 1000, riskPct: 1, entry: 100, stop: 100, leverage: 5 })).toBeNull();
  });
  it("taxas reduzem a quantidade", () => {
    const a = calcRisk({ capital: 1000, riskPct: 1, entry: 50000, stop: 49250, leverage: 5 })!, b = calcRisk({ capital: 1000, riskPct: 1, entry: 50000, stop: 49250, leverage: 5, feePct: 0.055 })!;
    expect(b.qty).toBeLessThan(a.qty); expect(b.qty).toBeCloseTo(0.01242, 4);
  });
  it("simulação usa stop primeiro quando ambos cabem no candle", () => {
    expect(simulate("long", 100, 98, 104, [{ h: 101, l: 99.5 }, { h: 105, l: 97 }]).result).toBe("stop");
    expect(simulate("short", 100, 102, 96, [{ h: 100.5, l: 99 }, { h: 101, l: 95 }])).toMatchObject({ result: "alvo", r: 2 });
    expect(simulate("long", 90, 85, 95, generate({ seed: 1, n: 20, start: 100, path: [{ i: 0, p: 0 }, { i: 19, p: 5 }] })).result).toBe("nao_executada");
  });
});
