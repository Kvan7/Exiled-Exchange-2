import {
  ParsedItem,
  ItemRarity,
  ItemCategory,
  itemIsModifiable,
} from "@/parser";
import {
  ModifierType,
  StatCalculated,
  StatRoll,
  statSourcesTotal,
  translateStatWithRoll,
} from "@/parser/modifiers";
import { percentRoll, percentRollDelta, roundRoll } from "./util";
import {
  FilterTag,
  ItemHasEmptyModifier,
  StatFilter,
  StatFilterRoll,
} from "./interfaces";
import { filterPseudo } from "./pseudo";
import { applyRules as applyAtzoatlRules } from "./pseudo/atzoatl-rules";
import { applyRules as applyMirroredTabletRules } from "./pseudo/reflection-rules";
import { applyRules as applyMissingFracturedRules } from "./pseudo/missing-fractured-rules";
import { filterItemProp, filterBasePercentile } from "./pseudo/item-property";
import { decodeOils, applyAnointmentRules } from "./pseudo/anointments";
import { StatBetter, CLIENT_STRINGS, CATALYST_TYPES } from "@/assets/data";
import { explicitModifierCount, maxUsefulItemLevel } from "./common";
import { getMaxSockets } from "@/parser/Parser";
import { findAndResolveByRef, statToNotFilter } from "./pseudo/utils";
import { mapProps } from "./pseudo/maps";

export interface FiltersCreationContext {
  readonly item: ParsedItem;
  readonly searchInRange: number;
  filters: StatFilter[];
  statsByType: StatCalculated[];
}

