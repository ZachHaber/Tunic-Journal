<script setup lang="ts">
import { ref } from "vue";
import Glyph from "./components/Glyph.vue";
import type { GlyphData } from "./types.ts";
import { getInitialGlyph } from "./utils.ts";
import CreateWord from "./components/CreateWord.vue";
const glyph = ref<GlyphData>(getInitialGlyph());
</script>

<template>
  <VApp>
    <VAppBar>
      <VTextField placeholder="Search" :appendIcon="'mdi-magnify'"></VTextField>
      <CreateWord></CreateWord>
    </VAppBar>
    <VMain>
      <Glyph v-model="glyph" centerLine />
    </VMain>
  </VApp>
</template>
