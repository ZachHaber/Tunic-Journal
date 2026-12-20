<script setup lang="ts">
import type { GlyphWord } from "../types";
import { displayDef, getColor } from "../utils";
import Glyphs from "./editors/Glyphs.vue";

const { word, sectionWidth = 50 } = defineProps<{
  word: GlyphWord;
  sectionWidth?: number;
}>();
</script>
<style lang="css" scoped>
.title {
  display: flex;
  justify-content: center;
  align-items: center;
}
.defCategory {
  color: var(--text-2);
}
.subHeader {
  margin-block: 0;
}
.definition {
  margin-left: var(--size-2);
}
</style>
<template>
  <VCard class="WordCardDisplay">
    <VCardTitle class="title">
      <Glyphs
        centerLine
        :color="getColor(word.color)"
        :modelValue="word.glyphs"
        readonly
        :width="sectionWidth"
      ></Glyphs>
      <slot name="title-append"></slot>
    </VCardTitle>
    <VCardSubtitle v-if="word.defs.length">
      <h4 class="subHeader">Definitions</h4>
      <div class="definition" v-for="def of word.defs">
        <strong>{{ displayDef(def) }}</strong
        ><template v-if="def.category">
          (<code class="defCategory">{{ def.category }}</code
          >)</template
        >
      </div>
    </VCardSubtitle>
    <VCardText>
      <div v-if="word.pages.length">Page(s): {{ word.pages.join(", ") }}</div>
      <div v-if="word.categories.length">
        Categories: {{ word.categories.join(", ") }}
      </div>
      <blockquote v-if="word.context">{{ word.context }}</blockquote>
    </VCardText>
  </VCard>
</template>
