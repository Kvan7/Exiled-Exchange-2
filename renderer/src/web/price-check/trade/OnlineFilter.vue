<template>
  <ui-popover
    :delay="[80, null]"
    placement="bottom-start"
    boundary="#price-window"
  >
    <template #target>
      <button
        class="mr-1 truncate rounded px-2"
        :class="showWarning() ? 'text-orange-500' : 'text-gray-500'"
      >
        <span
          ><i class="fas fa-history"></i>
          {{
            t(
              filters.trade.listingType === "securable"
                ? "Instant"
                : filters.trade.listingType === "any"
                  ? "Offline"
                  : "Online",
            )
          }}</span
        >
        <span v-if="showLeagueName()">, {{ filters.trade.league }}</span>
      </button>
    </template>
    <template #content>
      <online-filter-core
        class="bg-gray-800 p-2 text-gray-400"
        :filters="filters.trade"
        :api="api"
      />
    </template>
  </ui-popover>
</template>

<script lang="ts">
import { defineComponent, PropType } from "vue";
import { useI18nNs } from "@/web/i18n";
import UiRadio from "@/web/ui/UiRadio.vue";
import UiToggle from "@/web/ui/UiToggle.vue";
import UiPopover from "@/web/ui/Popover.vue";
import type { ItemFilters } from "../filters/interfaces";
import { useLeagues } from "@/web/background/Leagues";
import OnlineFilterCore from "./OnlineFilterCore.vue";

export default defineComponent({
  components: { UiRadio, UiToggle, UiPopover, OnlineFilterCore },
  props: {
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
    api: {
      type: String as PropType<"trade" | "bulk">,
      required: true,
    },
  },
  setup(props) {
    const leagues = useLeagues();
    const { t } = useI18nNs("online_filter");

    return {
      t,
      tradeLeagues: leagues.list,
      showLeagueName: () =>
        leagues.selectedId.value !== props.filters.trade.league,
      showWarning: () =>
        Boolean(
          (props.filters.trade.listed &&
            ["1day", "3days", "1week"].includes(props.filters.trade.listed)) ||
          (props.filters.trade.currency &&
            props.filters.trade.currency !== "exalted_divine"),
        ),
    };
  },
});
</script>