export function createExactStatFilters(
  item: ParsedItem,
  statsByType: StatCalculated[],
  opts: { searchStatRange: number; defaultAllSelected: boolean },
): StatFilter[] {
  performance.mark("create-exact-filters-start");
  let searchInRange =
    item.category !== ItemCategory.Map
      ? Math.min(2, opts.searchStatRange)
      : opts.searchStatRange;
  if (
    item.category === ItemCategory.Tablet ||
    item.category === ItemCategory.Relic
  ) {
    searchInRange = 0;
  }

  if (item.mapBlighted || item.category === ItemCategory.Invitation) return [];
  if (
    item.isUnidentified &&
    item.rarity === ItemRarity.Unique &&
    !item.isSynthesised
  ) {
    // want implicit here

    return statsByType
      .filter((mod) => mod.type === ModifierType.Implicit)
      .map((mod) => calculatedStatToFilter(mod, searchInRange, item))
      .map((filter) => ({
        ...filter,
        disabled: false,
      }));
  }

  const keepByType = [
    ModifierType.Pseudo,
    ModifierType.Fractured,
    ModifierType.Desecrated,
    ModifierType.Crafted,
    ModifierType.Enchant,
    ModifierType.Necropolis,
    ModifierType.Sanctum,
    ModifierType.Skill,
  ];

  if (
    !item.influences.length &&
    !item.isFractured &&
    item.category !== ItemCategory.Tincture
  ) {
    keepByType.push(ModifierType.Implicit);
  }

  if (
    (item.rarity === ItemRarity.Magic || item.rarity === ItemRarity.Rare) &&
    item.category !== ItemCategory.ClusterJewel &&
    item.category !== ItemCategory.HeistContract &&
    item.category !== ItemCategory.HeistBlueprint &&
    item.category !== ItemCategory.Sentinel
  ) {
    keepByType.push(ModifierType.Explicit);
  }

  if (item.category === ItemCategory.Flask) {
    keepByType.push(ModifierType.Crafted);
  }

  const ctx: FiltersCreationContext = {
    item,
    searchInRange,
    filters: [],
    statsByType: statsByType.filter((calc) => keepByType.includes(calc.type)),
  };

  mapProps(ctx);

  // want to get "uses remaining" pseudo for tablets
  if (item.category === ItemCategory.Tablet) {
    filterPseudo(ctx);
  }
  // filterBasePercentile(ctx);

  ctx.filters.push(
    ...ctx.statsByType.map((mod) =>
      calculatedStatToFilter(mod, ctx.searchInRange, item),
    ),
  );

  if (item.category === ItemCategory.Map) {
    for (const filter of ctx.filters) {
      if (
        filter.tag !== FilterTag.Property &&
        filter.tag !== FilterTag.Pseudo &&
        filter.tag !== FilterTag.Desecrated
      ) {
        filter.disabled = true;
        filter.hidden = "filters.hide_for_map";
      }
    }
    return ctx.filters;
  }

  if (item.info.refName === "Chronicle of Atzoatl") {
    applyAtzoatlRules(ctx.filters);
    return ctx.filters;
  }
  if (item.info.refName === "Mirrored Tablet") {
    applyMirroredTabletRules(ctx.filters);
    return ctx.filters;
  }

  for (const filter of ctx.filters) {
    // show all mods for exact
    filter.hidden = undefined;

    // skip these
    if (
      // Should select only fractured explicit
      (ctx.item.isFractured && filter.tag === FilterTag.Explicit) ||
      // Dont show implicit for tablets
      (item.category === ItemCategory.Tablet &&
        filter.tag === FilterTag.Implicit)
    ) {
      continue;
    }

    if (item.category === ItemCategory.Tablet) {
      filter.disabled = false;
    } else if (filter.tag === FilterTag.Explicit) {
      filter.disabled = !filter.sources.some(
        (source) =>
          source.modifier.info.tier != null && source.modifier.info.tier <= 2,
      );
    } else if (
      filter.tag === FilterTag.Desecrated ||
      filter.tag === FilterTag.Crafted
    ) {
      filter.disabled = true;
    } else if (filter.tag !== FilterTag.Property) {
      filter.disabled = false;
    }

    if (filter.statRef === "# uses remaining") {
      filter.roll!.min = filter.roll!.value;
      filter.roll!.default.min = filter.roll!.value;
      filter.roll!.default.max = filter.roll!.value;
    }
  }

  // fractured but no mods are actually fractured
  // game bug associated with this is fixed, nearly no cost to keeping this though
  if (
    ctx.item.isFractured &&
    !ctx.filters.some((f) => f.tag === FilterTag.Fractured)
  ) {
    const explicitStats = statsByType
      .filter((calc) => calc.type === ModifierType.Explicit)
      .map((mod) => calculatedStatToFilter(mod, ctx.searchInRange, item));
    applyMissingFracturedRules(ctx.filters, explicitStats);
  }

  const hasEmptyModifier = showHasEmptyModifier(ctx);
  if (hasEmptyModifier !== false) {
    const roll = hasEmptyModifier.counts[hasEmptyModifier.empty];
    ctx.filters.push({
      tradeId: ["item.has_empty_modifier"],
      text: "# Empty Modifier",
      statRef: "# Empty Modifier",
      disabled: false,
      tag: FilterTag.Pseudo,
      sources: [],
      option: {
        value: hasEmptyModifier.empty,
      },
      additionalInfo: {
        emptyModifierInfo: hasEmptyModifier.counts,
      },
      roll: {
        value: roll,
        min: roll,
        max: undefined,
        default: { min: roll, max: roll },
        dp: false,
        isNegated: false,
      },
    });
  }

  if (item.category === ItemCategory.ClusterJewel) {
    applyClusterJewelRules(ctx.filters);
  } else if (item.category === ItemCategory.Flask) {
    applyFlaskRules(ctx.filters);
  } else if (item.category === ItemCategory.Crossbow) {
    applyCrossbowRules(ctx, item.info.refName === "Trarthan Cannon", true);
  } else if (
    item.category === ItemCategory.MemoryLine ||
    item.category === ItemCategory.SanctumRelic ||
    item.category === ItemCategory.Charm ||
    item.category === ItemCategory.Relic
  ) {
    enableAllFilters(ctx.filters);
  }

  if (opts.defaultAllSelected) {
    enableAllFilters(ctx.filters);
  }

  return ctx.filters;
}

