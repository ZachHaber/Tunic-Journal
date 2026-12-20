<script setup lang="ts">
import { useStorage } from "@vueuse/core";
import { orderBy } from "lodash-es";
import { computed, ref } from "vue";
import { db } from "../db";
import { useLiveQuery } from "../queries/dexieVue";
import type { Candidate, GlyphWord, SortDir } from "../types";
import { displayDef, getDeep, toRouteLocation } from "../utils";
import Glyphs from "./editors/Glyphs.vue";
import OrderSelect from "./editors/OrderSelect.vue";
import WordCardDisplay from "./WordCardDisplay.vue";

const { data: allWords } = useLiveQuery({
  defaultValue: [],
  query() {
    // if (!args) {
    //   return db.words.where({type:'glyph'}).toArray();
    // }
    return db.words
      .where("type")
      .equals("glyph")
      .toArray((r) => r as GlyphWord[]);
  },
});

type GroupBy = "category" | "def.category" | "def.uncertainty";
const groupBys = useStorage<{ dir: SortDir; value: GroupBy }[]>(
  "tj/words/groupBy",
  [{ value: "category", dir: "asc" }],
  localStorage,
);
type OrderBy =
  | "def.category"
  | "def.uncertainty"
  | "def.def"
  | "id"
  | "updatedDate"
  | "createdDate"
  | "glyphs.length";
const orderBys = useStorage<{ dir: SortDir; value: OrderBy }[]>(
  "tj/words/orderBy",
  [{ value: "def.def", dir: "asc" }],
  localStorage,
);
const groupByOptions: { value: GroupBy; title: string }[] = [
  { value: "category", title: "Word Category" },
  { value: "def.category", title: "Category" },
  { value: "def.uncertainty", title: "Uncertainty" },
];
const orderByOptions: { value: OrderBy; title: string }[] = [
  { value: "def.def", title: "Definition" },
  { value: "def.category", title: "Category" },
  { value: "def.uncertainty", title: "Uncertainty" },
  { value: "id", title: "Creation Order" },
  { value: "createdDate", title: "Created Date" },
  { value: "updatedDate", title: "Updated Date" },
  { value: "glyphs.length", title: "Length" },
];
const finalOrderBy = computed(() => {
  if (!orderBys.value.find((order) => order.value === "def.def")) {
    return orderBys.value.concat({ value: "def.def", dir: "asc" });
  }
  return orderBys.value;
});
type SeparatedWord = GlyphWord & {
  def?: Candidate;
  category?: string;
  displayDefs: Candidate[];
};
const separatedData = computed(() => {
  return allWords.value.flatMap<SeparatedWord>((word) => {
    if (
      groupBys.value.find((group) => group.value === "category") &&
      word.categories.length
    ) {
      return word.categories.flatMap((category) => {
        if (!word.defs.length) {
          return {
            ...word,
            displayDefs: [],
          };
        }
        return word.defs.map(
          (def): SeparatedWord => ({
            ...word,
            category,
            def,
            displayDefs: [def],
          }),
        );
      });
    }
    if (!word.defs.length) {
      return { ...word, displayDefs: [] };
    }
    return word.defs.map(
      (def): SeparatedWord => ({ ...word, def, displayDefs: [def] }),
    );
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
const groupedData = computed(() => {
  const groups = new Map<string, SeparatedWord[]>();
  for (const word of sortedData.value) {
    const key = groupBys.value.map((key) => getDeep(word, key.value)).join("|");
    const group = groups.has(key)
      ? groups.get(key)!
      : groups.set(key, []).get(key)!;
    const prevEntry = group.at(-1);
    if (prevEntry?.id === word.id && word.def) {
      group.splice(-1, 1, {
        ...prevEntry,
        displayDefs: prevEntry.displayDefs.concat(word.def),
      });
    } else {
      group.push(word);
    }
  }
  return groups;
});
const displays = computed(() => {
  const display: (
    | { type: "data"; data: SeparatedWord[]; key: string }
    | {
        type: "header";
        key: GroupBy;
        fullKey: string;
        text: string;
        level: number;
      }
  )[] = [];
  let prevGroup: SeparatedWord | undefined;
  for (const [key, group] of groupedData.value) {
    const value = group[0];
    let fullKey = "";
    for (const [index, { value: key }] of groupBys.value.entries()) {
      const text = getDeep(value, key);
      fullKey += `|${key}|${text}`;
      if (!prevGroup || text !== getDeep(prevGroup, key)) {
        display.push({
          type: "header",
          level: index,
          key,
          fullKey,
          text:
            key === "def.uncertainty"
              ? text == null
                ? "N/A"
                : "".padEnd(text as number, "?") || "Certain"
              : text
                ? `${text}`
                : "Uncategorized",
        });
      }
    }
    prevGroup = value;
    display.push({ type: "data", data: group, key });
  }
  return display;
});
const centerline = ref(true);
</script>
<style lang="css" scoped>
.wordDisplay {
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
.word {
  cursor: pointer;
}
:deep(.tooltip):has(.WordCardDisplay) {
  padding: 0;
}
</style>
<template>
  <div>
    <div class="controls">
      <VCheckbox v-model="centerline" label="Centerline" hideDetails />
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
        <div class="wordDisplay">
          <template
            v-for="word of display.data"
            :key="`${word.id}${word.displayDefs.map((def) => def.def).join('|')}`"
          >
            <VTooltip contentClass="tooltip" :eager="false">
              <template #activator="{ props }">
                <VCard
                  v-bind="props"
                  class="word"
                  :to="
                    toRouteLocation({
                      name: 'View Word',
                      params: { id: word.id },
                    })
                  "
                >
                  <VCardTitle>{{
                    word.displayDefs.map(displayDef).join("/")
                  }}</VCardTitle>
                  <VCardText
                    ><Glyphs
                      :centerLine="centerline"
                      :color="word.color"
                      :modelValue="word.glyphs"
                      :width="25"
                      readonly
                  /></VCardText>
                </VCard>
              </template>
              <WordCardDisplay :word="word" />
            </VTooltip>
          </template>
        </div>
      </template>
    </div>
    <!-- <div v-for="words of groupedData.values()">
      <div v-for="word of words">
        <VCard>
          <VCardTitle>{{
            word.displayDefs.map(displayDef).join("/")
          }}</VCardTitle>
          <VCardText
            ><Glyphs
              centerLine
              :color="word.color"
              :modelValue="word.glyphs"
              :width="25"
          /></VCardText>
        </VCard>
      </div>
    </div> -->
  </div>
</template>
