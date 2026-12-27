<template>
  <div class="mb-1 flex flex-row gap-1">
    <div class="ml-1">{{ `${index}.` }}</div>

    <div class="flex flex-col gap-y-1 border-l pl-1">
      <div class="flex gap-x-2">
        <div>
          {{ t(":display_name") }}
        </div>
        <input
          v-model.trim="variable.id"
          class="font-poe block rounded bg-gray-900 px-1"
        />
        <button
          @click="$emit('remove-variable', index)"
          class="ml-auto text-gray-500"
        >
          {{ t(":remove") }}
        </button>
      </div>
      <div class="flex gap-x-2">
        <div class="ml-1">{{ t(":inc_by") }}</div>
        <input
          class="w-16 bg-gray-900 px-1"
          step="any"
          type="number"
          v-model.number="variable.increment"
        />

        <hotkey-input v-model="variable.hotkey" class="w-48" />
      </div>
      <div class="flex gap-x-2">
        <div class="ml-1 w-8">{{ t(":auto_inc") }}</div>
        <select
          v-model="variable.autoIncrement.type"
          class="w-28 rounded bg-gray-700 p-1"
        >
          <option v-for="n in AutoIncrement" :value="n">
            {{ n ? t(`:auto_by.${n}`) : t(":auto_by.off") }}
          </option>
        </select>
        <input
          v-if="variable.autoIncrement.type === 'specific_zone'"
          v-model.trim="variable.autoIncrement.zone"
          class="font-poe block grow rounded bg-gray-900 px-1"
          :title="t(':wildcards_hint')"
        />
        <input
          v-else-if="variable.autoIncrement.type === 'client_log_event'"
          v-model.trim="variable.autoIncrement.logEvent"
          class="font-poe block grow rounded bg-gray-900 px-1"
          :title="t(':wildcards_hint')"
        />
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType } from "vue";
import { useI18nNs } from "../i18n";
import { AutoIncrement, CountingVariable } from "./widget";
import HotkeyInput from "../settings/HotkeyInput.vue";

export default defineComponent({
  props: {
    variable: {
      type: Object as PropType<CountingVariable>,
      required: true,
    },
    index: {
      type: Number,
      required: true,
    },
  },
  emits: ["remove-variable"],
  components: { HotkeyInput },
  setup() {
    const { t } = useI18nNs("counter");
    const incOptions = Object.values(AutoIncrement);
    return {
      t,
      AutoIncrement: incOptions,
    };
  },
});
</script>
