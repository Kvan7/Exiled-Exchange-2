<template>
  <div class="flex flex-row justify-between border-b border-gray-700">
    <div class="flex min-w-0 flex-1 flex-col py-2">
      <div class="flex items-baseline pb-1">
        <i class="fas fa-exclamation-triangle w-5 shrink-0 text-orange-400"></i>
        <div
          class="search-text relative mr-1 flex min-w-0"
          style="line-height: 1rem"
        >
          <span class="truncate"><ItemModifierText :text="stat.text" /></span>
          <span class="search-text-full cursor-default whitespace-pre-wrap"
            ><ItemModifierText :text="stat.text"
          /></span>
        </div>
      </div>
      <div class="ml-5 text-xs leading-none">
        <span class="text-gray-600">{{ t(stat.type) }} &mdash; </span>
        <span class="text-orange-400">{{ t("Not recognized modifier") }}</span>
      </div>
    </div>
    <div class="m-1 max-w-48 shrink-0 text-xs">
      <reload-trade-data button-margin :item-text="itemText" />
    </div>
  </div>
</template>

<script lang="ts">
import { useI18n } from "vue-i18n";
import { ParsedItem } from "@/parser";
import ItemModifierText from "../../ui/ItemModifierText.vue";
import { defineComponent, PropType } from "vue";
import ReloadTradeData from "../fallback/ReloadTradeData.vue";

export default defineComponent({
  components: { ItemModifierText, ReloadTradeData },
  props: {
    stat: {
      type: Object as PropType<ParsedItem["unknownModifiers"][number]>,
      required: true,
    },
    itemText: {
      type: String,
      required: true,
    },
  },
  setup() {
    const { t } = useI18n();

    return { t };
  },
});
</script>
