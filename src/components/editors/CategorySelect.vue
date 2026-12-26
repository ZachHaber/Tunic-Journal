<script setup lang="ts" generic="Single extends boolean = false">
import { computed, ref } from "vue";
import { db } from "../../db";
import { useLiveQuery } from "../../queries/dexieVue";
import type { VAutocomplete } from "vuetify/components";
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
const modelValue = defineModel<Single extends true ? string | null : string[]>({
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
// const inputRef = useTemplateRef<VAutocomplete>("input");
// const attrs = useAutocompleteClickOutside({
//   search: categorySearch,
//   inputRef,
//   items: categoryItems,
//   addItem(item) {
//     if (props.single) {
//       const model = modelValue as ModelRef<string | null>;
//       if (model.value?.toLowerCase() !== item.toLowerCase()) {
//         model.value = item;
//       }
//     } else {
//       const model = modelValue as ModelRef<string[]>;
//       const lowerItem = item.toLowerCase();
//       if (!model.value.some((value) => value.toLowerCase() === lowerItem)) {
//         model.value = model.value.concat(item);
//       }
//     }
//   },
// });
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
    v-model="modelValue"
    hideDetails
    chips
    closableChips
    density="compact"
    autocomplete="off"
    :clearable="props.single"
    closeOnInputClick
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
