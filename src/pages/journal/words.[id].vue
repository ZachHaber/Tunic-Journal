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
import { formTranslation, toRouteLocation } from "../../utils.ts";
import { isMobile$, useSettings } from "../../utils/hooks.ts";

definePage({
  name: "View Word",
  params: {
    path: {
      id: "string",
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
const { data: phrases, isLoading: phrasesLoading } = useLiveQuery({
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
async function handleDelete() {
  if (!word.value) return;
  const toDelete = word.value;
  const result = await toast.prompt({
    title: "Are you sure?",
    body: phrases.value.length
      ? `This word is used in ${phrases.value.length} phrases!\nRemoving this word will remove it from all of them!`
      : undefined,
    answers: {
      Yes: true,
      No: false,
    },
  });
  if (!result) return;
  try {
    await db.transaction("rw", [db.words, db.phrases], async (tx) => {
      await tx.phrases
        .where("wordHashes")
        .equals(toDelete.hash)
        .modify((obj, ctx) => {
          const wordHashes = obj.wordHashes.filter(
            (hash) => hash !== toDelete.hash,
          );
          const { wordIds, removedIndices } = obj.wordIds.reduce(
            (acc, wordId, index) => {
              if (wordId !== toDelete.id) {
                acc.wordIds.push(wordId);
              } else {
                acc.removedIndices.add(index);
              }
              return acc;
            },
            { wordIds: [] as string[], removedIndices: new Set<number>() },
          );
          // Unsure if we want to delete phrases that have no glyph words left in them
          // or just delete phrases that have no words left in them.
          if (wordHashes.length === 0) {
            delete (ctx as Partial<typeof ctx>).value;
            return;
          }
          const translations = obj.translations.filter((_, index) =>
            removedIndices.has(index),
          );
          obj.wordHashes = wordHashes;
          obj.wordIds = wordIds;
          obj.translations = translations;
          obj.translation = formTranslation(translations);
          obj.colors = obj.colors.filter((_, index) =>
            removedIndices.has(index),
          );
        });
      await db.words.delete(toDelete.id);
    });
    toast.success("Word Deleted!");
    router.replace({
      name: "Journal",
      params: {
        type: "words",
      },
    });
  } catch (error) {
    console.error(error);
    toast.error("Failed to delete word!");
  }
}
const settings = useSettings();
</script>
<style lang="css" scoped>
.wordCard {
  display: contents;
}
.wordCard {
  overflow: unset;
  position: initial;
  & > :deep(.title) {
    z-index: 1;
    position: sticky;
    top: var(--header-height);
    font-family: var(--fancy-font);
    align-items: flex-start;
    background-color: var(--surface-1);
  }
}
.link {
  font-size: 1.28em;
  color: currentColor;
}
.phrases {
  display: flex;
  flex-direction: column;
  gap: var(--size-1);
}
.phraseTitle {
  text-wrap: pretty;
}
.showRight {
  display: flex;
  flex-direction: row-reverse;
  justify-content: space-between;
  reading-flow: flex-visual;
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
          ></template
        >
        <template #title-append
          ><VBtn @click="handleDelete" :disabled="phrasesLoading || isLoading"
            >Delete Word<VIcon>mdi-delete</VIcon></VBtn
          ></template
        >
      </WordCardDisplay>

      <VCard v-if="phrases.length">
        <VCardTitle>Phrases</VCardTitle>
        <VCardText class="phrases">
          <VCard v-for="phrase of phrases" variant="tonal">
            <VCardTitle
              class="phraseTitle"
              :class="{ showRight: !settings.leftHanded && isMobile$ }"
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
