import { ModifierType } from "@/parser/modifiers";
import { __testExports } from "@/parser/stat-translations";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as data from "@/assets/data";
import { ItemCategory } from "@/parser";

vi.mock("@/assets/data", async (importOriginal) => {
  const actual = (await importOriginal()) as object;
  return {
    ...actual,
    init: vi.fn(),
    CLIENT_STRINGS: {},
    STAT_BY_MATCH_STR_V2: vi.fn(),
    TRADE_STAT_BY_MATCH_STR: vi.fn(),
    StatBetter: { PositiveRoll: 1 },
  };
});

const PHYS_DAMAGE_STAT = {
  ref: "#% increased Physical Damage",
  better: 1,
  matchers: [
    { string: "#% increased Physical Damage" },
    { string: "#% reduced Physical Damage", negate: true },
    { string: "No Physical Damage", value: -100 },
  ],
  trade: {
    ids: {
      explicit: ["explicit.stat_1509134228"],
      fractured: ["fractured.stat_1509134228"],
      enchant: ["enchant.stat_1509134228"],
      rune: ["rune.stat_1509134228"],
      desecrated: ["desecrated.stat_1509134228"],
    },
  },
  id: "local_physical_damage_+%",
} as data.Stat;

const EXACT_MATCH_STAT = {
  ref: "Players are Cursed with Enfeeble",
  better: 1,
  matchers: [{ string: "Players are Cursed with Enfeeble" }],
  trade: { ids: { explicit: ["explicit.stat_4103440490"] } },
  id: "map_player_has_level_X_enfeeble",
} as data.Stat;
const OPTION_STAT = {
  ref: "Upgrades Radius to #",
  better: 1,
  matchers: [
    { string: "Upgrades Radius to Large", value: 2 },
    { string: "Upgrades Radius to Medium", value: 1 },
  ],
  trade: {
    ids: {
      explicit: ["explicit.stat_3891355829"],
      fractured: ["fractured.stat_3891355829"],
      desecrated: ["desecrated.stat_3891355829"],
    },
    option: true,
  },
  id: "local_jewel_display_radius_change",
} as data.Stat;
const CRIT_STAT = {
  ref: "#% to Critical Hit Chance",
  dp: true,
  better: 1,
  matchers: [{ string: "#% to Critical Hit Chance" }],
  trade: {
    ids: {
      explicit: ["explicit.stat_518292764"],
      fractured: ["fractured.stat_518292764"],
      rune: ["rune.stat_518292764"],
      desecrated: ["desecrated.stat_518292764"],
      crafted: ["crafted.stat_518292764"],
    },
  },
  id: "local_critical_strike_chance",
} as data.Stat;
const V2_FILTER_STAT = {
  resolve: {
    strat: "filter",
    test: ["Jewel", null, null],
  },
  stats: [
    {
      ref: "Jewel Stat #",
      better: 1,
      matchers: [
        {
          string: "Jewel Str #",
          advanced: "Jewel Str #(Ancestral Bond-Zealot's Oath)",
        },
        { string: "Sword Str #" },
        { string: "Divine Str #" },
      ],
      trade: { ids: { explicit: ["explicit.stat_111111"] } },
      id: "jewel",
    } as data.Stat,
    {
      ref: "Sword Stat #",
      better: 1,
      matchers: [{ string: "Sword Str #" }],
      trade: { ids: { explicit: ["explicit.stat_555555"] } },
      id: "sword",
    } as data.Stat,
    {
      ref: "Divine Stat #",
      better: 1,
      matchers: [{ string: "Divine Str #" }],
      trade: { ids: { explicit: ["explicit.stat_888888"] } },
      id: "divine",
    } as data.Stat,
  ],
} as data.StatOrGroup;

