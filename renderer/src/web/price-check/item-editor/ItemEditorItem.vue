<template>
  <div
    class="flex cursor-pointer items-center overflow-hidden rounded px-1 hover:bg-gray-700"
    :class="[selected ? 'border bg-gray-900' : '']"
  >
    <div class="flex h-8 w-8 shrink-0 items-center justify-center">
      <slot>
        <img
          :src="item.icon === '%NOT_FOUND%' ? '/images/404.png' : item.icon"
          class="max-h-full max-w-full"
        />
      </slot>
    </div>
    <div class="mb-1 pl-1">
      <div class="whitespace-nowrap text-left text-gray-500">
        {{ item.name }}
      </div>
      <div class="whitespace-pre-line text-wrap break-words text-left">
        {{ item.displayString }}
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { EditorItem } from "@/parser/ParsedItem";
import { defineComponent, PropType } from "vue";

export default defineComponent({
  emits: ["update:modelValue"],
  props: {
    item: {
      type: Object as PropType<EditorItem>,
      required: true,
    },
    selected: {
      type: Boolean,
      default: false,
    },
  },
});
</script>
