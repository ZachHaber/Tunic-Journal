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
  display: grid;
  grid-auto-flow: dense;
  grid:
    "prepend mid append" max-content
    "word word word" max-content
    / max-content 1fr max-content;
  /* display: flex; */
  justify-content: center;
  align-items: center;
  &:has(.glyph:only-child) {
    grid:
      "word word" max-content
      / 1fr;
  }
  & > :first-child {
    grid-area: prepend;
  }
  & > :last-child:not(.glyph) {
    grid-area: append;
  }
  & > :deep(.glyph) {
    grid-area: word;
    justify-self: center;
    align-self: center;
  }
}
.defCategory {
  color: var(--text-2);
}
.subHeader {
  margin-block: 0;
}
.definitions {
  opacity: 1;
}
.definition {
  margin-left: var(--size-2);
  color: var(--text-1);
}
strong {
  color: var(--text-1);
}
.details {
  color: var(--text-1);
}
</style>
<template>
  <VCard class="WordCardDisplay">
    <VCardTitle class="title">
      <slot name="title-prepend"></slot>
      <Glyphs
        class="glyph"
        centerline
        :color="getColor(word.color)"
        :modelValue="word.graphemes"
        readonly
        :width="sectionWidth"
      ></Glyphs>
      <slot name="title-append"></slot>
    </VCardTitle>
    <VCardSubtitle v-if="word.defs.length" class="definitions">
      <h4 class="subHeader">Definitions</h4>
      <div class="definition" v-for="def of word.defs">
        <strong>{{ displayDef(def) }}</strong
        ><template v-if="def.category">
          (<code class="defCategory">{{ def.category }}</code
          >)</template
        >
      </div>
    </VCardSubtitle>
    <VCardText class="details">
      <div v-if="word.pages.length">Page(s): {{ word.pages.join(", ") }}</div>
      <div v-if="word.categories.length">
        Categories: {{ word.categories.join(", ") }}
      </div>
      <blockquote v-if="word.context">{{ word.context }}</blockquote>
    </VCardText>
  </VCard>
</template>
