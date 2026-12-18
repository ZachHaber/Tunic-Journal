<script setup lang="ts" generic="Single extends boolean = false">
import { computed, ref } from "vue";
import { db } from "../../db";
import { useLiveQuery } from "../../queries/dexieVue";
const props = withDefaults(
  defineProps<{
    table: "phrases" | "words";
    property?: "categories" | "defs_category";
    label?: string;
    single?: Single;
    extraCategories?: string[];
  }>(),
  { label: "Categories", property: "categories" },
);
const value = defineModel<Single extends true ? string | null : string[]>({
  required: true,
});
const { data: categories, isLoading: categoriesLoading } = useLiveQuery({
  args: () => ({ table: props.table, orderBy: props.property }),
  query: ({ table, orderBy }) =>
    db[table].orderBy(orderBy).uniqueKeys((value) => value as string[]),
  defaultValue: [],
});
const allCategories = computed(() => {
  if (props.extraCategories?.length) {
    return Array.from(
      new Set(props.extraCategories).union(new Set(categories.value)),
    ).sort();
  }
  return categories.value;
});
const categorySearch = ref("");
const extantCategories = computed(
  () => new Set(allCategories.value.map((cat) => cat.toLowerCase())),
);
const categoryItems = computed(() => {
  if (!categorySearch.value) return allCategories.value;
  const lowerSearch = categorySearch.value.toLowerCase();
  if (extantCategories.value.has(lowerSearch)) {
    return allCategories.value;
  }
  return allCategories.value.concat(categorySearch.value);
});
</script>
<style lang="css" scoped></style>
<template>
  <VAutocomplete
    :label="label"
    :items="categoryItems"
    :multiple="!props.single"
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
    :clearable="props.single"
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
