<template>
  <Widget :config="config" :inline-edit="false" move-handles="corners">
    <div class="min-h-8 min-w-32 overflow-y-auto p-2" :class="$style.container">
      <div v-for="(variable, idx) in config.variables">
        {{ variable.id }}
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

export default defineComponent({
  widget: {
    type: "counter",
    instances: "multi",
    trNameKey: "counter.name",
  } satisfies WidgetSpec,
  components: { Widget },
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

    const { t } = useI18nNs("counter");

    return {
      t,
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
</style>
