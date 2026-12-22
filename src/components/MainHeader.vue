<script setup lang="tsx">
import { computed } from "vue";
import type { RouteLocationRaw } from "vue-router";
import { invertHashGraphemes, toRouteLocation } from "../utils";
import Glyphs from "./editors/Glyphs.vue";

const { title = "Journal", logoTo = "/" } = defineProps<{
  title?: string;
  logoTo?: RouteLocationRaw;
}>();

const titleGlyph = computed(() => {
  const wordHash =
    "0111001010110011-|1100010011000100-|0011000000000000-|1100010000001000-|0011000000110001-|1100010011000100-|0000000100110000-|\
0000010011000000-|0001000000100000-|0111000010110001-|1101000011100100-|0111000010000011-|1100000000000100-|0000000100000010-|\
0000000000001000-|0011000000000010-|1100000000001000-|0000000000000000-";
  return invertHashGraphemes(wordHash);
});
</script>
<style lang="css" scoped>
.logo {
  display: flex;
  align-items: center;
  text-decoration: none;
  width: fit-content;
  gap: var(--size-2);
  color: var(--text-1);
  font-family: var(--fancy-font);
}
</style>
<template>
  <VAppBar theme="dark">
    <template #title>
      <RouterLink :to="logoTo" class="logo">
        <Glyphs
          :modelValue="titleGlyph"
          centerline
          :width="22"
          readonly
          :text="`TUNIC ${title}`"
      /></RouterLink>
    </template>
    <VTextField placeholder="Search" :appendIcon="'mdi-magnify'"></VTextField>
    <slot name="actions"
      ><VBtn :to="toRouteLocation('/create')"
        >Create <VIcon>mdi-plus</VIcon></VBtn
      ></slot
    >
  </VAppBar>
</template>
