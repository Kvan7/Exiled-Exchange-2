import { usePoeninja, type NinjaSchema } from "@/web/background/Prices";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";
import { Host } from "@/web/background/IPC";
import { AppConfig } from "@/web/Config";
import type { PriceCheckWidget } from "@/web/overlay/widgets";
import { useLeagues } from "@/web/background/Leagues";
import { nextTick } from "vue";

vi.mock("@/web/background/Leagues", async () => {
  const { ref, computed } = await import("vue");
  const selectedId = ref("HC Test League");
  const selected = computed(() => ({
    isPopular: selectedId.value !== "Private League",
    realm: "pc-ggg",
  }));
  return { useLeagues: () => ({ selected, selectedId }) };
});

const SAMPLE_BLOB = JSON.stringify({
  core: {
    rates: { exalted: 2312, chaos: 76.2 },
    primary: "divine",
    secondary: "chaos",
  },
  itemOverviews: [
    {
      type: "Currency",
      lines: [
        {
          name: "Orb of Alchemy",
          detailsId: "orb-of-alchemy",
          id: "alch",
          primaryValue: 0.00003575,
          volumePrimaryValue: 0.4008,
          maxVolumeCurrency: "exalted",
          maxVolumeRate: 12.05,
          sparkline: { totalChange: -40.89, data: [-9.56, -40.89] },
        },
        {
          name: "Vaal Orb",
          variant: "Corrupted",
          detailsId: "vaal-orb-corrupted",
          id: "vaal",
          primaryValue: 1.5,
          volumePrimaryValue: 100,
          maxVolumeCurrency: "chaos",
          maxVolumeRate: 5,
          sparkline: { totalChange: 2.1, data: [1.0, 2.1] },
        },
      ],
    },
  ],
});

const SAMPLE_SCHEMA: NinjaSchema = {
  schemaVersion: 1,
  map: [{ ns: "ITEM", cx: true, url: "currency", type: "Currency" }],
};

describe("price data parsing", () => {
  beforeAll(async () => {
    setupTests();
    await init("en");
    AppConfig<PriceCheckWidget>("price-check")!.coreCurrency = "exalted";
    vi.mocked(Host.proxy)
      .mockResolvedValueOnce(new Response("[]"))
      .mockResolvedValueOnce(Response.json(SAMPLE_SCHEMA))
      .mockResolvedValueOnce(new Response(SAMPLE_BLOB));
    const prices = usePoeninja();
    prices.queuePricesFetch();
    await vi.waitFor(() => expect(prices.xchgRate.value).toBe(2312));
  });

  it("looks up reordered fields, namespaces and variants in the loaded overview", () => {
    const { findPriceByQuery } = usePoeninja();
    const query = { ns: "ITEM", name: "Vaal Orb" };
    expect(findPriceByQuery(query)).toBeNull();
    expect(findPriceByQuery({ ...query, variant: "Corrupted" })).toMatchObject({
      primaryValue: 1.5,
      cx: true,
      url: "https://poe.ninja/poe2/economy/testleaguehc/currency/vaal-orb-corrupted",
    });
    expect(findPriceByQuery({ ns: "GEM", name: "Orb of Alchemy" })).toBeNull();
    expect(
      findPriceByQuery({ ns: "ITEM", name: "Orb of Alchemy" })?.primaryValue,
    ).toBe(0.00003575);
  });

  it("caches each stack size separately and drops old league prices", async () => {
    const prices = usePoeninja();
    const query = { ns: "ITEM", name: "Orb of Alchemy" };
    const one = prices.cachedCurrencyByQuery(query, 1)!;
    expect(one.currency).toBe("exalted");
    expect(prices.cachedCurrencyByQuery(query, 1)).toBe(one);
    expect(prices.cachedCurrencyByQuery(query, 2)?.min).toBeCloseTo(
      2 * one.min,
    );
    useLeagues().selectedId.value = "Private League";
    await nextTick();
    expect(prices.cachedCurrencyByQuery(query, 1)).toBeUndefined();
    expect(prices.findPriceByQuery(query)).toBeNull();
  });
});