describe("tryParseTranslation", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    // prob don't need these?
    // setupTests();
    // await init("en");
  });

  it("should return undefined if no translation is found", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockReturnValue(undefined);
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue(undefined);

    const result = __testExports.tryParseTranslation(
      { string: "180% increased Physical Damage", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeUndefined();
    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
    expect(data.TRADE_STAT_BY_MATCH_STR).toHaveBeenCalled();
  });

  it("should not call trade stats if stat found in normal stats", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockReturnValue(PHYS_DAMAGE_STAT);
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue(undefined);

    const result = __testExports.tryParseTranslation(
      { string: "180(170-190)% increased Physical Damage", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeDefined();
    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
    expect(data.TRADE_STAT_BY_MATCH_STR).toHaveBeenCalled();
  });

  it("should give simple parsed stat if match string fails but trade stat works", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockReturnValue(undefined);
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue(
      PHYS_DAMAGE_STAT.trade.ids,
    );

    const result = __testExports.tryParseTranslation(
      { string: "180(170-190)% increased Physical Damage", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeDefined();
    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
    expect(data.TRADE_STAT_BY_MATCH_STR).toHaveBeenCalled();
  });

  it("should parse roll from stat, when by match str", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockImplementation((name) => {
      if (!name.startsWith("#")) return;
      return PHYS_DAMAGE_STAT;
    });
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue(undefined);

    const result = __testExports.tryParseTranslation(
      { string: "180(170-190)% increased Physical Damage", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeDefined();

    expect(result?.stat).toBe(PHYS_DAMAGE_STAT);
    expect(result?.translation).toBe(PHYS_DAMAGE_STAT.matchers[0]);
    expect(result?.roll?.value).toBe(180);

    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
  });

  it("should parse roll from stat, when by trade stat", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockReturnValue(undefined);
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockImplementation((name) => {
      if (!name.startsWith("#")) return;
      return PHYS_DAMAGE_STAT.trade.ids;
    });

    const result = __testExports.tryParseTranslation(
      { string: "180(170-190)% increased Physical Damage", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeDefined();

    expect(result?.stat).not.toBe(PHYS_DAMAGE_STAT);
    expect(result?.translation.string).toBe("#% increased Physical Damage");
    expect(result?.roll?.value).toBe(180);

    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
    expect(data.TRADE_STAT_BY_MATCH_STR).toHaveBeenCalledTimes(2);
  });

  it("should handle legacy rolls", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockImplementation((name) => {
      if (!name.startsWith("#")) return;
      return PHYS_DAMAGE_STAT;
    });
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue(undefined);

    const result = __testExports.tryParseTranslation(
      { string: "220(170-190)% increased Physical Damage", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeDefined();

    expect(result?.stat).toBe(PHYS_DAMAGE_STAT);
    expect(result?.translation).toBe(PHYS_DAMAGE_STAT.matchers[0]);
    expect(result?.roll?.value).toBe(220);
    expect(result?.roll?.legacy).toBeTruthy();

    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
  });

  it("should prefer match str on exact match", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockReturnValue(EXACT_MATCH_STAT);
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue(
      EXACT_MATCH_STAT.trade.ids,
    );

    const result = __testExports.tryParseTranslation(
      { string: "Players are Cursed with Enfeeble", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeDefined();
    expect(result?.stat).toBe(EXACT_MATCH_STAT);
    expect(result?.translation).toBe(EXACT_MATCH_STAT.matchers[0]);
    expect(result?.roll).toBeUndefined();

    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
    expect(data.TRADE_STAT_BY_MATCH_STR).not.toHaveBeenCalled();
  });

  it("should handle exact match with trade stat", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockReturnValue(undefined);
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue(
      EXACT_MATCH_STAT.trade.ids,
    );

    const result = __testExports.tryParseTranslation(
      { string: "Players are Cursed with Enfeeble", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeDefined();
    expect(result?.roll).toBeUndefined();

    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
    expect(data.TRADE_STAT_BY_MATCH_STR).toHaveBeenCalled();
  });

  it("should handle options in match str", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockReturnValue(OPTION_STAT);
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue(
      OPTION_STAT.trade.ids,
    );

    const result = __testExports.tryParseTranslation(
      { string: "Upgrades Radius to Large", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeDefined();
    expect(result?.stat).toBe(OPTION_STAT);
    expect(result?.translation).toBe(OPTION_STAT.matchers[0]);
    expect(result?.roll?.value).toBe(2);

    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
    expect(data.TRADE_STAT_BY_MATCH_STR).not.toHaveBeenCalled();
  });

  it("should handle options in trade stat", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockReturnValue(undefined);
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue({
      explicit: ["explicit.stat_3891355829|2"],
    });

    const result = __testExports.tryParseTranslation(
      { string: "Upgrades Radius to Large", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeDefined();
    expect(result?.stat).not.toBe(OPTION_STAT);
    expect(result?.stat.trade.ids).toHaveProperty("explicit");
    expect(result?.stat.trade.ids.explicit).toHaveLength(1);

    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
    expect(data.TRADE_STAT_BY_MATCH_STR).toHaveBeenCalledOnce();
  });

  it("should handle decimal values", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockImplementation((name) => {
      if (!name.startsWith("#")) return;
      return CRIT_STAT;
    });
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue(undefined);

    const result = __testExports.tryParseTranslation(
      { string: "+4.95(4.41-5)% to Critical Hit Chance", unscalable: false },
      ModifierType.Explicit,
      {},
    );

    expect(result).toBeDefined();

    expect(result?.stat).toBe(CRIT_STAT);
    expect(result?.translation).toBe(CRIT_STAT.matchers[0]);
    expect(result?.roll?.value).toBe(4.95);
    expect(result?.roll?.legacy).toBeFalsy();

    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
  });

  it("should handle v2 filter type", () => {
    vi.mocked(data.STAT_BY_MATCH_STR_V2).mockImplementation((name) => {
      if (!name.endsWith("#")) return;
      return V2_FILTER_STAT;
    });
    vi.mocked(data.TRADE_STAT_BY_MATCH_STR).mockReturnValue(undefined);

    const result = __testExports.tryParseTranslation(
      { string: "Divine Str 333", unscalable: false },
      ModifierType.Explicit,
      {
        itemCategory: ItemCategory.Amulet,
      },
    );

    expect(result).toBeDefined();
    expect(result?.stat.trade.ids).toHaveProperty("explicit");
    expect(result?.stat.trade.ids.explicit).toHaveLength(1);
    expect(result?.stat.trade.ids.explicit[0]).toContain("888888");

    expect(data.STAT_BY_MATCH_STR_V2).toHaveBeenCalled();
    expect(data.TRADE_STAT_BY_MATCH_STR).toHaveBeenCalledOnce();
  });
});