export function initUiModFilters(
  item: ParsedItem,
  opts: {
    searchStatRange: number;
    defaultAllSelected: boolean;
  },
): StatFilter[] {
  performance.mark("create-ui-filters-start");
  const ctx: FiltersCreationContext = {
    item,
    filters: [],
    searchInRange:
      item.rarity === ItemRarity.Normal ? 100 : opts.searchStatRange,
    statsByType: item.statsByType.map((calc) => {
      if (
        (calc.type === ModifierType.Fractured ||
          calc.type === ModifierType.Desecrated ||
          calc.type === ModifierType.Crafted) &&
        calc.stat.trade.ids[ModifierType.Explicit]
      ) {
        return { ...calc, type: ModifierType.Explicit };
      } else {
        return calc;
      }
    }),
  };

  if (item.info.refName !== "Split Personality") {
    filterItemProp(ctx);
    // TODO: see if there are other options here, don't want to include trade site uniques with random augments
    if (item.rarity !== ItemRarity.Unique || !getMaxSockets(item)) {
      filterPseudo(ctx);
    }
    if (item.info.refName === "Emperor's Vigilance") {
      filterBasePercentile(ctx);
    }
  }

  if (itemIsModifiable(item)) {
    ctx.statsByType = ctx.statsByType.filter(
      (mod) =>
        mod.type !== ModifierType.Fractured &&
        mod.type !== ModifierType.Desecrated &&
        mod.type !== ModifierType.Crafted,
    );
    // since sources are merged, need to filter out the explicit ones here and
    const statsWithAllSources = item.statsByType.filter(
      (mod) =>
        mod.type === ModifierType.Fractured ||
        mod.type === ModifierType.Desecrated ||
        mod.type === ModifierType.Crafted,
    );
    const statsFilteredSources = statsWithAllSources.map((mod) => {
      const filteredSources = mod.sources.filter((source) => {
        return source.modifier.info.type === mod.type;
      });
      return {
        ...mod,
        sources: filteredSources,
      };
    });
    // since filtered now, below calcStatToFilter should only include the correct rolls for special ones
    ctx.statsByType.push(...statsFilteredSources);
  }

  if (item.isVeiled) {
    ctx.statsByType = ctx.statsByType.filter(
      (mod) => mod.type !== ModifierType.Veiled,
    );
  }

  ctx.filters.push(
    ...ctx.statsByType.map((mod) =>
      calculatedStatToFilter(mod, ctx.searchInRange, item),
    ),
  );

  if (item.isVeiled) {
    ctx.filters.forEach((filter) => {
      filter.disabled = true;
    });
  }

  finalFilterTweaks(ctx);

  if (opts.defaultAllSelected) {
    enableAllFilters(ctx.filters);
  }

  // LAST apply not rule for cannons
  if (item.category === ItemCategory.Crossbow) {
    applyCrossbowRules(ctx, item.info.refName === "Trarthan Cannon", false);
  }

  return ctx.filters;
}

export function shortRollToFilter(
  roll: StatRoll,
  percent: number,
  item: ParsedItem,
): StatFilterRoll {
  // NOTE: assuming no dp since currently only for ele rolls
  const dp = false;
  const filterBounds = {
    min: percentRoll(roll.min, -0, Math.floor, dp),
    max: percentRoll(roll.max, +0, Math.ceil, dp),
  };
  const filterDefault = {
    min: percentRoll(roll.value, -percent, Math.floor, dp),
    max: percentRoll(roll.value, +percent, Math.ceil, dp),
  };

  filterDefault.min = Math.max(filterDefault.min, filterBounds.min);
  filterDefault.max = Math.min(filterDefault.max, filterBounds.max);

  const filterRoll = {
    value: roundRoll(roll.value, dp),
    min: undefined,
    max: undefined,
    default: filterDefault,
    bounds:
      item.rarity === ItemRarity.Unique && roll.min !== roll.max
        ? filterBounds
        : undefined,
    dp,
    // NOTE: currently only for ele rolls so we know it's not negated
    isNegated: false,
    tradeInvert: false,
  };
  // NOTE: currently only for ele rolls so we know better is 1
  filterFillMinMax(filterRoll, 1);
  return filterRoll;
}

