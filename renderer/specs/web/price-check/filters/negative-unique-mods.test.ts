import { beforeEach, describe, expect, it } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";
import { parseClipboard } from "@/parser";
import { initUiModFilters } from "@/web/price-check/filters/create-stat-filters";
import { __testExports } from "@/web/price-check/trade/pathofexile-trade";

const BRONZEBEARD = `Item Class: Helmets
Rarity: Unique
Bronzebeard
Horned Crown
--------
Armour: 59 (augmented)
Energy Shield: 24 (augmented)
--------
Requires: Level 10, 10 Str, 10 Int
--------
Item Level: 81
--------
{ Unique Modifier — Armour, Energy Shield }
51(50-100)% increased Armour and Energy Shield
{ Unique Modifier — Life }
+100 to maximum Life
{ Unique Modifier — Elemental, Fire, Ailment }
44(50-35)% reduced Magnitude of Ignite on you
{ Unique Modifier — Elemental, Cold, Ailment }
47(50-35)% reduced Effect of Chill on you
{ Unique Modifier — Elemental, Lightning, Ailment }
40(50-35)% reduced effect of Shock on you
{ Unique Modifier — Speed }
10% reduced Movement Speed
--------
Heavy is the head.`;

const ATZIRIS_STEP = `Item Class: Boots
Rarity: Unique
Atziri's Step
Cinched Boots
--------
Evasion Rating: 488 (augmented)
--------
Requires: Level 65, 86 Dex
--------
Item Level: 77
--------
{ Unique Modifier — Speed }
30% increased Movement Speed
{ Unique Modifier — Evasion }
120(80-120)% increased Evasion Rating
{ Unique Modifier — Life }
+85(70-100) to maximum Life
{ Unique Modifier — Evasion }
Gain Deflection Rating equal to 48(40-60)% of Evasion Rating
{ Unique Modifier }
-7(-12--6)% to amount of Damage Prevented by Deflection
{ Unique Modifier }
Cannot be Light Stunned by Deflected Hits — Unscalable Value
--------
"Those who dance are considered insane
by those who cannot hear the music."
- Atziri, Queen of the Vaal`;

function tradeRange(itemText: string, statRef: string) {
  const item = parseClipboard(itemText)._unsafeUnwrap();
  const filters = initUiModFilters(item, {
    searchStatRange: 0,
    defaultAllSelected: true,
  });
  const filter = filters.find((f) => f.statRef === statRef);
  return __testExports.getMinMax(filter?.roll);
}

describe("trade values of unique mods with negative or reduced rolls", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it.each([
    ["#% reduced Magnitude of Ignite on you", 44],
    ["#% reduced Effect of Chill on you", 47],
    ["#% reduced effect of Shock on you", 40],
  ])("Bronzebeard: %s searches min %i", (ref, value) => {
    expect(tradeRange(BRONZEBEARD, ref)).toEqual({ min: value });
  });

  it("Atziri's Step: searches the negative Deflection roll as negative", () => {
    expect(
      tradeRange(ATZIRIS_STEP, "Prevent #% of Damage from Deflected Hits"),
    ).toEqual({ min: -7 });
  });
});
