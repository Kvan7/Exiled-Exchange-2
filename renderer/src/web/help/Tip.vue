<template>
  <div class="mt-auto w-full border border-dashed p-2">
    <div class="mb-2 border-b text-lg font-bold">
      {{ t("settings.tip_number_header", [tipNumber]) }}
    </div>
    <div>{{ tipText }}</div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent } from "vue";
import { useI18n } from "vue-i18n";
import { randomTip } from "./tips";

export default defineComponent({
  name: "help.tip",
  props: {
    selected: {
      type: Number,
    },
  },

  setup(props) {
    const { t } = useI18n();
    const tipNumber = computed(() => props.selected ?? randomTip());

    return {
      t,
      tipNumber,
      tipText: computed(() => t(`tips.tip_${tipNumber.value}`)),
    };
  },
});
</script>
