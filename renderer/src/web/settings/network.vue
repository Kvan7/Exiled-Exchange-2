<template>
  <div class="max-w-md p-2">
    <ui-checkbox class="mb-1" v-model="proxy.enabled">{{
      t(":proxy_use")
    }}</ui-checkbox>
    <div class="mb-4 italic text-gray-500">
      {{ t(":proxy_use_hint") }}
    </div>
    <div class="mb-4">
      <div class="mb-1">{{ t(":proxy_protocol") }}</div>
      <select v-model="proxy.protocol" class="w-40 rounded bg-gray-700 p-1">
        <option value="https">HTTPS</option>
        <option value="socks5">SOCKS5</option>
      </select>
    </div>
    <div class="mb-4 flex gap-x-2">
      <div class="grow">
        <div class="mb-1">{{ t(":proxy_host") }}</div>
        <input
          v-model="proxy.host"
          class="w-full rounded bg-gray-900 px-1 font-sans"
          spellcheck="false"
        />
      </div>
      <div>
        <div class="mb-1">{{ t(":proxy_port") }}</div>
        <input
          v-model.number="port"
          type="number"
          min="1"
          max="65535"
          class="w-24 rounded bg-gray-900 px-1 text-center font-sans"
        />
      </div>
    </div>
    <div class="mb-2">
      <div class="mb-1">{{ t(":proxy_username") }}</div>
      <input
        v-model="proxy.username"
        class="w-full rounded bg-gray-900 px-1 font-sans"
        autocomplete="off"
        spellcheck="false"
      />
    </div>
    <div class="mb-1">
      <div class="mb-1">{{ t(":proxy_password") }}</div>
      <input
        v-model="proxy.password"
        type="password"
        class="w-full rounded bg-gray-900 px-1 font-sans"
        autocomplete="off"
      />
    </div>
    <div class="mb-4 italic text-gray-500">
      {{ t(":proxy_auth_hint") }}
    </div>
    <div v-if="proxyError" class="mb-4 rounded bg-red-900 p-2 text-red-200">
      {{ proxyError }}
    </div>
    <div class="mb-4 italic text-gray-500">
      {{ t(":proxy_hint") }}
    </div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent } from "vue";
import { useI18nNs } from "@/web/i18n";
import UiCheckbox from "@/web/ui/UiCheckbox.vue";
import { validateProxyConfig } from "@ipc/proxy";
import { configProp } from "./utils";

export default defineComponent({
  name: "settings.network",
  components: { UiCheckbox },
  props: configProp(),
  setup(props) {
    const { t } = useI18nNs("settings");
    const proxy = computed(() => props.config.proxy);
    const port = computed<number | string>({
      get: () => proxy.value.port ?? "",
      set: (value) => {
        if (value === "") {
          proxy.value.port = null;
          return;
        }
        const parsed = typeof value === "number" ? value : Number(value);
        proxy.value.port = Number.isFinite(parsed) ? parsed : null;
      },
    });

    const proxyError = computed(() => {
      if (!proxy.value.enabled) return null;

      switch (validateProxyConfig(proxy.value)) {
        case null:
          return null;
        case "host_missing":
          return t(":proxy_error_host_missing");
        case "host_invalid":
          return t(":proxy_error_host_invalid");
        case "port_invalid":
          return t(":proxy_error_port_invalid");
        case "invalid_protocol":
          return t(":proxy_error_protocol_invalid");
      }
    });

    return { t, proxy, port, proxyError };
  },
});
</script>
