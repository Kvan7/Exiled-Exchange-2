import { ComputedRef, InjectionKey, ShallowRef } from "vue";
import { ItemFilters } from "./filters/interfaces";

export const ItemFiltersKey = Symbol("item filters?") as InjectionKey<
  ComputedRef<ItemFilters>
>;

export const IsShiftPressedKey = Symbol("is shift pressed?") as InjectionKey<
  ShallowRef<boolean>
>;
