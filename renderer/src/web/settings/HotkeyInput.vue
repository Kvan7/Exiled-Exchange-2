<template>
  <input
    ref="input"
    @keyup="handleKeyup"
    @keydown.prevent
    @focus="startPadCapture"
    @blur="stopPadCapture"
    :placeholder="modelValue || t('settings.no_key')"
    :class="{ 'placeholder-red-400': !modelValue }"
    class="font-poe rounded bg-gray-900 px-1 text-center"
  />
</template>

<script lang="ts">
import { defineComponent, onBeforeUnmount, PropType, ref } from "vue";
import { useI18n } from "vue-i18n";
import { KeyToCode, hotkeyToString } from "@ipc/KeyToCode";
import { Host } from "@/web/background/IPC";

export default defineComponent({
  emits: ["update:modelValue"],
  props: {
    modelValue: {
      type: String as PropType<string | null>,
      default: null,
    },
    noModKeys: {
      type: Boolean,
      default: false,
    },
    required: {
      type: Boolean,
      default: false,
    },
    noPad: {
      type: Boolean,
      default: false,
    },
    padOnly: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, ctx) {
    const { t } = useI18n();

    const input = ref<HTMLInputElement>();
    let padListener: AbortController | undefined;

    function startPadCapture() {
      // A controller button cannot be combined with the Ctrl/Alt selector.
      if (props.noPad || props.noModKeys || padListener) return;

      padListener = Host.onEvent("MAIN->CLIENT::gamepad-combo", (e) => {
        // B (Circle) alone leaves the field without changing it.
        if (e.shortcut !== "Pad B") {
          ctx.emit("update:modelValue", e.shortcut);
        }
        // Give the buttons back to the controller mouse.
        input.value?.blur();
      });
      Host.sendEvent({
        name: "CLIENT->MAIN::gamepad-capture",
        payload: { active: true },
      });
    }

    function stopPadCapture() {
      if (!padListener) return;

      padListener.abort();
      padListener = undefined;
      Host.sendEvent({
        name: "CLIENT->MAIN::gamepad-capture",
        payload: { active: false },
      });
    }

    onBeforeUnmount(stopPadCapture);

    return {
      t,
      input,
      startPadCapture,
      stopPadCapture,
      handleKeyup(e: KeyboardEvent) {
        e.preventDefault();
        e.stopPropagation();

        if (e.code === "Backspace") {
          if (!props.required) {
            ctx.emit("update:modelValue", null);
          }
          return;
        }
        if (props.padOnly) return;

        let { code, ctrlKey, shiftKey, altKey } = e;

        if (code.startsWith("Key")) {
          code = code.slice("Key".length);
        } else if (code.startsWith("Digit")) {
          code = code.slice("Digit".length);
        } else if (e.key === "Cancel" && code === "Pause") {
          code = "Cancel";
        }

        if ((KeyToCode as Record<string, number>)[code]) {
          code = hotkeyToString([code], ctrlKey, shiftKey, altKey);
          if (code.includes("F12")) return;
          if (props.noModKeys && code.includes("+")) return;
          ctx.emit("update:modelValue", code);
        }
      },
    };
  },
});
</script>
