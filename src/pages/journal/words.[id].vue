<script setup lang="ts">
import { watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import DisplayPhrase from "../../components/editors/DisplayPhrase.vue";
import MainHeader from "../../components/MainHeader.vue";
import WordCardDisplay from "../../components/WordCardDisplay.vue";
import { db, toFullPhrase } from "../../db.ts";
import { toast } from "../../helpers.ts";
import { skipTokenDexie, useLiveQuery } from "../../queries/dexieVue.ts";
import type { GlyphWord, Word } from "../../types.ts";
import { toRouteLocation } from "../../utils.ts";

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
  args: () => word.value?.hash,
  query: async (hash) => {
    if (!hash) return skipTokenDexie;
    const phrases = await db.phrases
      .where("wordHashes")
      .equals(hash)
      .sortBy("createdDate");
    return await toFullPhrase(phrases);
  },
  defaultValue: [],
});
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
      <WordCardDisplay :word="word" class="wordCard">
        <template #title-prepend
          ><VBtn
            :to="toRouteLocation({ name: 'Edit Word', params: route.params })"
            >Edit Word<VIcon>mdi-pencil</VIcon></VBtn
          ><VSpacer
        /></template>
        <template #title-append><VSpacer /></template>
      </WordCardDisplay>

      <VCard v-if="phrases.length">
        <VCardTitle>Phrases</VCardTitle>
        <VCardText>
          <VCard v-for="phrase of phrases" variant="tonal">
            <VCardTitle
              ><VBtn
                title="Edit Phrase"
                icon
                size="small"
                :to="
                  toRouteLocation({
                    name: 'Edit Phrase',
                    params: { id: phrase.id, glyphId: route.params.id },
                  })
                "
                ><VIcon>mdi-pencil</VIcon></VBtn
              >{{ phrase.translation }}</VCardTitle
            >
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