export function calculatedStatToFilter(
  calc: StatCalculated,
  percent: number,
  item: ParsedItem,
  disabled: boolean = true,
): StatFilter {
  const { stat, sources, type } = calc;
  let filter: StatFilter;

  const roll = statSourcesTotal(
    calc.sources,
    item.info.refName === "Mirrored Tablet" ? "max" : "sum",
  );
  const translation = translateStatWithRoll(calc, roll);

  if (stat.trade.option) {
    filter = {
      tradeId:
        stat.trade.ids[
          type === ModifierType.AddedAugment ? ModifierType.Augment : type
        ],
      statRef: stat.ref,
      text:
        roll?.option === roll?.value
          ? sources[0].stat.translation.string
          : translation.string,
      tag:
        type === ModifierType.Enchant ? FilterTag.Enchant : FilterTag.Variant,
      oils: decodeOils(calc),
      sources,
      option: {
        value: sources[0].contributes!.option!,
      },
      disabled: false,
    };
  }

  filter ??= {
    tradeId:
      stat.trade.ids[
        type === ModifierType.AddedAugment ? ModifierType.Augment : type
      ],
    statRef: stat.ref,
    text: translation.string,
    tag: type as unknown as FilterTag,
    oils: decodeOils(calc),
    sources,
    roll: undefined,
    disabled,
  };

  if (type === ModifierType.Implicit) {
    if (sources.some((s) => s.modifier.info.generation === "eldritch")) {
      filter.tag = FilterTag.Eldritch;
    } else if (item.isSynthesised) {
      filter.tag = FilterTag.Synthesised;
    } else if (
      item.info.unique?.base.startsWith("Runemastered") &&
      item.info.unique?.fixedStats
    ) {
      const fixedStats = item.info.unique.fixedStats;
      if (!fixedStats.includes(filter.statRef)) {
        filter.tag = FilterTag.Variant;
      }
    }
  } else if (type === ModifierType.Explicit) {
    if (
      item.rarity === ItemRarity.Unique &&
      sources.some((s) => s.modifier.info.generation === "mutated")
    ) {
      filter.tag = FilterTag.Mutated;
    }

    if (item.info.unique?.fixedStats) {
      const fixedStats = item.info.unique.fixedStats;
      if (!fixedStats.includes(filter.statRef)) {
        filter.tag = FilterTag.Variant;
      }
    } else if (
      sources.some((s) =>
        CLIENT_STRINGS.DELVE_MODS.includes(s.modifier.info.name!),
      )
    ) {
      filter.tag = FilterTag.Delve;
    } else if (
      sources.some((s) =>
        CLIENT_STRINGS.VEILED_MODS.includes(s.modifier.info.name!),
      )
    ) {
      // can't drop from ground, so don't show
      // filter.tag = FilterTag.Unveiled
    } else if (
      sources.some((s) =>
        CLIENT_STRINGS.INCURSION_MODS.includes(s.modifier.info.name!),
      )
    ) {
      filter.tag = FilterTag.Incursion;
    }
  } else if (type === ModifierType.Enchant) {
    if (sources.some((s) => s.modifier.info.generation === "corrupted")) {
      filter.tag = FilterTag.Corrupted;
    }
  }

  if (roll && (!filter.option || roll.option !== roll.value)) {
    // Determine goodness first
    let goodness: number | undefined;
    if (calc.stat.better !== StatBetter.NotComparable) {
      if (roll.min === roll.max) {
        goodness = 1;
      } else {
        goodness = (roll.value - roll.min) / (roll.max - roll.min);
        if (calc.stat.better === StatBetter.NegativeRoll) {
          goodness = 1 - goodness;
        }
      }
    }

    if (
      (item.rarity === ItemRarity.Magic &&
        (item.isUnmodifiable || !itemIsModifiable(item))) ||
      stat.ref === "Has # Charm Slot"
    ) {
      percent = 0;
    } else if (
      item.rarity === ItemRarity.Unique ||
      (item.rarity === ItemRarity.Magic &&
        (item.category === ItemCategory.Jewel ||
          item.category === ItemCategory.Tablet)) ||
      calc.sources.some(
        ({ modifier }) =>
          modifier.info.tier === 1 &&
          modifier.info.type === ModifierType.Fractured,
      )
    ) {
      const perfectRoll =
        (calc.stat.better === StatBetter.PositiveRoll &&
          roll.value >= roll.max) ||
        (calc.stat.better === StatBetter.NegativeRoll &&
          roll.value <= roll.min);
      if (perfectRoll) {
        percent = 0;
      }
    }

    const dp =
      calc.stat.dp ||
      calc.sources.some(
        (s) => s.stat.stat.ref === calc.stat.ref && s.stat.roll!.dp,
      );

    const filterBounds = {
      min: percentRoll(roll.min, -0, Math.floor, dp),
      max: percentRoll(roll.max, +0, Math.ceil, dp),
    };

    const filterDefault =
      calc.stat.better === StatBetter.NotComparable
        ? { min: roll.value, max: roll.value }
        : // @ts-expect-error dp is hijacked for the crit change pseudo, so when it is 2 then use deltas
          item.rarity === ItemRarity.Unique || dp === 2
          ? {
              min: percentRollDelta(
                roll.value,
                roll.max - roll.min,
                -percent,
                Math.floor,
                dp,
              ),
              max: percentRollDelta(
                roll.value,
                roll.max - roll.min,
                +percent,
                Math.ceil,
                dp,
              ),
            }
          : {
              min: percentRoll(roll.value, -percent, Math.floor, dp),
              max: percentRoll(roll.value, +percent, Math.ceil, dp),
            };

    filterDefault.min = Math.max(filterDefault.min, filterBounds.min);
    filterDefault.max = Math.min(filterDefault.max, filterBounds.max);

    filter.roll = {
      value: roundRoll(roll.value, dp),
      min: undefined,
      max: undefined,
      default: filterDefault,
      bounds:
        item.rarity === ItemRarity.Unique &&
        roll.min !== roll.max &&
        calc.stat.better !== StatBetter.NotComparable
          ? filterBounds
          : undefined,
      dp,
      isNegated: false,
      tradeInvert: calc.stat.trade.inverted,
      goodness,
    };

    let usedBetter = calc.stat.better;
    if (
      stat.trade.ids.pseudo?.length === 1 &&
      stat.trade.ids.pseudo[0] === "item.reload_time"
    ) {
      usedBetter = StatBetter.NegativeRoll;
    }

    filterFillMinMax(filter.roll, usedBetter);

    if (translation.negate) {
      filterAdjustmentForNegate(filter.roll);
    }
  }

  hideNotVariableStat(filter, item);

  return filter;
}

