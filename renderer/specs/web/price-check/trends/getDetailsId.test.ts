import { beforeEach, describe } from "vitest";
import { init, TRADE_TAG_TO_REF } from "@/assets/data";
import { __testExports } from "@/web/price-check/trade/common";
import { setupTests } from "@specs/vitest.setup";
import { getCurrencyDetailsId } from "@/web/price-check/trends/getDetailsId";

describe("pathofexile-trade tooltip parsing", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it.each(__testExports.CURRENCY_CONVERSION)(
    "%#, converts abbreviated currency tiers",
    (tradeId: string, abbreviated: string) => {
      const spy = vi.spyOn(TRADE_TAG_TO_REF, "get");

      const out = getCurrencyDetailsId(abbreviated);

      expect(spy).toHaveBeenCalledWith(tradeId);
      expect(out.ns).not.toBe("nan ns");
    },
  );
});
