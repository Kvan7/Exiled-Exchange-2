<template>
  <div class="mb-2 rounded border-2 border-gray-700">
    <div
      class="flex cursor-pointer flex-row gap-1 bg-gray-700 p-2"
      @click="open = !open"
      :class="{
        'mb-2': open,
      }"
    >
      <i
        class="fas self-center"
        :class="{
          'fa-chevron-up': open,
          'fa-chevron-down': !open,
        }"
      />
      <div>{{ title }}</div>
    </div>
    <template v-if="open">
      <slot />
    </template>
  </div>
</template>

<script lang="ts">
import { defineComponent, shallowRef } from "vue";

export default defineComponent({
  name: "UiCollapsable",
  props: {
    title: {
      type: String,
      required: true,
    },
    startOpen: {
      type: Boolean,
      default: false,
    },
  },
  setup(props) {
    const open = shallowRef(props.startOpen);
    return { open };
  },
});
</script>