function hideNotVariableStat(filter: StatFilter, item: ParsedItem) {
  if (item.rarity !== ItemRarity.Unique) return;
  if (filter.tag === FilterTag.Implicit && item.category === ItemCategory.Jewel)
    return;
  if (
    (filter.tag !== FilterTag.Implicit &&
      filter.tag !== FilterTag.Explicit &&
      filter.tag !== FilterTag.Pseudo) ||
    (filter.tag === FilterTag.Pseudo &&
      filter.sources.some((s) => s.modifier.info.type === ModifierType.Enchant))
  )
    return;

  if (filter.statRef === "# uses remaining") return;

  if (!filter.roll) {
    filter.hidden = "filters.hide_const_roll";
  } else if (!filter.roll.bounds && item.rarity === ItemRarity.Unique) {
    filter.roll.min = undefined;
    filter.roll.max = undefined;
    filter.hidden = "filters.hide_const_roll";
  }
}

function filterFillMinMax(
  roll: NonNullable<StatFilter["roll"]>,
  better: StatBetter,
) {
  switch (better) {
    case StatBetter.PositiveRoll:
      roll.min = roll.default.min;
      break;
    case StatBetter.NegativeRoll:
      roll.max = roll.default.max;
      break;
    case StatBetter.NotComparable:
      roll.min = roll.default.min;
      roll.max = roll.default.max;
      break;
  }
}

