<script setup lang="ts">
import { computed, ref } from "vue";
import type {
  Candidate,
  Grapheme,
  GlyphWord,
  ReplaceWordEvent,
} from "../../types";
import { Color } from "../../utils.ts";
import CategorySelect from "./CategorySelect.vue";
import ColorSelector from "./ColorSelector.vue";
import type { RemovedDefsEvent, UpdateDefsEvent } from "./DefinitionSelect.vue";
import DefinitionSelect from "./DefinitionSelect.vue";
import FormWord from "./FormWord.vue";
import PageSelect from "./PageSelect.vue";

const {
  centerline = true,
  wordsByHash,
  isPhrase = false,
  id,
  isEditWord = false,
} = defineProps<{
  centerline?: boolean;
  wordsByHash: Map<string, GlyphWord>;
  isPhrase?: boolean;
  id: string;
  requiredDefs?: Candidate[];
  isEditWord?: boolean;
}>();
// const word = defineModel<GlyphWord>({ required: true });
const color = defineModel<Color | undefined>("color");
const phraseColor = defineModel<Color | undefined>("phraseColor");
const graphemes = defineModel<Grapheme[]>("graphemes", { required: true });
const pages = defineModel<number[]>("pages", { required: true });
const categories = defineModel<string[]>("categories", { required: true });
const definitions = defineModel<Candidate[]>("definitions", { required: true });
const translation = defineModel<string | null>("translation");
const context = defineModel<string | null>("context", { default: null });
const emit = defineEmits<{
  (e: "replaceWord", value: ReplaceWordEvent): void;
  (e: "updateDefinition", value: UpdateDefsEvent): void;
  (e: "removeDefinition", value: RemovedDefsEvent): void;
}>();
function onUpdateWord(sections: Grapheme[]) {
  graphemes.value = sections;
}

const colorPersistenceOptions = ["Phrase", "Word"] as const;
const colorPersistenceBase =
  ref<(typeof colorPersistenceOptions)[number]>("Phrase");
const colorPersistence = computed({
  get(): (typeof colorPersistenceOptions)[number] {
    if (isPhrase) return colorPersistenceBase.value;
    return "Word";
  },
  set(value) {
    colorPersistenceBase.value = value;
  },
});
const curColor = computed({
  get() {
    return colorPersistence.value === "Phrase"
      ? phraseColor.value
      : color.value;
  },
  set(newColor) {
    if (colorPersistence.value === "Phrase") {
      phraseColor.value = newColor;
    } else {
      color.value = newColor;
    }
  },
});
</script>
<style lang="css" scoped>
.EditWord {
  display: flex;
  flex-direction: column;
  &.active {
    outline: 1px solid var(--text-1);
  }
  .textarea {
    grid-column: span 2;
  }
}
.textarea :deep(textarea) {
  field-sizing: content;
  resize: none;
}
.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--size-3);
  /* display: flex;
  flex-wrap: wrap;
  & > * {
    flex-grow: 1;
  } */
}
.color-pickers {
  display: flex;
}
.color-persistence {
  flex-basis: 130px;
  flex-grow: 0;
  flex-shrink: 0;
}
</style>
<template>
  <div class="EditWord">
    <div class="actions">
      <DefinitionSelect
        :wordId="id"
        v-model="definitions"
        v-model:translation="translation"
        @replaceWord="emit('replaceWord', $event)"
        :wordsByHash="wordsByHash"
        @update="emit('updateDefinition', $event)"
        @remove="emit('removeDefinition', $event)"
        :preventSelection="!isPhrase"
        :originalValues="requiredDefs"
        :preventReplacing="!!isEditWord"
      />
      <CategorySelect
        :label="isPhrase ? 'Word Categories' : undefined"
        v-model="categories"
        table="words"
      />
      <div class="color-pickers">
        <VSelect
          v-if="isPhrase"
          class="color-persistence"
          label="Color Level"
          :items="colorPersistenceOptions"
          v-model="colorPersistence"
          hideDetails
          density="compact"
        ></VSelect>
        <ColorSelector v-model="curColor" />
      </div>
      <PageSelect v-if="!isPhrase" v-model="pages" />
      <VTextarea
        v-if="!isPhrase"
        label="Notes"
        class="textarea"
        v-model="context"
      ></VTextarea>
    </div>
    <FormWord
      :modelValue="graphemes"
      @update:modelValue="onUpdateWord"
      @replaceWord="emit('replaceWord', $event)"
      :centerline
    />
  </div>
</template>
