import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GROUPS, GUIDES } from "@/lib/guide/content";
import shots from "@/lib/guide/shots.json";
import { needsTour } from "@/lib/tour";
describe("boas-vindas e guias", () => {
  it("só conta nova que não respondeu vê a apresentação", () => { expect(needsTour("2026-12-28T00:00:00Z", {})).toBe(true); expect(needsTour("2026-12-28T00:00:00Z", null)).toBe(true); expect(needsTour("2026-12-28T00:00:00Z", { tour: "pulou" })).toBe(false); expect(needsTour("2026-12-20T00:00:00Z", {})).toBe(false); expect(needsTour(null, {})).toBe(false); });
  it("todo guia tem endereço único, grupo válido e print que existe", () => { expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(GUIDES.length); for (const g of GUIDES) { expect(GROUPS).toContain(g.group); for (const s of g.steps) if (s.shot) { expect(Object.keys(shots), `${g.slug}: ${s.shot}`).toContain(s.shot); expect(existsSync(`public/aprender/${s.shot}.webp`), s.shot).toBe(true); } } });
});
