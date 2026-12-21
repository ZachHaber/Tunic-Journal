<script setup lang="tsx">
import { computed } from "vue";
import Glyphs from "./editors/Glyphs.vue";
import { invertWordHash, toRouteLocation } from "../utils";
import type { RouteLocationRaw } from "vue-router";

const { title = "Journal", logoTo = "/" } = defineProps<{
  title?: string;
  logoTo?: RouteLocationRaw;
}>();

const titleGlyph = computed(() => {
  const wordHash =
    "g=t-tri:brtl|l:b|m:tb/b-tri:blbrtl|l:t|m:tb+g=t-tri:br|m:tb/b-tri:tr+g=t-tri:br|m:tb/b-tri:blbr|m:tb+g=t-tri:blbr\
/b-m:tb+g=t-m:b|r:tb/b-x:br|m:t|r:tb+g=t-l:tb|m:b|r:tb/b-x:blbrtr|l:tb|m:t+g=t-x:br|l:tb/b-x:bltr+g=t-r:tb/b-x:tltr+g=t-l:tb/b-x:tl";
  return invertWordHash(wordHash);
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
          centerLine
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
