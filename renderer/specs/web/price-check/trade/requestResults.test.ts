import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "fs";
import path from "path";
import { init } from "@/assets/data";
import { Host } from "@/web/background/IPC";
import { requestResults } from "@/web/price-check/trade/pathofexile-trade";
import { setupTests } from "@specs/vitest.setup";

const { cachedCurrencyByQuery } = vi.hoisted(() => ({
  cachedCurrencyByQuery: vi.fn(),
}));

vi.mock("@/web/background/Prices", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/web/background/Prices")>()),
  usePoeninja: () => ({
    cachedCurrencyByQuery,
    xchgRateCurrency: { value: { id: "exalted", abbrev: "ex" } },
  }),
}));

function fetchResultPricedIn(currency: string, amount: number) {
  const filePath = path.resolve(__dirname, "../../../docs/fetchResponses.json");
  const result = JSON.parse(fs.readFileSync(filePath, "utf8")).result[0];
  result.listing.price = { type: "~b/o", amount, currency };
  return result;
}

describe("requestResults", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
    cachedCurrencyByQuery.mockReturnValue({
      min: 120,
      max: 120,
      currency: "exalted",
    });
  });

  it("normalizes prices in Greater currency and keeps the trade id", async () => {
    const raw = fetchResultPricedIn("greater-chaos-orb", 3);
    vi.mocked(Host.proxy).mockResolvedValueOnce({
      headers: new Headers(),
      json: async () => ({ result: [raw] }),
    } as unknown as Response);

    const first = await requestResults("query", [raw.id], {
      accountName: "",
    });
    // second call is served from the cache
    const second = await requestResults("query", [raw.id], {
      accountName: "",
    });

    expect(cachedCurrencyByQuery).toHaveBeenCalledWith(
      { ns: "ITEM", name: "Greater Chaos Orb", variant: undefined },
      3,
    );
    expect(first[0].priceCurrency).toBe("greater-chaos-orb");
    expect(first[0].normalizedPrice).toBe("120");
    expect(second).toEqual(first);
    expect(raw.listing.price.currency).toBe("greater-chaos-orb");
  });
});
