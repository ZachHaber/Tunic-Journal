<script setup lang="ts">
import WordCardDisplay from "./WordCardDisplay.vue";
import type { GlyphWord } from "../types";
import { computed } from "vue";
import type { Anchor } from "vuetify";

const { word, disablePointlessPopup = false } = defineProps<{
  word: GlyphWord;
  /**
   * Disable the popup if there isn't any extra information that would be displayed
   */
  disablePointlessPopup?: boolean;
  location?: Anchor;
}>();
const showPopover = computed(() => {
  if (!disablePointlessPopup) return true;
  return !!(
    word.defs.length ||
    word.categories.length ||
    word.pages.length ||
    word.context
  );
});
</script>
<style lang="css" scoped>
:deep(.tooltip):has(.WordCardDisplay) {
  padding: 0;
}
</style>
<template>
  <VTooltip
    contentClass="tooltip"
    :eager="false"
    :disabled="!showPopover"
    :location
  >
    <template #activator="{ props: attrs }">
      <slot name="activator" :props="attrs" :word></slot>
    </template>
    <WordCardDisplay :word="word" />
  </VTooltip>
</template>
