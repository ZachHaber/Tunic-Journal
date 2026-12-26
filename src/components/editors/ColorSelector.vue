<script setup lang="ts">
import { computed } from "vue";
import { Color, colorOptions, getInitialGrapheme } from "../../utils";
import Glyphs from "./Glyphs.vue";
const value = defineModel<Color | undefined>();
const referenceGlyph = computed(() => {
  const grapheme = getInitialGrapheme();
  grapheme.top.left.bottom = true;
  grapheme.top.right.bottom = true;
  grapheme.top.tri = {
    ...grapheme.top.tri,
    bl: true,
    br: true,
    tl: true,
    tr: true,
  };
  grapheme.bottom.left.top = true;
  grapheme.bottom.right.top = true;
  grapheme.bottom.tri = { ...grapheme.bottom.tri, bl: true, br: true };
  grapheme.bottom.middle = { bottom: true, top: true };
  grapheme.circle = true;
  return [grapheme];
});
</script>
<style lang="css" scoped>
.v-list-item :deep(.v-list-item-title) {
  font-weight: 600;
}
</style>
<template>
  <VAutocomplete
    clearable
    :items="colorOptions"
    v-model="value"
    :returnObject="false"
    label="Color"
    density="compact"
    hideDetails
    autoSelectFirst
    clearOnSelect
    @click:clear="value = undefined"
    closeOnInputClick
  >
    <template #item="{ props, item }">
      <VListItem v-bind="props" :style="{ color: Color[item.value] }">
        <template #append
          ><Glyphs
            :color="Color[item.value]"
            :modelValue="referenceGlyph"
            :centerline="false"
            readonly
            :width="34"
        /></template>
      </VListItem>
    </template>
  </VAutocomplete>
</template>
