<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import type { Candidate, GlyphWord, ReplaceWordEvent } from "../../types";
import { useLiveQuery } from "../../queries/dexieVue";
import { db } from "../../db";
import { displayDef, filterMap, parseDefinition, zIgnore } from "../../utils";
import Glyphs from "./Glyphs.vue";
import CategorySelect from "./CategorySelect.vue";
import { toast } from "../../helpers.ts";
import { useAutocompleteClickOutside } from "../../utils/hooks.ts";
import { VAutocomplete } from "vuetify/components";

const props = withDefaults(
  defineProps<{
    wordId: number | string;
    /**
     * Values that should be considered readonly when working on a phrase
     * or not directly editing the word only
     */
    originalValues?: Candidate[];
    wordsByHash: Map<string, GlyphWord>;
    preventSelection?: boolean;
    /**
     * Prevents selecting searched definitions to replace the entire glyph wholesail.
     */
    preventReplacing?: boolean;
  }>(),
  {
    originalValues() {
      return [];
    },
    preventSelection: false,
  },
);
const modelValue = defineModel<Candidate[]>({ required: true });
const translation = defineModel<string | null>("translation", {});
export type RemovedDefsEvent = {
  defs: Candidate[];
  removedDefs: Candidate[];
};
export type UpdateDefsEvent = {
  index: number;
  def: Candidate;
  oldDef: Candidate;
};
const emit = defineEmits<{
  (e: "replaceWord", candidate: ReplaceWordEvent): void;
  (e: "remove", event: RemovedDefsEvent): void;
  (e: "update", event: UpdateDefsEvent): void;
  // replaceWord: [candidate: CandidatePlus];
  // remove: [event: RemovedDefsEvent];
  // update: [
  //   value: { index: number; def: string; oldDef: string; category?: string },
  // ];
}>();

const selected = computed({
  get(): number | undefined {
    return modelValue.value.findIndex((def) => def.def === translation.value);
  },
  set(newSelection) {
    const newTranslation =
      (newSelection != null ? modelValue.value[newSelection].def : undefined) ??
      null;
    if (newTranslation !== translation.value) {
      translation.value = newTranslation;
    }
  },
});
const readonlyChips = computed(
  () => new Set(props.originalValues.map((def) => def.def)),
);
const defInput = ref("");
const { data: defWords } = useLiveQuery({
  query: (search) =>
    db.words
      .where("defs_def")
      .startsWithIgnoreCase(search)
      .distinct()
      .limit(10)
      .toArray((r) => r as GlyphWord[]),
  args: defInput,
  defaultValue: [],
});

const prevFocused = ref<HTMLElement>();
export type CandidatePlus = Candidate & { word: GlyphWord };
type CandidateItem =
  | (Candidate & Partial<Omit<CandidatePlus, keyof Candidate>>)
  | CandidatePlus;
function addDefinition(newDefs: CandidateItem[]) {
  const overrideValue = newDefs.find(
    (value): value is CandidatePlus => !!value.word,
  );
  if (overrideValue) {
    emit("replaceWord", { def: overrideValue, word: overrideValue.word });
    defInput.value = "";
    return;
  }
  defInput.value = "";
  if (newDefs.length < modelValue.value.length) {
    // User removed a definition!
    const oldDefs = new Set(props.originalValues.map((def) => def.def));
    const foundOldDefs = newDefs.filter((def) => oldDefs.has(def.def));
    if (foundOldDefs.length !== props.originalValues.length) {
      // Use removed an original definition!
      // This is not allowed!
      return;
    }
    const newDefSet = new Set(newDefs.map((def) => def.def));
    const removedDefs = modelValue.value.filter(
      (def) => !newDefSet.has(def.def),
    );
    emit("remove", {
      removedDefs,
      defs: newDefs,
    });
    return;
  }
  const items = newDefs as Candidate[];
  const newDef = items.find(
    (value) => !curDefs.value.has(value.def.toLowerCase()),
  );
  if (!newDef) {
    modelValue.value = items.slice();
    return;
  }
  prevFocused.value = document.activeElement as HTMLElement;
  updateObj.value = {
    ...newDef,
    category: newDef.category ?? null,
    index: undefined,
  };
}

