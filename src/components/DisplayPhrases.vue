<script setup lang="ts">
import { useStorage } from "@vueuse/core";
import dayjs from "dayjs";
import { orderBy } from "lodash-es";
import type { Simplify } from "type-fest";
import { computed, useTemplateRef, watch } from "vue";
import { db } from "../db";
import { useLiveQuery } from "../queries/dexieVue";
import type {
  GroupingsToSingle,
  Phrase,
  SortDir,
  ToGroupByBase,
  Word,
} from "../types";
import { filterMap, getDeep, toRouteLocation, zIgnore } from "../utils";
import DisplayPhrase from "./editors/DisplayPhrase.vue";
import OrderSelect from "./editors/OrderSelect.vue";
import { toast } from "../helpers.ts";
import { useRoute } from "vue-router";
import { keyPhrasesGroupBy, keyPhrasesOrderBy } from "../utils/constants.ts";
import { isMobile$, useSettings } from "../utils/hooks.ts";

type FullPhrase = Phrase & {
  words: (Word | undefined)[];
};
const route = useRoute("Journal");
function toValidQuery(id: string): string {
  return id.replaceAll("|", "\\|");
}
const hash = computed(() => {
  if (!route.hash) return;
  const id = route.hash.slice(1);
  return id;
});
const { data: phrases, isLoading } = useLiveQuery({
  query: async () => {
    const phrases = await db.phrases.toArray();
    const wordIds = new Set<string>();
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
const ref = useTemplateRef("root");
watch(
  [hash, isLoading],
  ([hash, isLoading]) => {
    if (!hash || isLoading || !ref.value) return;
    const elem = ref.value.querySelector<HTMLElement>(
      `.id${toValidQuery(hash)}`,
    );
    elem?.scrollIntoView({ behavior: "instant", block: "center" });
  },
  { flush: "post" },
);
const groupBys = useStorage<{ dir: SortDir; value: GroupBy }[]>(
  keyPhrasesGroupBy,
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
  keyPhrasesOrderBy,
  [{ value: "translation", dir: "asc" }],
  localStorage,
);
const groupByBase = {
  categories: { value: "categories", title: "Category", isArray: true },
  createdDate: { value: "createdDate", title: "Created Date", isArray: false },
  pages: { value: "pages", title: "Page", isArray: true },
} satisfies ToGroupByBase<FullPhrase>;
type GroupBy = keyof typeof groupByBase;
const groupByOptions = Object.values(groupByBase);
const orderByOptions: { value: OrderBy; title: string }[] = [
  { value: "translation", title: "Translation" },
  { value: "category", title: "Category" },
  { value: "id", title: "Creation Order" },
  { value: "createdDate", title: "Created Date" },
  { value: "updatedDate", title: "Updated Date" },
  { value: "wordIds.length", title: "Length" },
];

type Separated = Simplify<FullPhrase & GroupingsToSingle<FullPhrase, GroupBy>>;
const finalOrderBy = computed(() => {
  if (!orderBys.value.find((order) => order.value === "translation")) {
    return orderBys.value.concat({ value: "translation", dir: "asc" });
  }
  return orderBys.value;
});

const groupByArrays = computed(() =>
  filterMap(groupBys.value, (groupBy) => {
    const base = groupByBase[groupBy.value];
    return base?.isArray ? base.value : zIgnore;
  }),
);

const separatedData = computed((): Separated[] => {
  if (!groupByArrays.value.length) return phrases.value;
  const result: Separated[] = [];
  for (const phrase of phrases.value) {
    let subPhrases: Separated[] = [phrase];
    for (const groupBy of groupByArrays.value) {
      const array = getDeep(phrase, groupBy);
      if (!array?.length) continue;
      const prevSubPhrases = subPhrases;
      subPhrases = [];
      for (const value of array) {
        for (const phrase of prevSubPhrases) {
          subPhrases.push({ ...phrase, [`${groupBy}Single`]: value });
        }
      }
    }
    result.push(...subPhrases);
  }
  return result;
});
const sortedData = computed(() => {
  const sorts = [
    ...groupBys.value.map((groupBy) => {
      const group = groupByBase[groupBy.value];
      if (!group) return groupBy;
      if (group.isArray)
        return { dir: groupBy.dir, value: `${group.value}Single` };
      return groupBy;
    }),
    ...finalOrderBy.value,
  ];
  return orderBy(
    separatedData.value,
    sorts.map((sort) => sort.value),
    sorts.map((sort) => sort.dir),
  );
});
const getGroupProperty = (word: Separated, key: GroupBy) => {
  const group = groupByBase[key];
  if (group?.isArray) {
    return word[`${group.value}Single`];
  }
  if (key === "createdDate") {
    const value = getDeep(word, key);
    return dayjs(value).calendar(null, {
      lastDay: "[Yesterday] A",
      lastWeek: "[Last] dddd",
      lastMonth: "[Last] MMMM",
      sameElse: "MMMM YYYY",
    });
  } else {
    return getDeep(word, key);
  }
};
const groupedData = computed(() => {
  const groups = new Map<string, Separated[]>();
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
    | { type: "data"; data: Separated[]; key: string }
    | {
        type: "header";
        key: GroupBy;
        fullKey: string;
        text: string;
        level: number;
      }
  )[] = [];
  let prevGroup: Separated | undefined;
  for (const [key, group] of groupedData.value) {
    const value = group[0];
    let fullKey = "";
    for (const [index, { value: key }] of groupBys.value.entries()) {
      const text = getGroupProperty(value, key);
      fullKey += `|${key}|${text}`;
      if (!prevGroup || text !== getGroupProperty(prevGroup, key)) {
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
async function handleDelete(phrase: FullPhrase) {
  const result = await toast.prompt({
    title: "Are you sure?",
    body: `Deleting "${phrase.translation}"\nThis will not delete any glyphs within the phrase`,
    answers: {
      Yes: true,
      No: false,
    },
  });
  if (!result) return;
  try {
    await db.transaction("rw", [db.words, db.phrases], async (tx) => {
      const textIds = filterMap(phrase.words, (word) =>
        word?.type === "text" ? word.id : zIgnore,
      );
      await tx.words.bulkDelete(textIds);
      await tx.phrases.delete(phrase.id);
    });
    toast.success("Phrase Deleted!");
    // router.replace({
    //   name: "Journal",
    //   params: {
    //     type: "phrases",
    //   },
    // });
  } catch (error) {
    console.error(error);
    toast.error("Failed to delete phrase!");
  }
}
const settings = useSettings();
</script>
<style lang="css" scoped>
.phraseDisplay {
  display: flex;
  flex-wrap: wrap;
  gap: var(--size-3);
  padding: var(--size-3);
}
.header {
  margin-left: calc(var(--size-2) * (var(--level) + 1));
}
.controls {
  display: flex;
  flex-direction: column;
  gap: var(--size-3);
}
.phraseTitle {
  display: flex;
  align-items: flex-start;
  text-wrap: auto;
  text-align: start;
}
.translation {
  margin-top: var(--size-1);
  text-wrap: pretty;
  flex-grow: 1;
}
.showRight {
  display: flex;
  flex-direction: row-reverse;
  justify-content: space-between;
  reading-flow: flex-visual;
}
</style>
<template>
  <div ref="root">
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
            :key="`${phrase.id}${phrase.categoriesSingle}${phrase.pagesSingle}`"
          >
            <VCard variant="tonal" :class="`id${phrase.id}`">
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
                      params: { id: phrase.id },
                    })
                  "
                  ><VIcon>mdi-pencil</VIcon></VBtn
                ><span class="translation">{{ phrase.translation }}</span
                ><VBtn
                  icon
                  size="small"
                  title="Delete Phrase"
                  @click="handleDelete(phrase)"
                  ><VIcon>mdi-delete</VIcon></VBtn
                ></VCardTitle
              >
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
                  showPossibleTranslations
                />
              </VCardText>
            </VCard>
          </template>
        </div>
      </template>
    </div>
  </div>
</template>
