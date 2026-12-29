<template>
  <Widget :config="config" :inline-edit="false" move-handles="corners">
    <div
      class="widget-default-style flex min-h-0 min-w-28 flex-col overflow-y-auto p-1"
    >
      <div class="flex items-center justify-between gap-4 p-1 text-gray-100">
        <span class="truncate">{{ config.wmTitle || "Untitled" }}</span>
        <ui-toggle v-model="config.pauseAutoIncrements">{{
          t(":auto")
        }}</ui-toggle>
      </div>
      <div class="flex min-h-0 flex-col gap-y-1 overflow-y-auto">
        <div
          v-for="(entry, idx) in config.variables"
          :key="idx"
          :class="[
            $style.counterRow,
            entry.autoIncrement.type ? $style.autoIncrement : '',
          ]"
        >
          <div>{{ entry.id }}</div>
          <div class="ml-1 flex gap-x-px">
            <button
              class="rounded-l bg-gray-800 px-1"
              @click="() => inc(idx, -1)"
            >
              <i class="fas fa-minus" />
            </button>
            <input
              :class="$style['inputValue']"
              :step="entry.increment"
              type="number"
              v-model.number="entry.value"
              @focus="inputFocus($event)"
              @mousewheel.stop
            />
            <button
              class="rounded-r bg-gray-800 px-1"
              @click="() => inc(idx, +1)"
            >
              <i class="fas fa-plus" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </Widget>
</template>

<script lang="ts">
import { defineComponent, inject, PropType } from "vue";

import Widget from "../overlay/Widget.vue";
import { WidgetManager, WidgetSpec } from "@/web/overlay/interfaces";
import { CounterWidget } from "./widget";
import { useI18nNs } from "@/web/i18n";
import UiToggle from "../ui/UiToggle.vue";

export default defineComponent({
  widget: {
    type: "counter",
    instances: "multi",
    trNameKey: "counter.name",
  } satisfies WidgetSpec,
  components: { Widget, UiToggle },
  props: {
    config: {
      type: Object as PropType<CounterWidget>,
      required: true,
    },
  },
  setup(props) {
    const wm = inject<WidgetManager>("wm")!;

    if (props.config.wmFlags[0] === "uninitialized") {
      const config = props.config;
      config.anchor = {
        pos: "tr",
        x: Math.random() * (95 - 90) + 90,
        y: Math.random() * (8 - 5) + 5,
      };
      config.wmTitle = "Counter";
      config.wmFlags = ["invisible-on-blur"];
      config.formattableText = "";
      config.txtPath = "";
      config.variables = [];
      config.pauseAutoIncrements = false;

      wm.show(config.wmId);
    }

    function inputFocus(e: FocusEvent) {
      const target = e.target as HTMLInputElement;

      target.select();
    }

    // const { zoneName, zoneSeed } = useClientLog();

    const { t } = useI18nNs("counter");

    return {
      t,
      inputFocus,
      inc(index: number, sign: number) {
        const entry = props.config.variables[index];
        entry.value += entry.increment * sign;
      },
    };
  },
});
</script>

<style lang="postcss" module>
.container {
  @apply flex flex-row;
  @apply items-center justify-between;
  @apply px-2;

  @apply rounded;
  @apply bg-gray-800;
  @apply border-4 border-gray-900;
  box-shadow:
    0 1px 3px 0 rgba(0, 0, 0, 0.75),
    0 1px 2px 0 rgba(0, 0, 0, 0.75);
}

.counterRow {
  @apply flex items-baseline justify-between px-2 py-1;
  @apply bg-gray-700 text-gray-100;
  @apply rounded;
  @apply max-w-md;
  @apply overflow-hidden text-ellipsis text-nowrap text-left;
  @apply last:border-b-0;
}

.autoIncrement {
  @apply border border-gray-200;
}

.inputValue {
  @apply bg-gray-900;
  @apply text-gray-300;
  @apply text-center;
  @apply w-10;
  @apply px-1;
  @apply border border-transparent;

  &:focus {
    @apply border-gray-500;
    cursor: none;
  }
}
</style>