function removeDefinition(index: number) {
  if (index >= modelValue.value.length || index < 0) return;
  const def = modelValue.value[index];
  const defs = modelValue.value.toSpliced(index, 1);
  emit("remove", { removedDefs: [def], defs });
}
const updateObj = ref<
  | null
  | (Omit<Candidate, "category"> & { index?: number; category: string | null })
>(null);
function updateDefinition(index: number) {
  prevFocused.value = document.activeElement as HTMLElement;
  const def = modelValue.value[index];
  updateObj.value = {
    ...def,
    category: def.category ?? null,
    index,
  };
}
const curDefs = computed(
  () => new Set(modelValue.value.map((def) => def.def.toLowerCase())),
);
const extantDefs = computed(() => {
  const search = defInput.value.toLowerCase();
  return Array.from(props.wordsByHash.values())
    .concat(defWords.value.filter((word) => !props.wordsByHash.has(word.hash)))
    .flatMap((word) => {
      const relevantDefs = word.defs.filter((def) =>
        def.def.toLowerCase().startsWith(search),
      );
      return relevantDefs.map<CandidatePlus>((def) => ({
        ...def,
        word,
      }));
    });
});

const defItems = computed((): CandidateItem[] => {
  const def = parseDefinition(defInput.value);
  if (!def) return [];
  const extant = extantDefs.value;
  if (curDefs.value.has(def.def.toLowerCase())) {
    return extant;
  }
  return [{ ...def }, ...extant];
});
const inputRef = useTemplateRef<VAutocomplete>("input");
const attrs = useAutocompleteClickOutside({
  search: defInput,
  inputRef,
  items: defItems,
  addItem(item) {
    if (item.word && item.word.id === props.wordId) return;
    if (!item.word && modelValue.value.some((def) => def.def === item.def)) {
      return;
    }
    addDefinition(modelValue.value.concat(item));
  },
});
function onUpdate() {
  const obj = updateObj.value;
  if (!obj) return;
  const newDef = parseDefinition(obj.def);
  if (!newDef) return;
  const otherDefs = new Set(
    filterMap(modelValue.value, (def, index) =>
      index === obj.index ? zIgnore : def.def.toLowerCase(),
    ),
  );
  if (otherDefs.has(newDef.def.toLowerCase())) {
    toast.warning(
      `Definition ${obj.def} already exists in this word. Please use a different definition.`,
    );
    return;
  }
  const uncertainty = Math.floor(obj.uncertainty || 0);
  // If the user entered in question marks explicitly, use those, otherwise,
  // use the uncertainty field value
  newDef.uncertainty ||= uncertainty;
  newDef.category = obj.category || undefined;
  if (obj.index == null) {
    modelValue.value = modelValue.value.concat(newDef);
    if (translation.value == null) {
      translation.value = newDef.def;
    }
    closeDialog();
    return;
  }
  const oldDef = modelValue.value[obj.index];
  emit("update", {
    index: obj.index,
    def: newDef,
    oldDef,
  } satisfies UpdateDefsEvent);
  closeDialog();
}
function closeDialog() {
  updateObj.value = null;
  prevFocused.value?.focus();
  prevFocused.value = undefined;
}
const allCategories = computed(() => {
  const set = new Set<string>();
  for (const word of props.wordsByHash.values()) {
    for (const def of word.defs) {
      if (def.category) {
        set.add(def.category);
      }
    }
  }
  return Array.from(set);
});
const updateObjChanged = computed(
  () =>
    !!updateObj.value &&
    (updateObj.value.index == null ||
      updateObj.value.def !== modelValue.value[updateObj.value.index].def ||
      updateObj.value.category !==
        (modelValue.value[updateObj.value.index].category ?? null)),
);
const getChipProps = (index: number) => {
  if (props.preventSelection) {
    return {};
  }
  return {
    onClick: () => {
      selected.value = selected.value === index ? undefined : index;
    },
  };
};
</script>
<style lang="css" scoped>
.editIcon {
  margin-inline: -8px 0px;
}
</style>
<template>
  <VAutocomplete
    ref="input"
    v-bind="{ ...attrs, ...$attrs }"
    label="Definitions"
    hideDetails
    name="definition"
    v-model:search="defInput"
    :modelValue="modelValue"
    @update:modelValue="addDefinition"
    multiple
    chips
    :items="defItems"
    :itemValue="(def) => `${def.def.toLowerCase()}|${def.word?.id}`"
    itemTitle="def"
    returnObject
    density="compact"
    autocomplete="off"
    clearOnSelect
    noFilter
    autoSelectFirst
    closeOnInputClick
  >
    <template #chip="{ props, item, index }">
      <!-- :modelValue="translation === item.defear -->
      <!-- :closable="!readonlyChips.has(item.def)" -->
      <VChip
        v-bind="{ ...props, ...getChipProps(index) }"
        @update:modelValue.prevent=""
        :class="{
          active: selected === index,
        }"
      >
        <!-- :closeIcon="selected === index ? 'mdi-check' : undefined"
        :closeLabel="
          selected === index
            ? 'Unselect Definition as Primary Translation'
            : 'Remove Definition'
        " -->
        <!-- <template #label :class="{ 'text-primary': selected === index }">{{
          displayDef(item)
        }}</template> -->
        <template #prepend v-if="!readonlyChips.has(item.def)">
          <VBtn
            icon
            density="compact"
            size="xs"
            class="v-chip__close editIcon"
            title="Update Definition"
            @click.stop="updateDefinition(index)"
            @keydown.stop
            ><VIcon>mdi-pencil</VIcon></VBtn
          >
        </template>
        <template
          #append
          v-if="
            !readonlyChips.has(item.def) ||
            (selected === index && !preventSelection)
          "
        >
          <VBtn
            v-if="selected === index && !preventSelection"
            icon
            density="compact"
            size="xs"
            class="v-chip__close"
            title="Unselect Definition as Primary Translation"
            @click.stop="selected = undefined"
            @keydown.stop
          >
            <VIcon>mdi-check</VIcon>
          </VBtn>
          <VBtn
            v-else
            icon
            density="compact"
            size="xs"
            class="v-chip__close"
            title="Remove Definition"
            @keydown.stop
            @click.stop="removeDefinition(index)"
          >
            <VIcon>mdi-delete</VIcon>
          </VBtn>
        </template>
      </VChip>
    </template>
    <template #item="{ props, item }">
      <VListItem
        v-bind="props"
        :title="displayDef(item)"
        :disabled="!!item.word && preventReplacing"
      >
        <template #append v-if="item.word">
          <Glyphs
            :width="20"
            centerline
            readonly
            :modelValue="item.word.graphemes"
            :color="item.word.color"
          />
        </template>
        <template #subtitle v-if="item.category">
          {{ item.category }}
        </template>
      </VListItem>
    </template>
  </VAutocomplete>
  <VDialog
    v-if="updateObj"
    :modelValue="!!updateObj"
    @update:modelValue="closeDialog"
    :persistent="updateObjChanged"
    captureFocus
    retainFocus
  >
    <VCard>
      <VCardTitle>{{
        updateObj.index != null
          ? `Updating ${updateObj.def}`
          : "Create Definition"
      }}</VCardTitle>
      <VCardText>
        <form id="defUpdateForm" @submit.prevent="onUpdate">
          <VTextField
            label="Definition"
            v-model.trim="updateObj.def"
          ></VTextField>
          <VTextField
            label="Uncertainty"
            v-model.number="updateObj.uncertainty"
            type="number"
            min="0"
            max="5"
            :step="1"
          ></VTextField>
          <CategorySelect
            :single="true"
            table="words"
            property="defs_category"
            v-model="updateObj.category"
            :extraCategories="allCategories"
            label="Category"
          />
        </form>
      </VCardText>
      <VCardActions>
        <VBtn type="button" @click="closeDialog">Cancel</VBtn>
        <VSpacer />
        <VBtn type="submit" form="defUpdateForm">Confirm</VBtn>
      </VCardActions>
    </VCard>
  </VDialog>
</template>
