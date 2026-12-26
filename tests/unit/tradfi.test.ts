import { expect, it } from "vitest";
import { isTradfi } from "@/lib/futures/market";
it("separa cripto de ações, índices, metais e energia", () => {
  for (const b of ["BTC", "ETH", "SOL", "ONDO", "HYPE", "1000PEPE", "TAO"]) expect(isTradfi({ baseCoin: b, symbolType: "innovation", marketRegion: "" })).toBe(false);
  for (const b of ["MSTR", "NVDA", "SKHYNIX", "XAU", "XAG", "CL", "QQQ"]) expect(isTradfi({ baseCoin: b })).toBe(true);
  expect(isTradfi({ baseCoin: "NOVA", marketRegion: "US" })).toBe(true); expect(isTradfi({ baseCoin: "NOVA", symbolType: "stock" })).toBe(true);
});
