<script setup lang="ts">
import { computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import DisplayPhrase from "../../components/editors/DisplayPhrase.vue";
import MainHeader from "../../components/MainHeader.vue";
import WordCardDisplay from "../../components/WordCardDisplay.vue";
import { db } from "../../db.ts";
import { toast } from "../../helpers.ts";
import { useLiveQuery } from "../../queries/dexieVue.ts";
import type { GlyphWord, Word } from "../../types.ts";
import { filterMap, zIgnore } from "../../utils.ts";

definePage({
  name: "View Word",
  params: {
    path: {
      id: "int",
    },
  },
});
const route = useRoute("View Word");
const router = useRouter();

const { data: word, isLoading } = useLiveQuery({
  args() {
    return route.params.id;
  },
  query(args) {
    return db.words.get(args, (r) => r as GlyphWord);
  },
});
const { data: phrases } = useLiveQuery({
  enabled: computed(() => !!word.value),
  args: () => word.value?.hash,
  query: async (hash) => {
    // if (!hash) return { phrases: [], wordsById: new Map<number, Word>() };
    if (!hash) return [];
    const phrases = await db.phrases.where("wordHashes").equals(hash).toArray();
    const wordIds = new Set<number>();
    for (const phrase of phrases) {
      for (const wordId of phrase.wordIds) {
        wordIds.add(wordId);
      }
    }
    const words = await db.words.bulkGet(Array.from(wordIds));
    const wordsById = new Map(
      filterMap(words, (word) => (word ? [word.id, word] : zIgnore)),
    );
    return phrases.map((phrase) => {
      const words = phrase.wordIds.map((wordId) => wordsById.get(wordId));
      return {
        ...phrase,
        words,
      };
    });
  },
  // defaultValue: { phrases: [] as Phrase[], wordsById: new Map<number, Word>() },
  defaultValue: [],
});
// const phrases = computed(() => phraseData.value.phrases);
// const phrases = computed(() => phraseData.value.phrases);
// const wordsById = computed(() => phraseData.value.wordsById);
watch([word, isLoading], ([word, isLoading]) => {
  if (!isLoading && !word) {
    toast.error(`Word ${route.params.id} not found!`);
    router.replace({ name: "Journal", params: { type: "words" } });
  } else if ((word as Word)?.type === "text") {
    toast.error(`Word ${route.params.id} not a glyph!`);
    router.replace({ name: "Journal", params: { type: "words" } });
  }
});
</script>
<style lang="css" scoped>
.wordCard {
  overflow: unset;
  & > :deep(.title) {
    z-index: 1;
    position: sticky;
    top: var(--header-height);
    font-family: var(--fancy-font);
    align-items: flex-start;
  }
}
.link {
  font-size: 1.28em;
  color: currentColor;
}
</style>
<template>
  <div>
    <MainHeader
      title="Dictionary"
      :logoTo="{ name: 'Journal', params: { type: 'words' } }"
    />
    <div v-if="word">
      <WordCardDisplay :word="word" class="wordCard"></WordCardDisplay>
      <VCard v-if="phrases.length">
        <VCardTitle>Phrases</VCardTitle>
        <VCardText>
          <VCard v-for="phrase of phrases" variant="tonal">
            <VCardTitle>{{ phrase.translation }}</VCardTitle>
            <VCardSubtitle>
              <div v-if="phrase.pages.length">
                Page(s): {{ phrase.pages.join(", ") }}
              </div>
              <blockquote v-if="phrase.context">
                {{ phrase.context }}
              </blockquote>
            </VCardSubtitle>
            <VCardText>
              <DisplayPhrase
                :words="phrase.words"
                :centerline="phrase.centerline"
                :colors="phrase.colors"
                :translations="phrase.translations"
                :activeIndex="word.hash"
                :showPossibleTranslations="true"
                :glyphTo="
                  (word) => ({ name: 'View Word', params: { id: word.id } })
                "
              />
            </VCardText>
          </VCard>
        </VCardText>
      </VCard>
    </div>
  </div>
</template>
