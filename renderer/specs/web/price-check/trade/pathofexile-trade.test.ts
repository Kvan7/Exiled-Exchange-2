import { beforeEach, describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { init } from "@/assets/data";
import { parseClipboard } from "@/parser";
import { createFilters } from "@/web/price-check/filters/create-item-filters";
import {
  __testExports,
  createTradeRequest,
  DisplayItemLine,
} from "@/web/price-check/trade/pathofexile-trade";
import { createTestCreateOptions } from "@specs/helper";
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

describe("unrevealed mods count", () => {
  const HEART_OF_THE_WELL = `Item Class: Jewels
Rarity: Unique
Heart of the Well
Diamond
--------
Limited to: 1
--------
Item Level: 73
--------
{ Prefix Modifier "Veiled" }
Desecrated Prefix
{ Prefix Modifier "Veiled" }
Desecrated Prefix
{ Suffix Modifier "Veiled" }
Desecrated Suffix
{ Suffix Modifier "Veiled" }
Desecrated Suffix
--------
Countless souls scream in agonising harmony,
forever sinking under the weight of the newly dead.
--------
Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.`;

  function unrevealedFilter(body: ReturnType<typeof createTradeRequest>) {
    return body.query.stats[0].filters.find(
      (f) => f.id === "pseudo.pseudo_number_of_unrevealed_mods",
    );
  }

  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it("uses the count shown in the filter", () => {
    const item = parseClipboard(HEART_OF_THE_WELL)._unsafeUnwrap();
    const filters = createFilters(item, createTestCreateOptions());
    expect(filters.veiled?.value).toBe(4);
    expect(filters.veiled?.disabled).toBe(false);

    filters.veiled!.value = 2;
    const body = createTradeRequest(filters, [], item);
    expect(unrevealedFilter(body)?.value).toEqual({ min: 2 });
    expect(body.query.filters.misc_filters?.filters.veiled?.option).toBe(
      "true",
    );
  });

  it("drops the count when it is 0", () => {
    const item = parseClipboard(HEART_OF_THE_WELL)._unsafeUnwrap();
    const filters = createFilters(item, createTestCreateOptions());

    filters.veiled!.value = 0;
    const body = createTradeRequest(filters, [], item);
    expect(unrevealedFilter(body)).toBeUndefined();
    expect(body.query.filters.misc_filters?.filters.veiled?.option).toBe(
      "true",
    );
  });
});