function filterAdjustmentForNegate(roll: NonNullable<StatFilter["roll"]>) {
  roll.tradeInvert = !roll.tradeInvert;
  roll.isNegated = true;
  const swap = JSON.parse(JSON.stringify(roll)) as typeof roll;

  if (swap.bounds && roll.bounds) {
    roll.bounds.min = -1 * swap.bounds.max;
    roll.bounds.max = -1 * swap.bounds.min;
  }

  roll.default.min = -1 * swap.default.max;
  roll.default.max = -1 * swap.default.min;

  roll.value = -1 * swap.value;
  roll.min = typeof swap.max === "number" ? -1 * swap.max : undefined;
  roll.max = typeof swap.min === "number" ? -1 * swap.min : undefined;
}

export function finalFilterTweaks(ctx: FiltersCreationContext) {
  const { item } = ctx;

  if (
    item.category === ItemCategory.ClusterJewel &&
    item.rarity !== ItemRarity.Unique
  ) {
    applyClusterJewelRules(ctx.filters);
  } else if (item.category === ItemCategory.Flask) {
    applyFlaskRules(ctx.filters);
  }

  if (
    item.rarity === ItemRarity.Unique &&
    item.info.refName !== "Morior Invictus" &&
    item.info.refName !== "Darkness Enthroned"
  ) {
    hideAllAugments(ctx.filters);
  }

  const hasEmptyModifier = showHasEmptyModifier(ctx);
  if (hasEmptyModifier !== false) {
    const roll = hasEmptyModifier.counts[hasEmptyModifier.empty];
    ctx.filters.push({
      tradeId: ["item.has_empty_modifier"],
      text: "# Empty Modifier",
      statRef: "# Empty Modifier",
      disabled: true,
      hidden: "filters.hide_empty_mod",
      tag: FilterTag.Pseudo,
      sources: [],
      option: {
        value: hasEmptyModifier.empty,
      },
      additionalInfo: {
        emptyModifierInfo: hasEmptyModifier.counts,
      },
      roll: {
        value: roll,
        min: roll,
        max: undefined,
        default: { min: roll, max: roll },
        dp: false,
        isNegated: false,
      },
    });
  }

  if (
    item.category === ItemCategory.Amulet ||
    item.category === ItemCategory.Ring
  ) {
    applyAnointmentRules(ctx.filters, ctx.item);
  }

  const possibleCatalyst = item.qualityType
    ? (item.category === ItemCategory.Jewel
        ? CATALYST_TYPES.Refined
        : item.category === ItemCategory.Ring ||
            item.category === ItemCategory.Amulet
          ? CATALYST_TYPES.Normal
          : undefined
      )?.find((c) => c.tags[1] === item.qualityType)
    : undefined;

  for (const filter of ctx.filters) {
    if (
      filter.tag === FilterTag.Fractured ||
      filter.tag === FilterTag.Desecrated ||
      filter.tag === FilterTag.Crafted
    ) {
      const mod = ctx.item.statsByType.find(
        (mod) => mod.stat.ref === filter.statRef,
      )!;
      if (mod.stat.trade.ids[ModifierType.Explicit]) {
        // hide only if fractured or desecrated mod has corresponding explicit variant
        filter.hidden = "filters.hide_for_crafting";
      }
    } else if (filter.tag === FilterTag.Skill && filter.roll) {
      // TODO: enable ilvl for these guys if over 80 i think
      filter.disabled = filter.roll.value < 19;
      if (filter.disabled) {
        filter.hidden = "filters.hide_not_max_level";
      }
    }
    if (ctx.item.category === ItemCategory.Map) {
      if (
        filter.tag !== FilterTag.Property &&
        filter.tag !== FilterTag.Desecrated
      ) {
        filter.disabled = true;
        filter.hidden = "filters.hide_for_map";
      }
    }
    if (ctx.item.category === ItemCategory.Tablet) {
      // never hide uses remaining on tablets, even unique ones
      if (filter.statRef === "# uses remaining") {
        filter.hidden = undefined;
      }
    }
    if (filter.sources.some((s) => s.stat.fromAddedAugment)) {
      filter.editorAdded = filter.sources.find((s) => s.stat.fromAddedAugment)
        ?.stat.fromAddedAugment;
    }
    if (
      filter.sources.some((s) => s.modifier.info.addedIncr) &&
      possibleCatalyst
    ) {
      filter.editorAdded = possibleCatalyst;
    }
  }

  if (
    item.rarity === ItemRarity.Magic &&
    itemIsModifiable(item) &&
    item.itemLevel &&
    maxUsefulItemLevel(item.category) - 3 > item.itemLevel
  ) {
    ctx.filters.push({
      tradeId: ["item.rarity_magic"],
      text: "Rarity: Magic",
      statRef: "Rarity: Magic",
      disabled: true,
      hidden: "filters.hide_low_ilvl",
      tag: FilterTag.Pseudo,
      sources: [],
    });
  }

  if (
    item.rarity === ItemRarity.Unique ||
    item.category === ItemCategory.Relic
  ) {
    const countVisible = ctx.filters.reduce(
      (cnt, filter) => (filter.hidden ? cnt : cnt + 1),
      0,
    );
    if (countVisible <= 3) {
      enableAllFilters(ctx.filters);
    }
  }
}

