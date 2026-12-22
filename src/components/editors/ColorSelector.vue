<script setup lang="ts">
import { computed } from "vue";
import { Color, colorOptions, getInitialGlyph } from "../../utils";
import Glyphs from "./Glyphs.vue";
const value = defineModel<Color | undefined>();
const referenceGlyph = computed(() => {
  const glyph = getInitialGlyph();
  glyph.top.left.bottom = true;
  glyph.top.right.bottom = true;
  glyph.top.tri = { ...glyph.top.tri, bl: true, br: true, tl: true, tr: true };
  glyph.bottom.left.top = true;
  glyph.bottom.right.top = true;
  glyph.bottom.tri = { ...glyph.bottom.tri, bl: true, br: true };
  glyph.bottom.middle = { bottom: true, top: true };
  glyph.circle = true;
  return [glyph];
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
