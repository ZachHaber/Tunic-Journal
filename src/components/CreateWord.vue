<script setup lang="tsx">
import { reactive, ref } from "vue";
import {
  getInitialGlyph,
  glyphIsEmpty,
  hashWord,
  isSideEqual,
  setGlyphSideEqual,
} from "../utils";
import Glyph from "./Glyph.vue";
import type { GlyphData, Word } from "../types.ts";

const open = ref(false);
const centerline = ref(true);
const hidePlaceholders = ref(false);
const wordEditIndex = ref(0);
const words = reactive<Word[]>([
  { glyphs: [getInitialGlyph()], defs: [], hash: "", context: "" },
]);
function updateGlyph(wordIndex: number, glyphIndex: number, glyph: GlyphData) {
  const word = words[wordIndex];
  const oldGlyph = word.glyphs[glyphIndex];
  const leftGlyph = word.glyphs[glyphIndex - 1];
  let leftGlyphChanged = false;
  if (leftGlyph && !isSideEqual(glyph, "left", oldGlyph, "left")) {
    let leftGlyphChanged = true;
    word.glyphs[glyphIndex - 1] = setGlyphSideEqual(
      leftGlyph,
      "right",
      glyph,
      "left",
    );
  }
  if (glyphIndex === word.glyphs.length - 1) {
    if (!glyphIsEmpty(glyph, leftGlyph ? ["left"] : undefined)) {
      word.glyphs.push(getInitialGlyph());
    }
  } else if (glyphIndex === word.glyphs.length - 2) {
    if (glyphIsEmpty(glyph, ["left"])) {
      // This is being updated to be empty!
      const nextGlyph = word.glyphs.at(-1);
      if (nextGlyph && glyphIsEmpty(nextGlyph, ["left"])) {
        // Remove the glyph being edited - it's not relevant now!
        word.glyphs.splice(-1, 1);
      }
    }
  }

  const rightGlyph = word.glyphs[glyphIndex + 1];
  if (rightGlyph && !isSideEqual(glyph, "right", oldGlyph, "right")) {
    word.glyphs[glyphIndex + 1] = setGlyphSideEqual(
      rightGlyph,
      "left",
      glyph,
      "right",
    );
  }
  word.glyphs[glyphIndex] = glyph;
  word.hash = hashWord(word, true);
}
function addWord() {
  words.push({ defs: [], glyphs: [getInitialGlyph()], hash: "", context: "" });
}
</script>
<style scoped>
.title {
  display: flex;
  align-items: center;
}
.word {
  display: flex;
  flex-direction: column;
}
.glyphs {
  display: flex;
}
.phrase {
  display: flex;
  flex-wrap: wrap;
  gap: var(--size-2);
}
</style>
<template>
  <VBtn @click="open = true">Create <VIcon>mdi-plus</VIcon></VBtn>
  <VDialog v-model="open">
    <VCard>
      <VCardTitle class="title">
        Create {{ words.length > 1 ? "Phrase" : "Word" }}
        <VSpacer />
        <VBtn variant="text" icon density="comfortable" @click="open = false"
          ><VIcon>mdi-close</VIcon></VBtn
        >
      </VCardTitle>
      <VCardText>
        <VCheckbox label="Show Centerline" v-model="centerline"></VCheckbox>
        <VCheckbox
          label="Show as Completed"
          v-model="hidePlaceholders"
        ></VCheckbox>
        <VBtn @click="addWord()" variant="tonal" theme="secondary"
          >Add Word</VBtn
        >
        <div class="phrase">
          <template v-for="(word, wordIndex) of words" :key="wordIndex">
            <div class="word">
              {{ word.defs }}
              <!-- For some reason, the svgs don't re-render properly when the stroke-width changes via css-->
              <div class="glyphs">
                <Glyph
                  :key="`${glyphIndex}${word.glyphs.length}`"
                  v-for="(glyph, glyphIndex) of word.glyphs"
                  :modelValue="glyph"
                  @update:modelValue="
                    updateGlyph(wordIndex, glyphIndex, $event)
                  "
                  :centerLine="centerline"
                  :hidePlaceholders="hidePlaceholders"
                  readonly
                ></Glyph>
              </div>
            </div>
          </template>
        </div>

        <template v-for="(word, wordIndex) of words" :key="wordIndex">
          <div class="word">
            <VTextField label="Definition"></VTextField>
            <!-- For some reason, the svgs don't re-render properly when the stroke-width changes via css-->
            <div class="glyphs">
              <Glyph
                :key="`${glyphIndex}${word.glyphs.length}`"
                v-for="(glyph, glyphIndex) of word.glyphs"
                :modelValue="glyph"
                @update:modelValue="updateGlyph(wordIndex, glyphIndex, $event)"
                :centerLine="centerline"
                :hidePlaceholders="hidePlaceholders"
              ></Glyph>
            </div>
          </div>
        </template>
      </VCardText>
    </VCard>
  </VDialog>
</template>
