<template>
  <div class="max-w-md p-2">
    <div class="mb-2">
      <div class="mb-1 flex-1">{{ t(":widget_name") }}</div>
      <div class="mb-4">
        <input
          v-model="title"
          class="font-poe mb-1 block w-full rounded bg-gray-900 px-1"
        />
      </div>
    </div>

    <div class="max-w-md p-2">
      <div class="mb-4 flex flex-col gap-y-4">
        <div
          class="flex flex-col gap-y-1"
          v-for="(variable, idx) in variables"
          :key="idx"
        >
          <div class="flex gap-x-2">
            <input
              v-model.trim="variable.id"
              class="font-poe block w-48 rounded bg-gray-900 px-1"
            />
          </div>
          <div class="flex gap-x-2">
            <div class="ml-1">{{ t("settings.chat_cmd_send") }}</div>
            <button @click="removeVariable(idx)" class="ml-auto text-gray-500">
              {{ t("Remove") }}
            </button>
            <hotkey-input v-model="variable.hotkey" class="w-48" />
          </div>
        </div>
      </div>
      <button
        @click="addVariable"
        class="flex items-baseline rounded bg-gray-900 px-2 py-1 leading-none"
      >
        <i class="fas fa-plus mr-1"></i> {{ t("settings.chat_cmd_add") }}
      </button>
    </div>

    <div class="mb-4 min-w-full border-t" />
    <div class="mb-4">{{ t(":enable_read_client_logs") }}</div>
    <div class="mb-2">
      <div class="mb-1 flex-1">{{ t("settings.poe_log_file") }}</div>
      <input
        v-model.trim="clientLog"
        class="block w-full rounded bg-gray-900 px-1 font-sans"
        placeholder="...?/Grinding Gear Games/Path of Exile 2/logs/Client.txt"
      />
    </div>
    <ui-checkbox class="mb-1" v-model="readClientLog">{{
      t("settings.read_client_log")
    }}</ui-checkbox>
    <div class="mb-4 italic text-gray-500">
      {{ t("settings.client_log_explain") }}
    </div>
  </div>
</template>
<script lang="ts">
import { defineComponent, computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import UiCheckbox from "@/web/ui/UiCheckbox.vue";
import { configModelValue, configProp, findWidget } from "../settings/utils";
import { AutoIncrement, CounterWidget } from "./widget";
import HotkeyInput from "@/web/settings/HotkeyInput.vue";
import UiToggle from "@/web/ui/UiToggle.vue";

export default defineComponent({
  name: "counter.name",
  components: { UiCheckbox, HotkeyInput, UiToggle },
  props: configProp(),
  setup(props) {
    const configCounterWidget = computed(() =>
      findWidget<CounterWidget>("counter", props.config)!,
    );

    const { t } = useI18nNs("counter");

    return {
      t,
      readClientLog: configModelValue(() => props.config, "readClientLog"),
      clientLog: configModelValue(() => props.config, "clientLog"),
      title: configModelValue(() => configCounterWidget.value, "wmTitle"),
      variables: configModelValue(() => configCounterWidget.value, "variables"),
      addVariable() {
        configCounterWidget.value.variables.push({
          // default to length
          id: `${configCounterWidget.value.variables.length}`,
          hotkey: null,
          value: 0,
          increment: 1,
          autoIncrement: AutoIncrement.None,
          zone: null,
          clientLogEvent: null,
        });
      },
      removeVariable(idx: number) {
        configCounterWidget.value.variables.splice(idx, 1);
      },
    };
  },
});
</script>
