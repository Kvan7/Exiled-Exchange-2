import { beforeEach, describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { init } from "@/assets/data";
import {
  __testExports,
  createTradeSearchUrl,
  DisplayItemLine,
} from "@/web/price-check/trade/pathofexile-trade";
import { setupTests } from "@specs/vitest.setup";

function getFetchResult(idPrefix: string) {
  const filePath = path.resolve(__dirname, "../../../docs/fetchResponses.json");
  const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return data.result.find((result: { id: string }) =>
    result.id.startsWith(idPrefix),
  );
}
function getTiers(lines: DisplayItemLine[] | undefined) {
  return lines?.map((line) => line.tier);
}

describe("createTradeSearchUrl", () => {
  it.each([
    ["www.pathofexile.com", "https://pathofexile2.com/trade"],
    ["de.pathofexile.com", "https://pathofexile2.com/de/trade"],
    ["jp.pathofexile.com", "https://pathofexile2.com/jp/trade"],
    ["br.pathofexile.com", "https://pathofexile2.com/br/trade"],
    ["poe.kakaogames.com", "https://poe2.kakaogames.com/trade"],
    ["pathofexile.tw", "https://pathofexile.tw/trade2"],
  ] as const)("opens a search ID for %s", (endpoint, base) => {
    expect(createTradeSearchUrl("A League", "abc123", endpoint)).toBe(
      `${base}/search/poe2/A%20League/abc123`,
    );
  });

  it("preserves the filters when opening a search before it has an ID", () => {
    const request = {
      query: {
        status: { option: "online" as const },
        name: "A & B + #1",
        stats: [],
        filters: {},
      },
      sort: { price: "asc" as const },
    };
    const url = new URL(
      createTradeSearchUrl("Standard", request, "www.pathofexile.com"),
    );
    expect(url.origin + url.pathname).toBe(
      "https://pathofexile2.com/trade/search/poe2/Standard",
    );
    expect(url.searchParams.get("q")).toBe(JSON.stringify(request));
  });
});

describe("pathofexile-trade tooltip parsing", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it("preserves affix tiers for listing tooltip modifiers", () => {
    const displayItem = __testExports.parseFetchResult(
      getFetchResult("65c7c4e8"),
    );
    const tiers = getTiers(displayItem!.explicitMods);

    expect(tiers).toEqual(["P2", "S3"]);
  });

  it("reuses the same affix tier for hybrid modifier lines", () => {
    const displayItem = __testExports.parseFetchResult(
      getFetchResult("ece06af2"),
    );
    const tiers = getTiers(displayItem!.explicitMods);

    expect(tiers).toEqual(["P7", "P7", "P5", "S5", "S6"]);
  });

  it("can do many tiers to one mod", () => {
    const displayItem = __testExports.parseFetchResult(
      getFetchResult("2fa2f1ee"),
    );
    const tiers = getTiers(displayItem!.explicitMods);

    expect(tiers).toEqual(["P2 + P5", "P6", "P5", "S4", "S4", "S4"]);
  });

  it("can do many mods from one tier", () => {
    const displayItem = __testExports.parseFetchResult(
      getFetchResult("91c9f13"),
    );
    const tiers = getTiers(displayItem!.explicitMods);

    expect(tiers).toEqual(["P19", "S1", "S1", "S1"]);
  });
});