function applyClusterJewelRules(filters: StatFilter[]) {
  for (const filter of filters) {
    if (filter.statRef === "# Added Passive Skills are Jewel Sockets") {
      filter.hidden = "filters.hide_const_roll";
      filter.disabled = true;
    }

    // https://www.poewiki.net/wiki/Cluster_Jewel#Optimal_passive_skill_amounts
    if (filter.statRef === "Adds # Passive Skills") {
      filter.disabled = false;

      // 4 is [_, 5]
      if (filter.roll!.value === 4) {
        filter.roll!.max = 5;
        // 5 is [5, 5]
      } else if (filter.roll!.value === 5) {
        filter.roll!.min = filter.roll!.default.min;
        // 3, 6, 10, 11, 12 are [n, _]
      } else if (
        filter.roll!.value === 3 ||
        filter.roll!.value === 6 ||
        filter.roll!.value === 10 ||
        filter.roll!.value === 11 ||
        filter.roll!.value === 12
      ) {
        filter.roll!.min = filter.roll!.default.min;
        filter.roll!.max = undefined;
      }
      // else 2, 8, 9 are [_ , n]
    }
  }
}

function applyFlaskRules(filters: StatFilter[]) {
  const usedEnkindling = filters.find(
    (filter) => filter.statRef === "Gains no Charges during Flask Effect",
  );
  for (const filter of filters) {
    if (filter.tag === FilterTag.Enchant && !usedEnkindling) {
      filter.hidden = "hide_harvest_and_instilling";
      filter.disabled = true;
    }
  }
}

function applyCrossbowRules(
  ctx: FiltersCreationContext,
  isCannon: boolean,
  exact: boolean,
) {
  if (isCannon) return;

  const cannonStat = findAndResolveByRef(
    "Cannot load or fire Ammunition",
    ModifierType.Implicit,
    ctx.item.category,
  );
  const filter = statToNotFilter({
    stat: cannonStat,
    type: ModifierType.Implicit,
    disabled: false,
  });
  if (!exact) {
    filter.hidden = "filters.hide_not_cannon";
  }
  ctx.filters.push(filter);
}

function hideAllAugments(filters: StatFilter[]) {
  for (const filter of filters) {
    if (
      filter.tag === FilterTag.Augment ||
      filter.tag === FilterTag.AddedAugment
    ) {
      // disable all
      filter.disabled = true;

      // don't hide some specific ones
      if (
        filter.statRef ===
        "Destroys all Augment Sockets on the item to create a Jewel Socket"
      ) {
        continue;
      }

      // hide rest
      filter.hidden = "filters.hide_const_roll";
    }
  }
}

