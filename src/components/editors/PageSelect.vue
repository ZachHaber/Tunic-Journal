<script setup lang="ts">
import { computed, ref } from "vue";

const pages = defineModel<number[]>({ required: true });
const search = ref("");

function onSearchChange(newValue: string) {
  const numData = newValue.replaceAll(/[^\d]+/g, "");
  search.value = numData;
}
const pageItems = computed(() => {
  if (!search.value) {
    return pages.value.toSorted((a, b) => a - b);
  }
  const searchPage = Number.parseInt(search.value, 10);
  if (pages.value.includes(searchPage)) {
    return pages.value.toSorted((a, b) => a - b);
  }
  return [...pages.value, searchPage].sort((a, b) => a - b);
});
function onPagesChange(newValue: number[]) {
  pages.value = newValue.toSorted((a, b) => a - b);
}
</script>
<style lang="css" scoped></style>
<template>
  <VAutocomplete
    label="Pages"
    :items="pageItems"
    multiple
    :search="search"
    @update:search="onSearchChange"
    autoSelectFirst
    clearOnSelect
    variant="filled"
    :modelValue="pages"
    @update:modelValue="onPagesChange"
    hideDetails
    chips
    closableChips
    density="compact"
    autocomplete="off"
    inputmode="numeric"
  >
  </VAutocomplete>
</template>
