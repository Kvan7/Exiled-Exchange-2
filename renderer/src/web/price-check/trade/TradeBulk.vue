<template>
  <div v-if="!useBulk && showNotice" :class="$style.legacyMessage">
    {{ t(":bulk_exchange_deprecation") }}
  </div>
  <div
    v-else-if="!error && useBulk"
    class="layout-column min-h-0"
    style="height: auto"
  >
    <!-- @TODO: fix "Matched" text jumping (min-height: 22px) -->
    <div
      class="mb-2 flex items-baseline justify-between pl-2"
      style="min-height: 1.375rem"
    >
      <div class="flex items-center text-gray-500">
        <span class="mr-1">{{ t(":matched") }}</span>
        <span v-if="!result" class="text-gray-600">...</span>
        <div v-else class="flex items-center">
          <button
            class="btn mr-1 flex items-center"
            :style="{
              background:
                selectedCurr !== 'xchgExalted' ? 'transparent' : undefined,
            }"
            @click="selectedCurr = 'xchgExalted'"
          >
            <img src="/images/exa.png" :class="$style.tradeBulkCurrencyIcon" />
            <span>{{ result.xchgExalted.listed.value?.total ?? "?" }}</span>
          </button>
          <button
            class="btn mr-1 flex items-center"
            :style="{
              background:
                selectedCurr !== 'xchgChaos' ? 'transparent' : undefined,
            }"
            @click="selectedCurr = 'xchgChaos'"
          >
            <img
              src="/images/chaos.png"
              :class="$style.tradeBulkCurrencyIcon"
            />
            <span>{{ result.xchgChaos.listed.value?.total ?? "?" }}</span>
          </button>
          <button
            class="btn mr-1 flex items-center"
            :style="{
              background:
                selectedCurr !== 'xchgStable' ? 'transparent' : undefined,
            }"
            @click="selectedCurr = 'xchgStable'"
          >
            <img
              src="/images/divine.png"
              :class="$style.tradeBulkCurrencyIcon"
            />
            <span>{{ result.xchgStable.listed.value?.total ?? "?" }}</span>
          </button>
          <span class="ml-1"
            ><online-filter :filters="filters" api="bulk"
          /></span>
        </div>
      </div>
      <trade-links v-if="result" :get-link="makeTradeLink" />
    </div>
    <div class="layout-column overflow-y-auto overflow-x-hidden">
      <table class="table-stripped w-full">
        <thead>
          <tr class="text-left">
            <th :class="$style.tradeTableHeading">
              <div class="px-2">{{ t(":price") }}</div>
            </th>
            <th :class="$style.tradeTableHeading">
              <div
                class="flex pl-1 pr-2 text-xs"
                style="line-height: 1.3125rem"
              >
                <span class="-ml-px mr-px inline-block w-8 text-right">{{
                  selectedCurr === "xchgExalted"
                    ? "exalt"
                    : selectedCurr === "xchgChaos"
                      ? "chaos"
                      : "div"
                }}</span><span>{{ "\u2009" }}/{{ "\u2009" }}</span
                ><span class="inline-block w-8">{{ t(":bulk") }}</span>
              </div>
            </th>
            <th :class="$style.tradeTableHeading">
              <div class="px-1">{{ t(":stock") }}</div>
            </th>
            <th :class="$style.tradeTableHeading">
              <div class="px-1">{{ t(":fulfill") }}</div>
            </th>
            <th :class="[$style.tradeTableHeading, { 'w-full': !showSeller }]">
              <div class="pl-4 pr-2">
                <span class="ml-1" style="padding-left: 0.375rem">{{
                  t(":listed")
                }}</span>
              </div>
            </th>
            <th
              v-if="showSeller"
              class="w-full"
              :class="$style.tradeTableHeading"
            >
              <div class="px-2">{{ t(":seller") }}</div>
            </th>
          </tr>
        </thead>
        <tbody style="overflow: scroll">
          <template v-for="(result, idx) in selectedResults">
            <tr v-if="!result" :key="idx">
              <td colspan="100" class="text-transparent">***</td>
            </tr>
            <tr v-else :key="result.id">
              <td class="px-2">
                {{
                  Number((result.exchangeAmount / result.itemAmount).toFixed(4))
                }}
              </td>
              <td class="whitespace-nowrap pl-1">
                <span class="inline-block w-8 text-right">{{
                  result.exchangeAmount
                }}</span><span>{{ "\u2009" }}/{{ "\u2009" }}</span
                ><span class="inline-block w-8">{{ result.itemAmount }}</span>
              </td>
              <td class="px-1 text-right">{{ result.stock }}</td>
              <td class="px-1 text-right">
                <i
                  v-if="result.stock < result.itemAmount"
                  class="fas fa-exclamation-triangle mr-1 text-gray-500"
                ></i
                >{{ Math.floor(result.stock / result.itemAmount) }}
              </td>
              <td class="whitespace-nowrap pl-4 pr-2">
                <div class="inline-flex items-center">
                  <div
                    class="account-status"
                    :class="result.accountStatus"
                  ></div>
                  <div class="ml-1 font-sans text-xs">
                    {{ result.relativeDate }}
                  </div>
                </div>
                <span
                  v-if="!showSeller && result.isMine"
                  class="ml-1 rounded bg-gray-400 px-1 text-gray-800"
                  >{{ t("You") }}</span
                >
              </td>
              <td v-if="showSeller" class="whitespace-nowrap px-2">
                <span
                  v-if="result.isMine"
                  class="rounded bg-gray-400 px-1 text-gray-800"
                  >{{ t("You") }}</span
                >
                <span v-else class="font-sans text-xs">{{
                  showSeller === "ign" ? result.ign : result.accountName
                }}</span>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
  <ui-error-box class="mb-4" v-else-if="error">
    <template #name>{{ t(":error") }}</template>
    <p>Error: {{ error }}</p>
    <template #actions>
      <button class="btn" @click="execSearch">{{ t("Retry") }}</button>
      <button class="btn" @click="openTradeLink">{{ t("Browser") }}</button>
    </template>
  </ui-error-box>
  <div v-else>
    <trade-links :get-link="makeTradeLink" />
  </div>
