<script setup lang="ts">
import { ref } from "vue";
import CreateWord from "./components/CreateWord.vue";
import type { GlyphData } from "./types.ts";
import { getInitialGlyph } from "./utils.ts";
const glyph = ref<GlyphData>(getInitialGlyph());
</script>

<template>
  <VApp>
    <VAppBar>
      <VTextField placeholder="Search" :appendIcon="'mdi-magnify'"></VTextField>
      <CreateWord></CreateWord>
    </VAppBar>
    <VMain> </VMain>
  </VApp>
</template>
