import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coinKey, coinMultiplier, LOCAL_COINS, matchIcons } from "@/lib/coins";
const img = (n: string) => `https://coin-images.coingecko.com/coins/images/1/large/${n}.png`;
describe("logos das moedas", () => {
  it("normaliza o símbolo do contrato", () => { expect(["BTCUSDT", "1000PEPEUSDT", "SHIB1000", "BTC/USDT", "1INCH", "0G", "USDT", "PUMPFUNUSDT"].map(coinKey)).toEqual(["BTC", "PEPE", "SHIB", "BTC", "1INCH", "0G", "USDT", "PUMP"]); });
  it("multiplicador do contrato", () => { expect(["1000PEPE", "SHIB1000", "1000000MOG", "BTC", "1INCH"].map(coinMultiplier)).toEqual([1000, 1000, 1000000, 1, 1]); });
  it("todo logo da lista existe em public/coins", () => { expect([...LOCAL_COINS].filter((k) => !existsSync(`public/coins/${k}.svg`))).toEqual([]); });
  it("escolhe a moeda pelo preço e recusa ação com o mesmo código", () => {
    const rows = [{ symbol: "hype", image: img("fake"), price: 0.002 }, { symbol: "hype", image: img("hype"), price: 30 }, { symbol: "bonk", image: img("bonk"), price: 0.00002 }, { symbol: "tsm", image: img("x"), price: 0.1 }, { symbol: "ena", image: "https://evil.test/a.png", price: 0.5 }];
    expect(matchIcons([{ base: "HYPE", price: 31 }, { base: "1000BONK", price: 0.021 }, { base: "TSM", price: 300 }, { base: "ENA", price: 0.5 }], rows)).toEqual({ HYPE: img("hype"), BONK: img("bonk") });
  });
});
