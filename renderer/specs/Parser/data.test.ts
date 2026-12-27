import { describe, expect, it, vi } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import {
  CATALYST_TYPES,
  GROUPED_AUGMENTS,
  ITEM_BY_REF,
  ITEM_BY_TRANSLATED,
  STAT_BY_MATCH_STR,
  STAT_BY_MATCH_STR_V2,
  STAT_BY_REF_V2,
  STATS_ITERATOR,
  init,
} from "@/assets/data";

describe("parsed item and stat databases", () => {
  it.each([
    "en",
    "ru",
    "cmn-Hant",
    "ko",
    "ja",
    "de",
    "es",
    "pt",
    "fr",
    "th",
  ] as const)(
    "loads %s without binary indexes and preserves grouped stats and augment tags",
    async (language) => {
      setupTests({ language });
      await init(language);
      const urls = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
      expect(urls.some((url) => url.endsWith(".index.bin"))).toBe(false);
      expect(CATALYST_TYPES.Normal.length).toBeGreaterThan(0);
      expect(CATALYST_TYPES.Refined.length).toBeGreaterThan(0);
      expect(GROUPED_AUGMENTS.Rune.Greater.length).toBeGreaterThan(0);
      const item = ITEM_BY_REF("ITEM", "Exalted Orb")![0];
      expect(ITEM_BY_TRANSLATED("ITEM", item.name)).toContain(item);
      const stats = [...STATS_ITERATOR("")];
      const grouped = stats.find((stat) => {
        const row = STAT_BY_REF_V2(stat.ref);
        return row && "stats" in row && stat.matchers.length;
      })!;
      expect(STAT_BY_REF_V2(grouped.ref)).toHaveProperty("stats");
      const matcher = grouped.matchers[0];
      expect(STAT_BY_MATCH_STR_V2(matcher.advanced ?? matcher.string)).toBe(
        STAT_BY_REF_V2(grouped.ref),
      );
    },
  );

  it("handles CRLF, blank lines, a missing final newline and noncontiguous duplicate names", async () => {
    setupTests();
    const read = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation(async (url) => {
      if (String(url).endsWith("items.ndjson")) {
        const item = {
          namespace: "ITEM",
          name: "One",
          refName: "First",
          tags: [],
        };
        return new Response(
          [
            JSON.stringify(item),
            "",
            JSON.stringify({ ...item, name: "Two" }),
            JSON.stringify({ ...item, refName: "Last" }),
          ].join("\r\n"),
        );
      }
      if (String(url).endsWith("stats.ndjson")) {
        return Response.json({
          stats: [
            {
              ref: "A",
              matchers: [{ string: "Shared", advanced: "Advanced A" }],
            },
            { ref: "B", matchers: [{ string: "Shared" }] },
          ],
          resolve: { strat: "select", test: [null, null] },
        });
      }
      return await read(url);
    });
    await init("en");
    expect(
      ITEM_BY_TRANSLATED("ITEM", "One")?.map((item) => item.refName),
    ).toEqual(["First", "Last"]);
    expect(ITEM_BY_REF("ITEM", "First")).toHaveLength(2);
    expect(STAT_BY_MATCH_STR("Shared")).toBeUndefined();
    expect(STAT_BY_MATCH_STR("Advanced A")?.stat.ref).toBe("A");
    expect(STAT_BY_MATCH_STR_V2("Shared")).toBe(STAT_BY_REF_V2("B"));
    expect([...STATS_ITERATOR("Shared")].map((stat) => stat.ref)).toEqual([
      "A",
      "B",
    ]);
  });
});
