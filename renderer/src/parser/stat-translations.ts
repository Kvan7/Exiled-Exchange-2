import {
  CLIENT_STRINGS as _$,
  CLIENT_STRINGS_REF as _$REF,
  STAT_BY_MATCH_STR_V2,
  StatBetter,
  TRADE_STAT_BY_MATCH_STR,
} from "@/assets/data";
import type { StatMatcher, Stat, BaseType, StatGroup } from "@/assets/data";
import { ModifierType } from "./modifiers";
import { ARMOUR, ItemCategory, WEAPON } from "./meta";
import { ItemRarity } from "./ParsedItem";

// This file is a little messy and scary,
// but that's how stats translations are parsed :-D

const LOCALIZED_PAREN_LEFT = /^\s*(?:\(|（)/;
const LOCALIZED_PAREN_RIGHT = /(?:\)|）)\s*$/;

export interface ParsedStat {
  readonly stat: Stat;
  readonly translation: StatMatcher;
  roll?: {
    unscalable: boolean;
    legacy?: true;
    dp: boolean;
    value: number;
    min: number;
    max: number;
    option?: number;
  };
  fromAddedAugment?: BaseType;
}

interface StatString {
  string: string;
  unscalable: boolean;
}

export function* linesToStatStrings(
  lines: string[],
): Generator<StatString, string[], boolean> {
  const notParsedLines: string[] = [];

  let reminderString = false;

  outer: for (let start = 0; start < lines.length; start += 1) {
    if (lines[start].match(LOCALIZED_PAREN_LEFT)) {
      reminderString = true;
    }
    if (reminderString && lines[start].match(LOCALIZED_PAREN_RIGHT)) {
      reminderString = false;
      continue;
    }
    if (reminderString) {
      continue;
    }

    for (let end = start; end < lines.length; end += 1) {
      let str = lines.slice(start, end + 1).join("\n");

      const unscalable = str.endsWith(_$.UNSCALABLE_VALUE);
      if (unscalable) {
        str = str.slice(0, -_$.UNSCALABLE_VALUE.length);
      }

      const isParsed: boolean = yield { string: str, unscalable };
      if (isParsed) {
        start += end - start;
        continue outer;
      }
    }
    notParsedLines.push(lines[start]);
  }
  return notParsedLines.filter((line) => line.length);
}

const PLACEHOLDER_MAP = [
  // 0 # -> max 0 #
  [[]],
  // 1 # -> max 1 #
  [[0], []],
  // 2 # -> max 2 #
  [[0, 1], [0], [1], []],
  // 3 # -> max 2 #
  [[0, 1, 2], [1, 2], [0, 2], [0, 1], [2], [1], [0], []],
  // 4 # -> max 2 #
  [
    [0, 1, 2, 3],
    [1, 2, 3],
    [0, 2, 3],
    [0, 1, 3],
    [0, 1, 2],
    [2, 3],
    [1, 3],
    [1, 2],
    [0, 3],
    [0, 2],
    [0, 1],
    [3],
    [2],
    [1],
    [0],
    [],
  ],
];

function* _statPlaceholderGenerator(stat: string) {
  const matches: Array<{
    roll: number;
    rollStr: string;
    decimal: boolean;
    bounds?: { min: number; max: number };
  }> = [];
  const withPlaceholders = stat
    .replaceAll("()", "") // when GGG didn't provide advanced desc, like in "Passives in Radius of Wicked Ward() can be Allocated"
    .replaceAll("(...)", "") // remove stat value ranges which are described textually
    .replaceAll(
      /(?<value>(?<!\d|\))[+-]?\d+(?:\.\d+)?)(?:\((?<min>.[^)-]*)(?:-(?<max>[^)]+))?\))?/gm,
      (_, roll: string, min?: string, max?: string) => {
        if (min != null && max == null) {
          // example: Sextant "# uses remaining", legacy rolls
          max = min;
        }

        const captured: (typeof matches)[number] = {
          roll: Number(roll),
          rollStr: roll,
          decimal:
            roll.includes(".") ||
            min?.includes(".") ||
            max?.includes(".") ||
            false,
          bounds: { min: Number(min), max: Number(max) },
        };
        matches.push(captured);

        if (
          Number.isNaN(captured.bounds!.min) ||
          Number.isNaN(captured.bounds!.max)
        ) {
          captured.bounds = undefined;
          return min != null ? `#(${min}-${max})` : "#";
        } else {
          return "#";
        }
      },
    );

  if (matches.length < PLACEHOLDER_MAP.length) {
    for (const replacements of PLACEHOLDER_MAP[matches.length]) {
      let idx = -1;
      const replaced = withPlaceholders.replace(/#/gm, () => {
        idx += 1;
        return replacements.includes(idx) ? matches[idx].rollStr : "#";
      });

      yield {
        stat: replaced,
        values: matches.filter(
          (_, idx) => !replacements.includes(idx),
        ) as Array<
          Pick<(typeof matches)[number], "roll" | "bounds" | "decimal">
        >,
      };
    }
  }

  // fallback to exact stat text, without any placeholders
  // N # -> max 0 #
  yield { stat, values: [] };
}

