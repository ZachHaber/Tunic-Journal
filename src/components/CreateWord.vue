<script setup lang="tsx">
import { reactive, ref } from "vue";
import type { Word } from "../types.ts";
import { getInitialGlyph } from "../utils";
import FormWord from "./editors/FormWord.vue";
import Glyph from "./Glyph.vue";

const open = ref(false);
const centerline = ref(true);
const hidePlaceholders = ref(false);
const wordEditIndex = ref(0);
const getInitialWord = (): Word => ({
  glyphs: [],
  defs: [],
  hash: "",
  context: "",
  pages: [],
  categories: [],
});
const words = reactive<Word[]>([getInitialWord()]);

function addWord() {
  words.push(getInitialWord());
  wordEditIndex.value = words.length - 1;
}
function reset() {
  wordEditIndex.value = 0;
  words.splice(0, words.length, getInitialWord());
}
const defInput = ref("");
function addDefinition() {
  const [inputVal, uncertainty] = defInput.value.split(/(?=\?+$)/);
  if (!inputVal.length) return;
  const word = words[wordEditIndex.value];
  const lowerInput = inputVal.toLowerCase();

  const index = word.defs.findIndex(
    (def) => def.def.toLowerCase() === lowerInput,
  );
  if (index === -1) {
    word.defs.push({
      def: inputVal,
      uncertainty: uncertainty?.length ?? 0,
    });
  } else {
    word.defs[index].def = inputVal;
    word.defs[index].uncertainty = uncertainty?.length ?? 0;
  }
  defInput.value = "";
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
  gap: var(--size-3);
  .word {
    cursor: pointer;
    &:where(.active) {
      background-color: var(--surface-2);
    }
    &:hover {
      background-color: var(--surface-3);
    }
  }
}
</style>
<template>
  <VBtn @click="open = true">Create <VIcon>mdi-plus</VIcon></VBtn>
  <VDialog v-model="open">
    <VCard>
      <VCardTitle class="title">
        Create {{ words.length > 1 ? "Phrase" : "Word" }}
        <VSpacer />
        <VBtn @click="reset()">Reset</VBtn>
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
        <div class="word">
          <form @submit.prevent="addDefinition">
            <VTextField
              label="Definition"
              hideDetails
              name="definition"
              v-model="defInput"
            >
              <template #append
                ><VBtn type="submit"><VIcon>mdi-plus</VIcon></VBtn></template
              >
            </VTextField>
          </form>
          <FormWord
            v-model="words[wordEditIndex].glyphs"
            :centerline="centerline"
            :hidePlaceholders="hidePlaceholders"
          />
        </div>
        <br />
        <div class="phrase">
          <template v-for="(word, wordIndex) of words" :key="wordIndex">
            <div class="word" :class="{ active: wordIndex === wordEditIndex }">
              {{
                word.defs
                  .map(
                    (def) => `${def.def}${"".padStart(def.uncertainty, "?")}`,
                  )
                  .join("/")
              }}
              <!-- For some reason, the svgs don't re-render properly when the stroke-width changes via css-->
              <div class="glyphs" @click="wordEditIndex = wordIndex">
                <Glyph
                  :key="`${glyphIndex}${word.glyphs.length}`"
                  v-for="(glyph, glyphIndex) of word.glyphs"
                  :modelValue="glyph"
                  :centerLine="centerline"
                  readonly
                />
                <Glyph
                  v-if="!word.glyphs.length"
                  :modelValue="getInitialGlyph()"
                  readonly
                  :centerLine="centerline"
                />
              </div>
            </div>
          </template>
        </div>
      </VCardText>
    </VCard>
  </VDialog>
</template>
