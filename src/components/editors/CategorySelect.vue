<script setup lang="ts">
import { computed, ref } from "vue";
import { db } from "../../db";
import { useLiveQuery } from "../../queries/dexieVue";
const props = withDefaults(
  defineProps<{
    table: "phrases" | "words";
    label?: string;
  }>(),
  { label: "Categories" },
);
const value = defineModel<string[]>({ required: true });
const { data: categories, isLoading: categoriesLoading } = useLiveQuery(
  computed(() => {
    const table = props.table;
    return () =>
      db[table].orderBy("categories").uniqueKeys((value) => value as string[]);
  }),
  [],
);
const categorySearch = ref("");
const extantCategories = computed(
  () => new Set(categories.value.map((cat) => cat.toLowerCase())),
);
const categoryItems = computed(() => {
  if (!categorySearch.value) return categories.value;
  const lowerSearch = categorySearch.value.toLowerCase();
  if (extantCategories.value.has(lowerSearch)) {
    return categories.value;
  }
  return categories.value.concat(categorySearch.value);
});
</script>
<style lang="css" scoped></style>
<template>
  <VAutocomplete
    :label="label"
    :items="categoryItems"
    multiple
    v-model:search="categorySearch"
    :loading="categoriesLoading"
    autoSelectFirst
    clearOnSelect
    variant="filled"
    v-model="value"
    hideDetails
    chips
    closableChips
    density="compact"
    autocomplete="off"
  >
    <template #item="{ props, item }">
      <VListItem
        v-bind="props"
        :prependIcon="
          extantCategories.has(item.toLowerCase()) ? undefined : 'mdi-plus'
        "
      ></VListItem>
    </template>
    <template #chip="{ props, item }">
      <VChip
        v-bind="props"
        :prependIcon="
          extantCategories.has(item.toLowerCase()) ? undefined : 'mdi-plus'
        "
      ></VChip>
    </template>
  </VAutocomplete>
</template>