function showHasEmptyModifier(ctx: FiltersCreationContext):
  | {
      empty: ItemHasEmptyModifier;
      counts: Record<ItemHasEmptyModifier, number>;
    }
  | false {
  const { item } = ctx;

  if (!itemIsModifiable(item) || item.category === ItemCategory.Map) {
    return false;
  }

  if (item.rarity !== ItemRarity.Rare && item.rarity !== ItemRarity.Magic) {
    return false;
  }

  const { prefixes, suffixes, total } = explicitModifierCount(item);
  const maxAmount = itemMaxModifiersBySlot(item, ctx.filters);

  if (total !== maxAmount[ItemHasEmptyModifier.Any] && total !== 0) {
    const empty =
      suffixes === maxAmount[ItemHasEmptyModifier.Suffix]
        ? ItemHasEmptyModifier.Prefix
        : prefixes === maxAmount[ItemHasEmptyModifier.Prefix]
          ? ItemHasEmptyModifier.Suffix
          : ItemHasEmptyModifier.Any;

    const counts = {
      [ItemHasEmptyModifier.Any]: maxAmount[ItemHasEmptyModifier.Any] - total,
      [ItemHasEmptyModifier.Prefix]:
        maxAmount[ItemHasEmptyModifier.Prefix] - prefixes,
      [ItemHasEmptyModifier.Suffix]:
        maxAmount[ItemHasEmptyModifier.Suffix] - suffixes,
    };

    return {
      empty,
      counts,
    };
  }

  return false;
}

function enableAllFilters(filters: StatFilter[]) {
  for (const filter of filters) {
    if (!filter.hidden) {
      filter.disabled = false;
    }
  }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function enableGoodRolledFilters(filters: StatFilter[], abovePct: number) {
  for (const filter of filters) {
    if (filter.hidden) continue;
    if (!filter.roll || filter.roll.goodness == null) {
      filter.disabled = false;
      continue;
    }

    if (filter.roll.goodness >= abovePct) {
      filter.disabled = false;
    }
  }
}

function itemBaseMaxModifiersOfType(
  category: ItemCategory | undefined,
  rarity: ItemRarity | undefined,
) {
  let base;
  switch (rarity) {
    case ItemRarity.Normal:
      base = 0;
      break;
    case ItemRarity.Magic:
      base = 1;
      break;

    default:
      switch (category) {
        case ItemCategory.Jewel:
        case ItemCategory.Tablet:
        case ItemCategory.Relic:
        case ItemCategory.SanctumRelic:
          base = 2;
          break;
        default:
          base = 3;
          break;
      }
      break;
  }
  return base;
}
function itemMaxModifiersBySlot(
  item: ParsedItem,
  statsAndRolls: Array<{ statRef: string; roll?: StatFilterRoll }>,
) {
  const base = itemBaseMaxModifiersOfType(item.category, item.rarity);

  const maxAmount = [2 * base, base, base];
  for (const { statRef, roll } of statsAndRolls) {
    if (statRef === "# Prefix Modifier allowed") {
      maxAmount[ItemHasEmptyModifier.Prefix] += roll?.value ?? 0;
    } else if (statRef === "# Suffix Modifier allowed") {
      maxAmount[ItemHasEmptyModifier.Suffix] += roll?.value ?? 0;
    }
  }

  if (maxAmount[ItemHasEmptyModifier.Prefix] < 0) {
    maxAmount[ItemHasEmptyModifier.Prefix] = 0;
  }
  if (maxAmount[ItemHasEmptyModifier.Suffix] < 0) {
    maxAmount[ItemHasEmptyModifier.Suffix] = 0;
  }

  maxAmount[ItemHasEmptyModifier.Any] =
    maxAmount[ItemHasEmptyModifier.Prefix] +
    maxAmount[ItemHasEmptyModifier.Suffix];

  return maxAmount;
}

// Disable since this is export for tests
// eslint-disable-next-line @typescript-eslint/naming-convention
export const __testExports = {
  itemMaxModifiersBySlot,
};