</template>

<script lang="ts">
import {
  defineComponent,
  PropType,
  computed,
  watch,
  shallowRef,
  inject,
} from "vue";
import { useI18nNs } from "@/web/i18n";
import UiErrorBox from "@/web/ui/UiErrorBox.vue";
import { createTradeRequest } from "./pathofexile-bulk";
import { getTradeEndpoint } from "./common";
import { AppConfig } from "@/web/Config";
import { ItemFilters } from "../filters/interfaces";
import { ParsedItem } from "@/parser";
import { PriceCheckWidget } from "@/web/overlay/interfaces";
import { artificialSlowdown } from "./artificial-slowdown";
import OnlineFilter from "./OnlineFilter.vue";
import TradeLinks from "./TradeLinks.vue";
import { Host } from "@/web/background/IPC";
import { useBulkApi } from "./bulk-api";

const slowdown = artificialSlowdown(900);

export default defineComponent({
  components: { OnlineFilter, TradeLinks, UiErrorBox },
  props: {
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
  },
  setup(props) {
    const widget = computed(() => AppConfig<PriceCheckWidget>("price-check")!);
    const { error, result, search } = useBulkApi();

    const showBrowser = inject<(url: string) => void>("builtin-browser")!;

    const useExalts = computed(() => widget.value.coreCurrency === "exalted");

    const selectedCurr = shallowRef<"xchgExalted" | "xchgChaos" | "xchgStable">(
      // only does this check on first load, otherwise will use last used currency
      widget.value.coreCurrency === "exalted" ? "xchgExalted" : "xchgChaos",
    );
    const useBulk = computed(() => widget.value.bulkApi);

    watch(
      () => props.item,
      (item, prev) => {
        slowdown.reset(item);

        if (
          item.info.refName !== prev?.info.refName &&
          widget.value.bulkApiHintShow > 0
        ) {
          widget.value.bulkApiHintShow--;
        }
      },
      { immediate: true },
    );

    const selectedResults = computed(() => {
      const arr = Array(8);
      if (!slowdown.isReady.value || !result.value) return arr;

      const listed = result.value[selectedCurr.value].listedLazy.value;
      arr.splice(0, listed.length, ...listed);
      return arr;
    });

    watch(result, () => {
      // TODO: If we start having more than just ex & c, this is not scalable
      const stableTotal = result.value?.xchgStable.listed.value?.total;
      const exaltedTotal = result.value?.xchgExalted.listed.value?.total;
      const chaosTotal = result.value?.xchgChaos.listed.value?.total;

      if (stableTotal == null) {
        selectedCurr.value = useExalts.value ? "xchgExalted" : "xchgChaos";
      } else if (exaltedTotal == null) {
        selectedCurr.value = "xchgStable";
      } else if (chaosTotal == null) {
        selectedCurr.value = "xchgStable";
      } else {
        if (useExalts.value) {
          selectedCurr.value =
            stableTotal > exaltedTotal ? "xchgStable" : "xchgExalted";
        } else {
          selectedCurr.value =
            stableTotal > chaosTotal ? "xchgStable" : "xchgChaos";
        }
      }
    });

    function makeTradeLink(_have?: string[]) {
      const have =
        _have ??
        (selectedCurr.value === "xchgStable"
          ? ["divine"]
          : selectedCurr.value === "xchgExalted"
            ? ["exalted"]
            : ["chaos"]);
      const httpPostBody = createTradeRequest(props.filters, props.item, have);
      const httpGetQuery = { exchange: httpPostBody.query };
      return `https://${getTradeEndpoint()}/trade2/exchange/poe2/${props.filters.trade.league}?q=${JSON.stringify(httpGetQuery)}`;
    }

    const { t } = useI18nNs("trade_result");

    return {
      t,
      error,
      result,
      selectedResults,
      selectedCurr,
      execSearch: () => {
        search(props.item, props.filters);
      },
      showSeller: computed(() => widget.value.showSeller),
      makeTradeLink,
      openTradeLink() {
        if (widget.value.builtinBrowser && Host.isElectron) {
          showBrowser(makeTradeLink(["mirror"]));
        } else {
          window.open(makeTradeLink(["mirror"]));
        }
      },
      useBulk,
      showNotice: computed(() => widget.value.bulkApiHintShow > 0),
    };
  },
});
</script>

<style lang="postcss" module>
.tradeBulkCurrencyIcon {
  width: 1.75rem;
  height: 1.75rem;
  margin: -0.4375rem;
  margin-right: 0.125rem;
  filter: grayscale(1);
}

.tradeTableHeading {
  @apply whitespace-nowrap;
}

.legacyMessage {
  @apply rounded p-2;
  @apply border border-gray-600 bg-gray-700;
  text-wrap-style: balance;
  text-align: center;
}
</style>
