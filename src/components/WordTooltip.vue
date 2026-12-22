<script setup lang="ts">
import WordCardDisplay from "./WordCardDisplay.vue";
import type { GlyphWord } from "../types";

const { word } = defineProps<{
  word: GlyphWord;
}>();
</script>
<style lang="css" scoped>
:deep(.tooltip):has(.WordCardDisplay) {
  padding: 0;
}
</style>
<template>
  <VTooltip contentClass="tooltip" :eager="false">
    <template #activator="{ props: attrs }">
      <slot name="activator" :props="attrs" :word></slot>
    </template>
    <WordCardDisplay :word="word" />
  </VTooltip>
</template>
