<template>
  <div class="max-w-md p-2">
    <div class="mb-4">
      <div class="mb-1 flex-1">{{ t(":language") }}</div>
      <select v-model="language" class="w-24 rounded bg-gray-700 p-1">
        <option value="en">English</option>
        <option value="ru">Русский</option>
        <option value="cmn-Hant">正體中文</option>
        <option value="ko">한국어</option>
        <option value="ja">日本語</option>
        <option value="de">Deutsch</option>
        <option value="es">Español</option>
        <option value="pt">Português (Brasil)</option>
        <option value="fr">Français</option>
        <option value="th">ภาษา</option>
      </select>
    </div>
    <div class="mb-4" v-if="language !== 'en'">
      <div class="mb-1 flex-1">{{ t(":preferred_trade_site") }}</div>
      <select v-model="preferredTradeSite" class="w-24 rounded bg-gray-700 p-1">
        <option value="default">{{ tradeUrl }}</option>
        <option value="www">www.pathofexile2.com</option>
      </select>
    </div>
    <div class="mb-4" v-if="language === 'cmn-Hant'">
      <div class="mb-1 flex-1">{{ t("realm") }}</div>
      <div class="flex gap-x-4">
        <ui-radio v-model="realm" value="pc-ggg">{{
          t("realm_intl")
        }}</ui-radio>
        <ui-radio v-model="realm" value="pc-garena">{{
          t("Hotcool")
        }}</ui-radio>
      </div>
    </div>
    <div class="mb-4">
      <div class="mb-1 flex-1">{{ t(":font_size") }}</div>
      <div class="flex gap-1">
        <input
          v-model.number="fontSize"
          class="font-poe block w-16 rounded bg-gray-900 px-1 text-center"
        />
        <span>px</span>
      </div>
    </div>
    <ui-checkbox class="mb-4" v-model="restoreClipboard">{{
      t(":restore_clipboard")
    }}</ui-checkbox>
    <div class="mb-2">
      <div class="mb-1 flex-1">{{ t(":poe_log_file") }}</div>
      <input
        v-model.trim="clientLog"
        class="block w-full rounded bg-gray-900 px-1 font-sans"
        placeholder="...?/Grinding Gear Games/Path of Exile 2/logs/Client.txt"
      />
    </div>
    <div class="mb-4">
      <div class="mb-1 flex-1">{{ t(":poe_cfg_file") }}</div>
      <input
        v-model.trim="gameConfig"
        class="block w-full rounded bg-gray-900 px-1 font-sans"
        placeholder="...?/My Games/Path of Exile 2/poe2_production_Config.ini"
      />
    </div>
    <hr class="mx-8 mb-4 border-gray-700" />
    <div class="mb-2">
      <div class="mb-1">{{ t(":overlay_bg") }}</div>
      <div class="flex items-baseline gap-4">
        <input
          v-model="overlayBackground"
          class="font-poe block w-48 rounded bg-gray-900 px-1 text-center"
        />
        <ui-radio v-model="overlayBackground" value="rgba(255, 255, 255, 0)">{{
          t(":overlay_bg_none")
        }}</ui-radio>
      </div>
    </div>
    <ui-checkbox
      class="mb-2"
      v-if="overlayBackground !== 'rgba(255, 255, 255, 0)'"
      v-model="overlayBackgroundClose"
      >{{ t(":overlay_bg_focus_game") }}</ui-checkbox
    >
    <ui-checkbox class="mb-4" v-model="showAttachNotification">{{
      t(":show_overlay_ready")
    }}</ui-checkbox>
    <ui-checkbox class="mb-4" v-model="overlayAlwaysClose">{{
      t(":overlay_always_close")
    }}</ui-checkbox>
    <ui-checkbox class="mb-1" v-model="hideOverlayOnBlur">{{
      t(":hide_overlay_on_blur")
    }}</ui-checkbox>
    <div class="mb-4 italic text-gray-500">
      {{ t(":hide_overlay_on_blur_hint") }}
    </div>
    <div class="mb-4">
      <div class="mb-1 flex-1">
        {{ t(":window_title") }}
        <span class="rounded bg-gray-200 px-1 text-gray-900">{{
          t("Restart required")
        }}</span>
      </div>
      <input
        v-model="windowTitle"
        class="font-poe mb-1 block w-full rounded bg-gray-900 px-1"
      />
    </div>
    <ui-checkbox class="mb-1" v-model="readClientLog">{{
      t(":read_client_log")
    }}</ui-checkbox>
    <div class="mb-4 italic text-gray-500">
      {{ t(":client_log_explain") }}
    </div>
    <div class="mb-4" :class="{ 'rounded bg-slate-800 p-2': enableAlphas }">
      <ui-checkbox class="mb-4" v-model="enableAlphas">{{
        t(":enable_alphas")
      }}</ui-checkbox>
      <ui-checkbox v-model="libraryAlpha" v-if="enableAlphas">{{
        t(":alpha_library")
      }}</ui-checkbox>
      <ui-checkbox v-model="betaCoeAlpha" v-if="enableAlphas">{{
        t(":alpha_beta_coe")
      }}</ui-checkbox>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed, ref, watch } from "vue";
