<script setup lang="ts" generic="T">
import { computed } from "vue";
import type { SortDir } from "../../types";
import { filterMap } from "../../utils";

const { items, label } = defineProps<{
  items: { title: string; value: T }[];
  label: string;
}>();
const modelValue = defineModel<{ value: T; dir: SortDir }[]>({
  required: true,
});
const numItems = computed(() => items.length);
const numValues = computed(() => modelValue.value.length);
const selects = computed(() => {
  const selects: { title: string; value: T }[][] = [];
  const itemsBase = new Map(items.map((item) => [item.value, item]));
  for (let i = 0; i < Math.min(numItems.value, numValues.value + 1); ++i) {
    selects.push(Array.from(itemsBase.values()));
    if (modelValue.value[i]) {
      itemsBase.delete(modelValue.value[i].value);
    }
  }
  return selects;
});
function onSelectChange(change: T | null, index: number) {
  if (change == null) {
    if (index >= numValues.value) {
      return;
    }
    modelValue.value = modelValue.value.toSpliced(index, 1);
    return;
  }
  const availableOptions = selects.value[index];
  if (!availableOptions.find((opt) => opt.value === change)) {
    return;
  }
  if (index >= numValues.value) {
    if (index < numItems.value) {
      modelValue.value = modelValue.value.concat({ value: change, dir: "asc" });
    }
    return;
  }
  modelValue.value = filterMap(modelValue.value, (value, valueIndex) => {
    if (valueIndex < index) return value;
    if (valueIndex === index)
      return {
        value: change,
        dir: value.dir,
      };
    if (value.value === change) {
      return {
        value: modelValue.value[index].value,
        dir: value.dir,
      };
    }
    return value;
  });
}
function onSortChange(index: number) {
  if (index >= numValues.value) return;
  const value = modelValue.value[index];
  modelValue.value = modelValue.value.with(index, {
    ...value,
    dir: value.dir === "asc" ? "desc" : "asc",
  });
}
</script>
<style lang="css" scoped>
.orderSelect {
  display: flex;
  flex-wrap: wrap;
  gap: var(--size-2);
}
.selects {
  display: flex;
}
.v-select {
  flex-basis: 250px;
  flex-grow: 0;
  flex-shrink: 0;
}
.v-btn {
  height: auto;
}
</style>
<template>
  <div class="orderSelect">
    <template v-for="(items, index) of selects" :key="index">
      <span v-bind="$attrs" class="selects">
        <VSelect
          :key="index"
          v-bind="$attrs"
          :items="items"
          :modelValue="modelValue[index]?.value"
          @update:modelValue="onSelectChange($event, index)"
          :label="`${label}${index > 0 ? ` ${index + 1}` : ''}`"
          clearable
          hideDetails
        >
        </VSelect>
        <VBtn
          v-if="index < numValues"
          @click="onSortChange(index)"
          :title="`Current sort ${modelValue[index].dir}. Click to swtich direction`"
          density="compact"
          ><VIcon
            >mdi-sort-alphabetical-{{
              modelValue[index]?.dir === "desc" ? "descending" : "ascending"
            }}</VIcon
          ></VBtn
        >
      </span>
    </template>
  </div>
</template>
