<script setup lang="ts">
import { computed } from "vue";
import { useLiveQuery } from "../queries/dexieVue";
import { db } from "../db";
import { filterMap, getDeep, zIgnore } from "../utils";
import OrderSelect from "./editors/OrderSelect.vue";
import { useStorage } from "@vueuse/core";
import type { Phrase, SortDir, Word } from "../types";
import { orderBy } from "lodash-es";
import DisplayPhrase from "./editors/DisplayPhrase.vue";
import dayjs from "dayjs";

type FullPhrase = Phrase & {
  words: (Word | undefined)[];
};
const { data: phrases } = useLiveQuery({
  query: async () => {
    const phrases = await db.phrases.toArray();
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

type GroupBy = "category" | "createdDate" | "categories";
const groupBys = useStorage<{ dir: SortDir; value: GroupBy }[]>(
  "tj/phrases/groupBy",
  [],
  localStorage,
);
type OrderBy =
  | "category"
  | "translation"
  | "id"
  | "createdDate"
  | "updatedDate"
  | "wordIds.length";
const orderBys = useStorage<{ dir: SortDir; value: OrderBy }[]>(
  "tj/phrases/orderBy",
  [{ value: "translation", dir: "asc" }],
  localStorage,
);
const groupByOptions: { value: GroupBy; title: string }[] = [
  { value: "category", title: "Category" },
  { value: "createdDate", title: "Created Date" },
];
const orderByOptions: { value: OrderBy; title: string }[] = [
  { value: "translation", title: "Translation" },
  { value: "category", title: "Category" },
  { value: "id", title: "Creation Order" },
  { value: "createdDate", title: "Created Date" },
  { value: "updatedDate", title: "Updated Date" },
  { value: "wordIds.length", title: "Length" },
];

const finalOrderBy = computed(() => {
  if (!orderBys.value.find((order) => order.value === "translation")) {
    return orderBys.value.concat({ value: "translation", dir: "asc" });
  }
  return orderBys.value;
});

type SeparatedPhrase = FullPhrase & {
  category?: string;
  page?: number;
};
const separatedData = computed(() => {
  const isGroupByCategory = groupBys.value.find(
    (group) => group.value === "category",
  );
  return phrases.value.flatMap<SeparatedPhrase>((phrase) => {
    if (isGroupByCategory && phrase.categories.length) {
      return phrase.categories.map((category) => {
        return {
          ...phrase,
          category,
        };
      });
    }
    return phrase;
  });
});
const sortedData = computed(() => {
  const sorts = [...groupBys.value, ...finalOrderBy.value];
  return orderBy(
    separatedData.value,
    sorts.map((sort) => sort.value),
    sorts.map((sort) => sort.dir),
  );
});
const getGroupProperty = (word: SeparatedPhrase, key: GroupBy) => {
  if (key === "createdDate") {
    const value = getDeep(word, key);
    return dayjs(value).calendar();
  } else {
    return getDeep(word, key);
  }
};
const groupedData = computed(() => {
  const groups = new Map<string, SeparatedPhrase[]>();
  for (const word of sortedData.value) {
    const key = groupBys.value
      .map((key) => getGroupProperty(word, key.value))
      .join("|");

    const group = groups.has(key)
      ? groups.get(key)!
      : groups.set(key, []).get(key)!;
    // const prevEntry = group.at(-1);
    group.push(word);
  }
  return groups;
});
const displays = computed(() => {
  const display: (
    | { type: "data"; data: SeparatedPhrase[]; key: string }
    | {
        type: "header";
        key: GroupBy;
        fullKey: string;
        text: string;
        level: number;
      }
  )[] = [];
  let prevGroup: SeparatedPhrase | undefined;
  for (const [key, group] of groupedData.value) {
    const value = group[0];
    let fullKey = "";
    for (const [index, { value: key }] of groupBys.value.entries()) {
      const text = getGroupProperty(value, key);
      fullKey += `|${key}|${text}`;
      if (!prevGroup || text !== getDeep(prevGroup, key)) {
        display.push({
          type: "header",
          level: index,
          key,
          fullKey,
          text: text ? `${text}` : "Uncategorized",
        });
      }
    }
    prevGroup = value;
    display.push({ type: "data", data: group, key });
  }
  return display;
});
</script>
<style lang="css" scoped>
.header {
  margin-left: calc(var(--size-2) * (var(--level) + 1));
}
.controls {
  display: flex;
  flex-direction: column;
  gap: var(--size-3);
}
</style>
<template>
  <div>
    <div class="controls">
      <OrderSelect
        label="Group By"
        :items="groupByOptions"
        v-model="groupBys"
      ></OrderSelect>
      <OrderSelect
        label="Sort By"
        :items="orderByOptions"
        v-model="orderBys"
      ></OrderSelect>
    </div>
    <div
      v-for="display of displays"
      :key="display.type === 'header' ? `${display.fullKey}` : `${display.key}`"
    >
      <template v-if="display.type === 'header'">
        <h2 class="header" :style="{ '--level': display.level }">
          {{ display.text }}
        </h2>
      </template>
      <template v-else>
        <div class="phraseDisplay">
          <template
            v-for="phrase of display.data"
            :key="`${phrase.id}${phrase.category}`"
          >
            <VCard variant="tonal">
              <VCardTitle>{{ phrase.translation }}</VCardTitle>
              <VCardText>
                <VCardSubtitle>
                  <div v-if="phrase.pages.length">
                    Page(s): {{ phrase.pages.join(", ") }}
                  </div>
                  <blockquote v-if="phrase.context">
                    {{ phrase.context }}
                  </blockquote>
                </VCardSubtitle>
                <DisplayPhrase
                  :centerline="phrase.centerline"
                  :words="phrase.words"
                  :colors="phrase.colors"
                  :translations="phrase.translations"
                  :glyphTo="
                    (word) => ({ name: 'View Word', params: { id: word.id } })
                  "
                />
              </VCardText>
            </VCard>
          </template>
        </div>
      </template>
    </div>
  </div>
</template>