import { useI18nNs } from "@/web/i18n";
import UiRadio from "@/web/ui/UiRadio.vue";
import UiCheckbox from "@/web/ui/UiCheckbox.vue";
import { configModelValue, configProp } from "./utils";
import { AppConfig } from "@/web/Config";

export default defineComponent({
  name: "settings.general",
  components: { UiRadio, UiCheckbox },
  props: configProp(),
  setup(props) {
    const { t } = useI18nNs("settings");
    const libraryAlpha = ref(
      AppConfig().enableAlphas && AppConfig().alphas.includes("library"),
    );
    watch(
      libraryAlpha,
      (value) => {
        if (value) {
          props.config.alphas.push("library");
        } else {
          props.config.alphas = props.config.alphas.filter(
            (alpha) => alpha !== "library",
          );
        }
      },
      { immediate: true },
    );

    const betaCoeAlpha = ref(
      AppConfig().enableAlphas && AppConfig().alphas.includes("beta-coe"),
    );
    watch(
      betaCoeAlpha,
      (value) => {
        if (value) {
          props.config.alphas.push("beta-coe");
        } else {
          props.config.alphas = props.config.alphas.filter(
            (alpha) => alpha !== "beta-coe",
          );
        }
      },
      { immediate: true },
    );

    return {
      t,
      fontSize: configModelValue(() => props.config, "fontSize"),
      overlayBackgroundClose: configModelValue(
        () => props.config,
        "overlayBackgroundClose",
      ),
      overlayBackground: configModelValue(
        () => props.config,
        "overlayBackground",
      ),
      clientLog: configModelValue(() => props.config, "clientLog"),
      gameConfig: configModelValue(() => props.config, "gameConfig"),
      language: computed<typeof props.config.language>({
        get() {
          return props.config.language;
        },
        set(value) {
          props.config.language = value;
          AppConfig().language = value;
          if (value !== "cmn-Hant") {
            props.config.realm = "pc-ggg";
          }
        },
      }),
      tradeUrl: computed(() => {
        switch (props.config.language) {
          case "en":
            return "www.pathofexile2.com";
          case "ru":
            return "ru.pathofexile2.com";
          case "cmn-Hant":
            return props.config.realm === "pc-garena"
              ? "pathofexile2.tw"
              : "www.pathofexile2.com";
          case "ko":
            return "poe2.kakaogames.com";
          case "ja":
            return "jp.pathofexile2.com";
          case "de":
            return "de.pathofexile2.com";
          case "es":
            return "es.pathofexile2.com";
          case "pt":
            return "br.pathofexile2.com";
          case "fr":
            return "fr.pathofexile2.com";
          case "th":
            return "th.pathofexile2.com";
        }
      }),
      preferredTradeSite: computed<typeof props.config.preferredTradeSite>({
        get() {
          return props.config.preferredTradeSite;
        },
        set(value) {
          props.config.preferredTradeSite = value;
          AppConfig().preferredTradeSite = value;
        },
      }),

      realm: configModelValue(() => props.config, "realm"),
      restoreClipboard: configModelValue(
        () => props.config,
        "restoreClipboard",
      ),
      showAttachNotification: configModelValue(
        () => props.config,
        "showAttachNotification",
      ),
      overlayAlwaysClose: configModelValue(
        () => props.config,
        "overlayAlwaysClose",
      ),
      hideOverlayOnBlur: configModelValue(
        () => props.config,
        "hideOverlayOnBlur",
      ),
      windowTitle: configModelValue(() => props.config, "windowTitle"),
      enableAlphas: configModelValue(() => props.config, "enableAlphas"),
      readClientLog: configModelValue(() => props.config, "readClientLog"),
      libraryAlpha,
      betaCoeAlpha,
    };
  },
});
</script>
