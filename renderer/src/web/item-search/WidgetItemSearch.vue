<template>
  <Widget
    :config="config"
    :move-handles="['tl', 'bl']"
    :removable="false"
    :inline-edit="false"
  >
    <div
      class="widget-default-style flex flex-col gap-1 p-1"
      style="min-width: 24rem"
    >
      <transition-group
        v-if="starred.length"
        tag="div"
        :enter-active-class="$style.starredItemEnter"
        class="flex gap-x-1 rounded bg-gray-800"
      >
        <button
          v-for="item in starred"
          :key="item.info.refName + item.discr"
          :class="$style.starredItem"
          @click="starredItemClick($event, item)"
        >
          <ItemQuickPrice
            :item-img="
              item.info.icon === '%NOT_FOUND%' || item.info.icon === ''
                ? '/images/404.png'
                : item.info.icon
            "
            :price="item.price"
            currency-text
          ></ItemQuickPrice>
          <div class="ml-1 truncate" style="max-width: 7rem">
            {{ item.info.name }}
          </div>
          <div v-if="item.discr" class="ml-1 truncate" style="max-width: 7rem">
            {{ t(item.discr) }}
          </div>
        </button>
      </transition-group>
      <UiTimeout
        v-if="!showSearch"
        ref="showTimeout"
        @timeout="makeInvisible"
        class="self-center"
        :ms="4000"
      />
      <item-search-core
        v-else
        @select-item="addItem"
        @clear-selected-items="clearSelectedItems"
        show-clear
      />
    </div>
  </Widget>
</template>

<script lang="ts">
import { ref } from "vue";
import type { WidgetSpec } from "../overlay/interfaces";
import { ItemSearchWidget } from "./widget.js";
import { SelectedItem } from "./search";

export default {
  widget: {
    type: "item-search",
    instances: "single",
    initInstance: (): ItemSearchWidget => {
      return {
        wmId: 0,
        wmType: "item-search",
        wmTitle: "{icon=fa-search}",
        wmWants: "hide",
        wmZorder: null,
        wmFlags: ["invisible-on-blur"],
        anchor: {
          pos: "tl",
          x: 10,
          y: 20,
        },
        ocrGemsKey: null,
      };
    },
  } satisfies WidgetSpec,
};

function useSelectedItems() {
  const items = ref<SelectedItem[]>([]);

  function addItem(newItem: SelectedItem) {
    if (
      items.value.some(
        (item) =>
          item.info.name === newItem.info.name && item.discr === newItem.discr,
      )
    )
      return false;

    if (items.value.length < 5) {
      items.value.push(newItem);
      items.value.sort((a, b) => {
        return (b.chaos ?? 0) - (a.chaos ?? 0);
      });
    } else {
      items.value = [newItem];
    }
    return true;
  }

  function clearItems() {
    items.value = [];
  }

  return { items, addItem, clearItems };
}
</script>

<script setup lang="ts">
import { nextTick, inject } from "vue";
import { useI18nNs } from "@/web/i18n";
import { WidgetManager } from "../overlay/interfaces";

import { Host } from "@/web/background/IPC";
import { createVirtualItem, ItemRarity } from "@/parser/ParsedItem";
import { ItemCategory } from "@/parser";

import ItemQuickPrice from "@/web/ui/ItemQuickPrice.vue";
import Widget from "../overlay/Widget.vue";
import UiTimeout from "@/web/ui/UiTimeout.vue";
import ItemSearchCore from "@/web/item-search/ItemSearchCore.vue";

const props = defineProps<{
  config: ItemSearchWidget;
}>();

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18nNs("item_search");

nextTick(() => {
  props.config.wmFlags = ["invisible-on-blur"];
});

const { items: starred, addItem, clearItems } = useSelectedItems();

function clearSelectedItems() {
  clearItems();
  props.config.wmFlags = ["invisible-on-blur"];
}

const showSearch = wm.active;

function makeInvisible() {
  props.config.wmFlags = ["invisible-on-blur"];
}

function starredItemClick(e: MouseEvent, item: SelectedItem) {
  const parsed =
    item.info.namespace === "GEM"
      ? createVirtualItem({
          category: ItemCategory.Gem,
          info: item.info,
          gemLevel: 1,
        })
      : item.info.namespace === "UNIQUE"
        ? createVirtualItem({
            rarity: ItemRarity.Unique,
            info: item.info,
          })
        : createVirtualItem({
            rarity: ItemRarity.Normal,
            info: item.info,
          });

  Host.selfDispatch({
    name: "MAIN->CLIENT::item-text",
    payload: {
      clipboard: parsed.rawText,
      item: parsed,
      position: { x: e.clientX, y: e.clientY },
      focusOverlay: true,
      target: "price-check",
    },
  });
}
</script>

<style lang="postcss" module>
.itemWrapper {
  @apply pl-1 pt-1;
  overflow: hidden;

  &:hover {
    background: linear-gradient(
      to left,
      theme("colors.gray.800"),
      theme("colors.gray.900")
    );
  }

  button {
    @apply text-gray-600;
    @apply px-1;
    @apply rounded;
  }

  &:hover button {
    @apply text-gray-400;
    @apply bg-gray-700;
  }
}

.starredItem {
  display: flex;
  flex-direction: column;
  @apply rounded px-1 pb-1 pt-0.5;

  &:hover {
    @apply bg-gray-700;
  }
}

@keyframes starredItemEnter {
  0% {
    @apply bg-transparent;
  }
  50% {
    @apply bg-gray-700;
  }
  100% {
    @apply bg-transparent;
  }
}
.starredItemEnter {
  animation: starredItemEnter 0.8s linear;
}
</style>
