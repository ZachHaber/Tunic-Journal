<script setup lang="ts">
import type { RouteLocationRaw } from "vue-router";
import type { GlyphWord, Word } from "../../types";
import { displayDef, getColor, getInitialGlyph, type Color } from "../../utils";
import WordCardDisplay from "../WordCardDisplay.vue";
import Glyphs from "./Glyphs.vue";

const {
  translations,
  activeIndex,
  words,
  showPossibleTranslations = false,
  centerline,
  onClickWord,
} = defineProps<{
  translations: (string | undefined)[];
  /**
   * Either the active index or the active hash
   */
  activeIndex?: number | string;
  words: (Word | undefined)[];
  showPossibleTranslations?: boolean;
  centerline: boolean;
  colors: (Color | undefined)[];
  glyphTo?: (word: GlyphWord) => RouteLocationRaw | undefined;
  onClickWord?: (data: { index: number; hash: string; id: number }) => void;
}>();

const emit = defineEmits<{
  (e: "clickWord", data: { index: number; hash: string; id: number }): void;
}>();
function getTranlationText(index: number) {
  const text = translations[index];
  if (!text) return;
  const word = words[index];
  if (!word || word.type === "text") return text;
  const def = word.defs.find((def) => def.def === text);
  if (!def) return text;
  return displayDef(def);
}
function shouldShowPopover(word: GlyphWord): boolean {
  return !!(
    word.defs.length ||
    word.categories.length ||
    word.pages.length ||
    word.context
  );
}
</script>
<style lang="css" scoped>
.error {
  color: var(--red);
}
.phrase {
  display: flex;
  flex-wrap: wrap;
  gap: var(--size-3);
}
.glyphs {
  appearance: unset;
  background-color: unset;
  border: unset;
  padding: 0;
}
.showHover {
  :is(.glyphs, .word-text) {
    cursor: pointer;
    &:hover {
      background-color: var(--surface-2);
    }
  }
}
.word {
  display: flex;
  flex-direction: column;
  &.active {
    outline: 1px solid var(--text-1);
  }
}
.word-text {
  align-content: center;
  font-size: 2em;
  /* font-weight: 400; */
}
.translation {
  display: flex;
  align-content: center;
  justify-content: center;
  min-height: 1lh;
}
:is(.text, .translation) {
  font-family: var(--fancy-font);
}
:deep(.tooltip):has(.WordCardDisplay) {
  padding: 0;
}
</style>
<template>
  <div class="phrase">
    <template v-for="(word, wordIndex) of words" :key="wordIndex">
      <template v-if="!word">
        <VCard
          class="word"
          :class="{
            active: wordIndex === activeIndex,
            showHover: !!onClickWord,
          }"
          ><VCardText class="error">Missing Word!</VCardText></VCard
        >
      </template>
      <template v-else-if="word.type === 'text'">
        <VCard
          class="word"
          :class="{
            active: wordIndex === activeIndex,
            showHover: !!onClickWord,
          }"
        >
          <VCardText
            class="word-text text"
            :class="{
              active: wordIndex === activeIndex,
            }"
            :style="{ color: getColor(word.color) }"
            @click="
              emit('clickWord', { id: word.id, index: wordIndex, hash: '' })
            "
            >{{ word.text }}</VCardText
          >
        </VCard>
      </template>
      <template v-else>
        <VTooltip
          contentClass="tooltip"
          :disabled="!shouldShowPopover(word)"
          :eager="false"
        >
          <WordCardDisplay :word="word" />
          <template #activator="{ props: attrs }">
            <VCard
              v-bind="attrs"
              class="word"
              :class="{
                active: wordIndex === activeIndex || word.hash === activeIndex,
                showHover: !!onClickWord,
              }"
              :to="word?.type === 'glyph' ? glyphTo?.(word) : undefined"
            >
              <VCardText>
                <div class="translation">
                  <span
                    v-if="translations[wordIndex]"
                    class="text glyph-translation"
                    >{{ getTranlationText(wordIndex) }}</span
                  >
                  <span
                    class="text glyph-translation"
                    v-else-if="!showPossibleTranslations"
                  ></span>
                  <template v-else-if="word.defs.length">
                    (<template v-for="(def, index) of word.defs" :key="def.def"
                      ><span class="text glyph-translation">{{
                        displayDef(def)
                      }}</span
                      >{{ index !== word.defs.length - 1 ? "/" : "" }}</template
                    >)
                  </template>
                </div>
                <component
                  :is="onClickWord ? 'button' : 'div'"
                  class="glyphs"
                  :class="{
                    active:
                      wordIndex === activeIndex || word.hash === activeIndex,
                  }"
                  :tabindex="onClickWord ? 0 : undefined"
                  @click="
                    emit('clickWord', {
                      id: word.id,
                      index: wordIndex,
                      hash: word.hash,
                    })
                  "
                >
                  <Glyphs
                    :modelValue="
                      word.glyphs.length ? word.glyphs : [getInitialGlyph()]
                    "
                    :centerline="centerline"
                    readonly
                    :color="getColor(colors[wordIndex] || word.color)"
                  />
                </component>
              </VCardText>
            </VCard>
          </template>
        </VTooltip>
      </template>
    </template>
  </div>
</template>
