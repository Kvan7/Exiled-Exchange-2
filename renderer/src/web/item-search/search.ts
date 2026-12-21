import { BaseType, ITEM_BY_TRANSLATED } from "@/assets/data";
import { CurrencyValue } from "@/web/background/Prices";
import { AppConfig } from "../Config";

export interface SelectedItem {
  info: BaseType;
  discr?: string;
  chaos?: number;
  price?: CurrencyValue;
}

export function findItems(opts: {
  search: string;
  namespace: "GEM" | "UNIQUE" | "ITEM";
  itemNames: () => Generator<string>;
}): BaseType[] | false {
  const search = opts.search.trim();
  const lcSearch = search
    .toLowerCase()
    .split(/\s+/)
    .sort((a, b) => b.length - a.length);
  const lcLongestWord = lcSearch[0];
  if (search.length < 3) return false;

  const MAX_RESULTS = 5; // NOTE: don't want to pick from too many results
  // const lcFull = search.toLowerCase();
  // const fuzzy: { name: string; dist: number }[] = [];
  const out = [];
  for (const itemName of opts.itemNames()) {
    const lcName = itemName.toLowerCase();
    if (
      lcSearch.every((part) => lcName.includes(part)) &&
      (AppConfig().language === "cmn-Hant" ||
        lcName.split(/\s+/).some((part) => part.startsWith(lcLongestWord)))
    ) {
      const match = ITEM_BY_TRANSLATED(opts.namespace, itemName);
      // facebreakers duplicated here cause we get 2 from by translated, then find another from generator
      out.push(...(match ?? []));
      if (out.length > MAX_RESULTS) return false;
    }

    // if (!out.length) {
    //   const dist = distance(lcFull, lcName);
    //   if (fuzzy.length < MAX_RESULTS || dist < fuzzy[fuzzy.length - 1].dist) {
    //     fuzzy.push({ name: itemName, dist });
    //     fuzzy.sort((a, b) => a.dist - b.dist);
    //     if (fuzzy.length > MAX_RESULTS) fuzzy.pop();
    //   }
    // }
  }

  // if (out.length === 0) {
  //   return fuzzy.flatMap(
  //     (f) => ITEM_BY_TRANSLATED(opts.namespace, f.name) ?? [],
  //   );
  // }

  return out;
}
