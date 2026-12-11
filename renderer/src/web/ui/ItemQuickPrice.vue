<template>
  <div class="flex items-center gap-x-1">
    <slot name="item">
      <div
        v-if="showImg"
        class="flex shrink-0 items-center justify-center"
        :class="imgSize"
      >
        <ui-item-img :icon="itemImg" overflow-hidden />
      </div>
    </slot>
    <i
      v-if="showArrow"
      class="fas fa-arrow-right px-1 text-sm text-gray-600"
    ></i>
    <div class="overflow-hidden whitespace-nowrap">
      <span v-if="approx && !isRange" class="font-sans text-gray-600">~ </span>
      <span :class="{ [$style.golden]: isValuable, 'px-1': minText === '?' }">{{
        minText
      }}</span>
      <span v-if="isRange" class="font-sans text-gray-600"> ~ </span>
      <span v-if="isRange" :class="{ [$style.golden]: isValuable }">{{
        maxText
      }}</span>
      <span
        v-if="!currencyText"
        class="font-sans"
        :class="{ [$style.golden]: isValuable }"
      >
        ×</span
      >
      <span v-else-if="price" :class="{ [$style.golden]: isValuable }"
        >&nbsp;{{ price.currency }}</span
      >
    </div>
    <div
      class="flex h-8 w-8 shrink-0 items-center justify-center"
      v-if="!currencyText"
    >
      <img
        v-if="price?.currency === 'div'"
        src="/images/divine.png"
        class="max-h-full max-w-full"
      />
      <img
        v-else-if="price?.currency === 'chaos'"
        src="/images/chaos.png"
        class="max-h-full max-w-full"
      />
      <img
        v-else-if="price?.currency === 'annul'"
        src="/images/annul.png"
        class="max-h-full max-w-full"
      />
      <img v-else src="/images/exa.png" class="max-h-full max-w-full" />
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, computed, PropType } from "vue";
import { displayRounding } from "../background/Prices";
import { ITEM_BY_REF, BaseType } from "@/assets/data";
import UiItemImg from "./UiItemImg.vue";

export default defineComponent({
  components: {
    UiItemImg,
  },
  props: {
    price: {
      type: Object as PropType<{
        min: number;
        max: number;
        currency: string;
      }>,
      default: undefined,
    },
    approx: {
      type: Boolean,
      default: false,
    },
    fraction: {
      type: Boolean,
      default: false,
    },
    itemImg: {
      type: String,
      default: "/images/wisdom.png",
    },
    currencyText: {
      type: Boolean,
      default: false,
    },
    itemBase: {
      type: Object as PropType<BaseType>,
      default: undefined,
    },
    showImg: {
      type: Boolean,
      default: true,
    },
    showArrow: {
      type: Boolean,
      default: true,
    },
  },
  setup(props) {
    const minText = computed(() =>
      props.price ? displayRounding(props.price.min, props.fraction) : "?",
    );
    const maxText = computed(() =>
      props.price ? displayRounding(props.price.max, props.fraction) : "?",
    );

    const imgSize = computed(() => {
      if (!props.itemBase) return "w-8 h-8";

      const base = props.itemBase.unique
        ? ITEM_BY_REF("ITEM", props.itemBase.unique.base)![0]
        : props.itemBase;

      const width = base.w ?? 1;
      const height = base.h ?? 1;

      if (height > 1) {
        return "w-8 h-10 -my-1";
      } else if (width > 1) {
        return "w-12 h-8";
      } else {
        return "w-8 h-8";
      }
    });

    return {
      minText,
      maxText,
      imgSize,
      isRange: computed(() => {
        return minText.value !== maxText.value;
      }),
      isValuable: computed(() => {
        return props.price?.currency === "div";
      }),
    };
  },
});
</script>

<style module>
.golden {
  color: #e4c29a;
}
</style>