export function tryParseTranslation(
  stat: StatString,
  modType: ModifierType,
  resolveHelpers: {
    itemCategory?: ItemCategory;
    itemRarity?: ItemRarity;
    refName?: string;
  } = {},
): ParsedStat | undefined {
  let backupParsedStat: ParsedStat | undefined;
  let backupParsedCombination;

  for (const combination of _statPlaceholderGenerator(stat.string)) {
    const found = findAndResolveTranslation({
      matchStr: combination.stat,
      modType: modType,
      ...resolveHelpers,
      roll:
        combination.values.length === 1
          ? combination.values[0].roll
          : undefined,
    });
    const realType =
      modType === ModifierType.AddedAugment ? ModifierType.Augment : modType;
    if (
      !found ||
      ((!found.stat.trade.ids || !(realType in found.stat.trade.ids)) &&
        !found.stat.ref.startsWith(_$REF.GRANTS_SKILL))
    ) {
      if (backupParsedStat) {
        continue;
      }

      backupParsedStat = trySecondaryParseTranslation(combination.stat);
      if (backupParsedStat) {
        backupParsedCombination = combination;
      }
      continue;
    }

    // Modifiers must be upgraded to the new values with a Divine Orb
    const roll = parseRoll(found, combination, stat);

    return {
      stat: found.stat,
      translation: found.matcher,
      roll,
    };
  }
  if (backupParsedStat) {
    backupParsedStat.roll = parseRoll(
      { stat: backupParsedStat.stat, matcher: backupParsedStat.translation },
      backupParsedCombination!,
      stat,
    );
    return backupParsedStat;
  }
}

function parseRoll(
  found: { matcher: StatMatcher; stat: Stat },
  combination: {
    stat: string;
    values: Array<
      Pick<
        {
          roll: number;
          rollStr: string;
          decimal: boolean;
          bounds?: { min: number; max: number };
        },
        "roll" | "bounds" | "decimal"
      >
    >;
  },
  stat: StatString,
): ParsedStat["roll"] {
  let legacyStatRolls = false;

  if (found.matcher.negate) {
    for (const stat of combination.values) {
      stat.roll *= -1;
      if (stat.bounds) {
        stat.bounds.min *= -1;
        stat.bounds.max *= -1;
      }
    }
  }

  if (found.stat.ref === "# uses remaining") {
    const uses = combination.values[0];
    uses.bounds = {
      min: 1,
      max: uses.bounds?.max ?? uses.roll,
    };
  }

  for (const stat of combination.values) {
    if (!stat.bounds) continue;

    if (stat.bounds.min > stat.bounds.max) {
      // some stats granted by legacy Modifiers (not legacy rolls)
      // can have same stat translations as granted by new Modifiers
      // but swapped translation strings for positive and negative rolls
      stat.bounds = {
        max: stat.bounds.min,
        min: stat.bounds.max,
      };
      // don't consider them as a legacy rolls
    }

    if (stat.roll > stat.bounds.max) {
      stat.bounds.max = stat.roll;
      legacyStatRolls = true;
    }
    if (stat.roll < stat.bounds.min) {
      stat.bounds.min = stat.roll;
      legacyStatRolls = true;
    }
  }

  if (!combination.values.length && found.matcher.value) {
    combination.values = [
      {
        roll: found.matcher.value,
        decimal: false,
        bounds: {
          min: found.matcher.value,
          max: found.matcher.value,
        },
      },
    ];
  }

  if (!combination.values.length) {
    return undefined;
  }

  const roll: {
    unscalable: boolean;
    legacy: true | undefined;
    dp: boolean;
    value: number;
    min: number;
    max: number;
    option?: number;
  } = {
    unscalable: stat.unscalable,
    legacy: legacyStatRolls || undefined,
    dp: found.stat.dp || combination.values.some((stat) => stat.decimal),
    value: getRollOrMinmaxAvg(combination.values.map((stat) => stat.roll)),
    min: getRollOrMinmaxAvg(
      combination.values.map((stat) => stat.bounds?.min ?? stat.roll),
    ),
    max: getRollOrMinmaxAvg(
      combination.values.map((stat) => stat.bounds?.max ?? stat.roll),
    ),
    option: found.matcher.value,
  };
  return roll;
}

export function getRollOrMinmaxAvg(values: number[]): number {
  if (values.length === 4) {
    return (values[0] + values[1] + values[2] + values[3]) / 4;
  }
  if (values.length === 2) {
    return (values[0] + values[1]) / 2;
  } else {
    return values[0];
  }
}

function trySecondaryParseTranslation(stat: string): ParsedStat | undefined {
  const tradeStat = TRADE_STAT_BY_MATCH_STR(stat);
  if (!tradeStat) return;

  // use naive stat
  const statLine: Stat = {
    ref: stat,
    better: StatBetter.PositiveRoll,
    matchers: [
      {
        string: stat,
      },
    ],
    trade: {
      ids: tradeStat,
    },
  };

  return { stat: statLine, translation: statLine.matchers[0] };
}

