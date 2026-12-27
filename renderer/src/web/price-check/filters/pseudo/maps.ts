import { stat, pseudoStatByRef } from "@/assets/data";
import { ItemRarity, ItemCategory } from "@/parser";
import { ModifierType } from "@/parser/modifiers";
import { FiltersCreationContext } from "../create-stat-filters";
import { noSourcePseudoToFilter, propToFilter } from "./item-property";
import { calcPropBounds } from "@/parser/calc-q20";

const PSEUDO = {
  EXPLICIT_MODIFIERS: stat("# Modifiers"),
};

export function mapProps(ctx: FiltersCreationContext): void {
  const { item } = ctx;
  if (item.category !== ItemCategory.Map || item.rarity === ItemRarity.Unique)
    return;

  if (item.mapRevives) {
    const revives = calcPropBounds(
      item.mapRevives,
      { flat: [], incr: [] },
      item,
    );
    ctx.filters.push(
      propToFilter(
        {
          ref: "Revives Available: #",
          tradeId: "item.map_revives",
          roll: revives.roll,
          sources: revives.sources,
          disabled: true,
          hidden: "filters.hide_revives",
        },
        ctx,
      ),
    );
  }

  if (item.mapPackSize) {
    const packSize = calcPropBounds(
      item.mapPackSize,
      { flat: [], incr: [] },
      item,
    );
    ctx.filters.push(
      propToFilter(
        {
          ref: "Monster Pack Size: #",
          tradeId: "item.map_pack_size",
          roll: packSize.roll,
          sources: packSize.sources,
          disabled: true,
        },
        ctx,
      ),
    );
  }

  if (item.mapMagicMonsters) {
    // doesn't exist in 0.5.2
    const magicMonsters = calcPropBounds(
      item.mapMagicMonsters,
      { flat: [], incr: [] },
      item,
    );
    ctx.filters.push(
      propToFilter(
        {
          ref: "Magic Monsters: #",
          tradeId: "item.map_magic_monsters",
          roll: magicMonsters.roll,
          sources: magicMonsters.sources,
          disabled: true,
        },
        ctx,
      ),
    );
  }

  if (item.mapRareMonsters) {
    // doesn't exist in 0.5.2
    const rareMonsters = calcPropBounds(
      item.mapRareMonsters,
      { flat: [], incr: [] },
      item,
    );
    ctx.filters.push(
      propToFilter(
        {
          ref: "Rare Monsters: #",
          tradeId: "item.map_rare_monsters",
          roll: rareMonsters.roll,
          sources: rareMonsters.sources,
          disabled: true,
        },
        ctx,
      ),
    );
  }

  if (item.mapDropChance) {
    const dropChance = calcPropBounds(
      item.mapDropChance,
      { flat: [], incr: [] },
      item,
    );
    ctx.filters.push(
      propToFilter(
        {
          ref: "Waystone Drop Chance: #%",
          tradeId: "item.map_drop_chance",
          roll: dropChance.roll,
          sources: dropChance.sources,
          disabled: true,
        },
        ctx,
      ),
    );
  }

  if (item.mapItemRarity) {
    const itemRarity = calcPropBounds(
      item.mapItemRarity,
      { flat: [], incr: [] },
      item,
    );
    ctx.filters.push(
      propToFilter(
        {
          ref: "Map Item Rarity: #%",
          tradeId: "item.map_item_rarity",
          roll: itemRarity.roll,
          sources: itemRarity.sources,
          disabled: true,
        },
        ctx,
      ),
    );
  }

  if (item.mapGold) {
    // doesn't exist in 0.5.2
    const gold = calcPropBounds(item.mapGold, { flat: [], incr: [] }, item);
    ctx.filters.push(
      propToFilter(
        {
          ref: "Gold Found: #%",
          tradeId: "item.map_gold",
          roll: gold.roll,
          sources: gold.sources,
          disabled: true,
        },
        ctx,
      ),
    );
  }

  if (item.mapMonsterRarity) {
    const itemRarity = calcPropBounds(
      item.mapMonsterRarity,
      { flat: [], incr: [] },
      item,
    );
    ctx.filters.push(
      propToFilter(
        {
          ref: "Monster Rarity: #%",
          // yes rare monsters replaced trade id
          tradeId: "item.map_rare_monsters",
          roll: itemRarity.roll,
          sources: itemRarity.sources,
          disabled: true,
        },
        ctx,
      ),
    );
  }

  if (item.mapEffectiveness) {
    const itemRarity = calcPropBounds(
      item.mapEffectiveness,
      { flat: [], incr: [] },
      item,
    );
    ctx.filters.push(
      propToFilter(
        {
          ref: "Monster Effectiveness: #%",
          // yes magic monsters
          tradeId: "item.map_magic_monsters",
          roll: itemRarity.roll,
          sources: itemRarity.sources,
          disabled: true,
        },
        ctx,
      ),
    );
  }

  // for 8 mod maps
  const explicitMods = item.newMods.filter(
    (mod) =>
      mod.info.type === ModifierType.Explicit ||
      mod.info.type === ModifierType.Fractured,
  );
  if (explicitMods.length >= 8) {
    ctx.filters.push(
      noSourcePseudoToFilter(
        {
          pseudo: pseudoStatByRef(PSEUDO.EXPLICIT_MODIFIERS)!,
          roll: { min: 0, max: 9, value: explicitMods.length },
          disabled: false,
        },
        { ...ctx, searchInRange: 0 },
      ),
    );
  }
}
