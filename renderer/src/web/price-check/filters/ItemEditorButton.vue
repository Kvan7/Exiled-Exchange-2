<template>
  <div
    class="flex items-center overflow-hidden rounded px-1 hover:bg-gray-700"
    :class="[itemEditorOptions.value === refName ? 'border bg-gray-900' : '']"
    @click="select()"
  >
    <div class="flex h-8 w-8 shrink-0 items-center justify-center">
      <slot>
        <img
          :src="icon === '%NOT_FOUND%' ? '/images/404.png' : icon"
          class="max-h-full max-w-full"
        />
      </slot>
    </div>
    <div class="mb-1 cursor-pointer pl-1">
      <div class="whitespace-nowrap text-left text-gray-600">
        {{ name }}
      </div>
      <div class="whitespace-nowrap text-left">
        {{ displayString }}
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType } from "vue";

export default defineComponent({
  emits: ["update:modelValue"],
  props: {
    icon: {
      type: String,
      default: "/images/404.png",
    },
    name: {
      type: String,
      required: true,
    },
    refName: {
      type: String,
      required: true,
    },
    displayString: {
      type: String,
      default: "",
    },
    itemEditorOptions: {
      type: Object as PropType<{ editing: boolean; value: string }>,
      required: true,
    },
  },
  setup(props) {
    return {
      select() {
        props.itemEditorOptions.value = props.refName;
      },
    };
  },
});
</script>
