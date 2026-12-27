<template>
  <!-- <div
    v-if="isDev"
    class="w-1/2 h-5/6 bg-purple-900 grid grid-cols-8 gap-1 p-4"
  >
    <ui-detailed-item-img
      v-for="(item, index) in items"
      :key="index"
      :icon="item.icon"
      :item-width="item.width"
      :item-height="item.height"
      :sockets="item.sockets"
      class="w-fit h-fit"
    />
  </div> -->
  <div v-if="isDev" class="m-48 h-fit w-fit bg-purple-900">
    <single-counter :index="0" :variable="counting" />
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { AutoIncrement, CountingVariable } from "../counter/widget";
import SingleCounter from "../counter/SingleCounter.vue";
export default defineComponent({
  components: {
    SingleCounter,
  },
  props: {
    text: {
      type: String,
      default: "Trade",
    },
  },
  setup() {
    const counting: CountingVariable = {
      id: "0",
      hotkey: null,
      value: 0,
      increment: 0,
      autoIncrement: {
        type: AutoIncrement.AnyZone,
      },
    };
    return { isDev: import.meta.env.DEV, counting };
  },
  // #endregion item editork
});
</script>