interface FindResolveParams {
  matchStr: string;
  modType: ModifierType;
  itemCategory?: ItemCategory;
  itemRarity?: ItemRarity;
  refName?: string;
  roll: number | undefined;
}

function findAndResolveTranslation(
  params: FindResolveParams,
): { matcher: StatMatcher; stat: Stat } | undefined {
  const { matchStr } = params;
  const statOrGroup = STAT_BY_MATCH_STR_V2(matchStr);
  if (!statOrGroup) return undefined;

  let stat: Stat | undefined;
  if (!("stats" in statOrGroup)) {
    stat = statOrGroup;
  } else {
    stat = _resolveTranslation(statOrGroup, params);
  }

  if (stat) {
    const matcher = stat.matchers.find(
      (m) => m.string === matchStr || m.advanced === matchStr,
    );
    if (!matcher) return undefined;
    return { stat, matcher };
  }
  return undefined;
}

export function _resolveTranslation(
  statGroup: StatGroup,
  params: FindResolveParams,
): Stat | undefined {
  const { resolve, stats } = statGroup;
  const { matchStr, modType, itemCategory, itemRarity, refName } = params;

  // see if some exist
  const mapping = stats.map((stat) => modType in stat.trade.ids);
  const onTradeStats = stats.filter((_, index) => mapping[index]);
  if (onTradeStats.length === 1) {
    return onTradeStats[0];
  }

  if (resolve.strat === "select") {
    const test = resolve.test.filter((_, index) => mapping[index]);
    // give priority to exact match
    let idx = test.findIndex(
      (expected) =>
        expected !== null && testItemCategory(itemCategory ?? null, expected),
    );
    // fallback to rarity
    if (idx === -1) {
      idx = test.findIndex(
        (expected) => expected !== null && itemRarity === expected,
      );
    }
    // fallback to any match (if it exists at all)
    if (idx === -1) {
      idx = test.indexOf(null);
    }
    return idx !== -1 ? onTradeStats[idx] : undefined;
  }

  if (resolve.strat === "filter") {
    const test = resolve.test.filter((_, index) => mapping[index]);
    // give priority to exact match
    let list = test.map(
      (expected) =>
        expected !== null && testItemCategory(itemCategory ?? null, expected),
    );
    // fallback to any match (if it exists at all)
    if (!list.some(Boolean)) {
      list = test.map((expected) => expected === null);
    }

    // for each index where true, test matchStr, return if found
    for (let i = 0; i < list.length; i++) {
      if (list[i]) {
        const stat = onTradeStats[i];
        if (
          stat.matchers.some(
            (m) => m.string === matchStr || m.advanced === matchStr,
          )
        ) {
          return stat;
        }
      }
    }
  }

  if (resolve.strat === "only-type") {
    const test = resolve.test.filter((_, index) => mapping[index]);
    // give priority to exact match
    let idx = test.findIndex(
      (expected) =>
        expected !== null &&
        modType in expected &&
        testItemCategory(itemCategory ?? null, expected[modType]),
    );
    // fallback to any match (if it exists at all)
    if (idx === -1) {
      idx = test.indexOf(null);
    }
    return idx !== -1 ? onTradeStats[idx] : undefined;
  }

  if (resolve.strat === "with-ref") {
    const test = resolve.test.filter((_, index) => mapping[index]);
    // give priority to exact match
    let idx = test.findIndex(
      (expected) => expected !== null && refName === expected,
    );
    // fallback to any match (if it exists at all)
    if (idx === -1) {
      idx = test.indexOf(null);
    }
    return idx !== -1 ? onTradeStats[idx] : undefined;
  }

  if (resolve.strat === "trivial-merge") {
    const withMatchStr = matchStr.length
      ? onTradeStats.filter((stat) =>
          stat.matchers.some(
            (m) => m.string === matchStr || m.advanced === matchStr,
          ),
        )
      : onTradeStats;
    if (!withMatchStr.length) return undefined;
    const merged = withMatchStr[0];
    for (const stat of withMatchStr) {
      if (merged === stat) continue;
      _mergeTradeIdsInto(merged, stat);
    }
    return merged;
  }
}

function _mergeTradeIdsInto(dest: Stat, source: Stat, prefix?: string) {
  for (const modType in source.trade.ids) {
    let tradeId = source.trade.ids[modType][0];
    if (prefix) tradeId = prefix + tradeId;
    if (modType in dest.trade.ids) {
      if (!dest.trade.ids[modType].includes(tradeId)) {
        dest.trade.ids[modType].push(tradeId);
      }
    } else {
      dest.trade.ids[modType] = [tradeId];
    }
  }
}

function testItemCategory(
  actual: ItemCategory | null,
  expected: string,
): boolean {
  if (actual === null) return false;

  switch (expected) {
    case "WEAPON":
      return WEAPON.has(actual);
    case "ARMOUR":
      return ARMOUR.has(actual);
    default:
      return expected === actual;
  }
}

// eslint-disable-next-line @typescript-eslint/naming-convention
export const __testExports = {
  tryParseTranslation,
};
