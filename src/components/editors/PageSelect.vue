<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import type { VAutocomplete } from "vuetify/components";
import { useAutocompleteClickOutside } from "../../utils/hooks";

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
const inputRef = useTemplateRef<VAutocomplete>("input");
function addPage(page: number | undefined) {
  if (page == null) return;
  if (Number.isNaN(page)) return;
  if (pages.value.includes(page)) return;
  onPagesChange(pages.value.concat(page));
}
const attrs = useAutocompleteClickOutside({
  search,
  inputRef,
  items: pageItems,
  addItem: addPage,
});
</script>
<style lang="css" scoped></style>
<template>
  <VAutocomplete
    ref="input"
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
    closeOnInputClick
    v-bind="attrs"
  >
  </VAutocomplete>
</template>
