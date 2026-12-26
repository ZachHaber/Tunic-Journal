<script setup lang="tsx">
import { useRoute, useRouter } from "vue-router";
import MainHeader from "../../components/MainHeader.vue";
import { useLiveQuery } from "../../queries/dexieVue.ts";
import { db } from "../../db.ts";
import EditWord from "../../components/editors/EditWord.vue";
import type {
  Candidate,
  Grapheme,
  GlyphWord,
  Phrase,
  Word,
} from "../../types.ts";
import { computed, reactive, ref, watch } from "vue";
import { toast } from "../../helpers.ts";
import { deepToRaw } from "vuetify/lib/util/helpers.mjs";
import {
  filterMap,
  formTranslation,
  getWordUpdate,
  hashWord,
  iteratorFilterMap,
  toRouteLocation,
  zIgnore,
} from "../../utils.ts";
import type {
  RemovedDefsEvent,
  UpdateDefsEvent,
} from "../../components/editors/DefinitionSelect.vue";
import DisplayPhrase from "../../components/editors/DisplayPhrase.vue";
import WordCardDisplay from "../../components/WordCardDisplay.vue";

definePage({
  name: "Edit Word",
  params: {
    path: {
      id: "string",
    },
  },
});
const router = useRouter();
const route = useRoute("Edit Word");
const { data: word, isLoading } = useLiveQuery({
  args: () => route.params.id,
  query(args) {
    return db.words.get(args, (r) => r as GlyphWord);
  },
});
const editWord = ref<GlyphWord>();
/**
 * Maps from the orginal value to its new one!
 */
const defsChanges = ref(new Map<string, string | null>());
watch([word], ([word]) => {
  if (word) {
    editWord.value = reactive(structuredClone(deepToRaw(word)));
    defsChanges.value.clear();
  }
});

watch([word, isLoading], ([word, isLoading]) => {
  if (!isLoading && !word) {
    toast.error(`Word ${route.params.id} not found!`);
    router.replace({ name: "Journal", params: { type: "words" } });
  } else if ((word as Word)?.type === "text") {
    toast.error(`Word ${route.params.id} not a glyph!`);
    router.replace({ name: "Journal", params: { type: "words" } });
  }
});
const wordsByHash = computed(() => new Map<string, GlyphWord>());

function onUpdateGraphemes(graphemes: Grapheme[]) {
  if (!editWord.value) return;
  const hash = hashWord(graphemes);
  editWord.value.graphemes = graphemes;
  editWord.value.hash = hash;
}

const inverseDefsChanges = computed(
  () =>
    new Map(
      iteratorFilterMap(defsChanges.value, ([key, value]) => [value, key]),
    ),
);
function onUpdateDefinitions(e: Candidate[]) {
  if (!editWord.value) return;
  // console.log(e.slice(), editWord.value.defs.slice());
  if (e.length > editWord.value.defs.length) {
    // a new def was added!
    const oldDefs = new Set(
      editWord.value.defs.map((def) => def.def.toLowerCase()),
    );
    const originalDefs = new Map(
      (word.value?.defs ?? []).map((def) => [def.def.toLowerCase(), def.def]),
    );
    const newOriginalDefs = e.filter((def) => {
      const lower = def.def.toLowerCase();
      return !oldDefs.has(lower) && originalDefs.has(lower);
    });
    for (const def of newOriginalDefs) {
      const ogDef = originalDefs.get(def.def.toLowerCase())!;
      if (def.def === ogDef) {
        defsChanges.value.delete(def.def);
      } else {
        defsChanges.value.set(ogDef, def.def);
      }
    }
  }
  // editWord.value.defs = e;
}
function updateDefinition(e: UpdateDefsEvent) {
  if (!editWord.value) return;
  editWord.value.defs = editWord.value.defs.with(e.index, e.def);
  const ogDef = inverseDefsChanges.value.get(e.oldDef.def);
  if (ogDef) {
    defsChanges.value.set(ogDef, e.def.def);
    return;
  }
  if (word.value?.defs.find((def) => def.def === e.oldDef.def)) {
    // This is an ogDef, just not one that has been set before
    defsChanges.value.set(e.oldDef.def, e.def.def);
  }
}
function removeDefinition(e: RemovedDefsEvent) {
  if (!editWord.value) return;
  editWord.value.defs = e.defs;
  const removedOgDefs = filterMap(
    e.removedDefs,
    (def) => inverseDefsChanges.value.get(def.def) ?? zIgnore,
  );
  for (const ogDef of removedOgDefs) {
    defsChanges.value.set(ogDef, null);
  }
}
const showExisting = ref<GlyphWord>();
async function onSubmit(saveAs = false) {
  if (!editWord.value || !word.value) return;
  if (editWord.value.id !== route.params.id) {
    toast.error(
      "Error: Edit word somehow disconnected from the word that is being edited!",
    );
    return;
  }
  const edited = structuredClone(deepToRaw(editWord.value));
  const hashChanged = word.value.hash !== edited.hash;
  if (saveAs && !hashChanged) {
    toast.error(
      "Error: Must change the glyph if you are going to save as a new glyph!",
    );
    return;
  }
  const existingData = hashChanged
    ? await db.words
        .where("hash")
        .equals(edited.hash)
        .filter((x) => (saveAs ? true : x.id !== route.params.id))
        .first((r) => r as GlyphWord | undefined)
    : undefined;
  if (existingData) {
    showExisting.value = existingData;
    return;
  }
  if (saveAs) {
    // create new
    const { id, ...newWord } = edited;
    try {
      const newId = await db.words.add(newWord);
      router.push({ name: "View Word", params: { id: newId } });
      return;
    } catch (error) {
      toast.error("Failed to add new word to DB!");
      console.error(error);
      return;
    }
  }
  const id = route.params.id;
  try {
    await db.transaction("rw", ["phrases", "words"], async (tx) => {
      const existingPhrases = await tx.phrases
        .where("wordIds")
        .equals(id)
        .toArray();
      const updatedPhrases = filterMap(existingPhrases, (phrase) => {
        const indices = new Set(
          filterMap(phrase.wordIds, (wordId, index) =>
            wordId === id ? index : zIgnore,
          ),
        );
        const updates: Partial<Omit<Phrase, "id">> = {
          updatedDate: new Date().toISOString(),
        };
        if (hashChanged) {
          updates.wordHashes = phrase.wordHashes.map((hash, index) =>
            indices.has(index) ? edited.hash : hash,
          );
        }
        if (defsChanges.value.size) {
          let translationsChanged = false;
          const translations = defsChanges.value.size
            ? phrase.translations.map((def, index) => {
                if (!indices.has(index)) return def;
                if (!def) return def;
                const newDef = defsChanges.value.get(def);
                if (newDef === undefined) return def;
                translationsChanged = true;
                return newDef || "";
              })
            : phrase.translations;
          if (translationsChanged) {
            updates.translations = translations;
            updates.translation = formTranslation(translations);
          }
        }
        if (Object.keys(updates).length === 1) {
          return zIgnore;
        }
        return {
          key: phrase.id,
          changes: updates,
        };
      });
      if (updatedPhrases.length) {
        await tx.phrases.bulkUpdate(updatedPhrases);
      }
      const update = getWordUpdate(edited, word.value);
      if (update) {
        const { id, ...changes } = update;
        await tx.words.update(id, changes);
      }
      toast.success("Changes Saved Successfully");
    });
    router.push({ name: "View Word", params: { id } });
  } catch (error) {
    toast.error("Failed to save changes to DB!");
    console.error(error);
    return;
  }
}
</script>
<style lang="css" scoped>
.title {
  display: flex;
  align-items: center;
  gap: var(--size-1);
  flex-wrap: wrap;
}
.title :deep(.glyphs) {
  display: flex;
  max-width: calc(100dvw - 16px * 4);
}
</style>
<template>
  <div>
    <MainHeader
      title="Dictionary"
      :logoTo="{ name: 'View Word', params: route.params }"
    />
    <VCard v-if="word && editWord">
      <VCardTitle class="title">
        <VSpacer />
        Editing
        <DisplayPhrase
          v-if="word"
          :words="[word]"
          centerline
          :translations="[]"
          showPossibleTranslations
          :colors="[]"
        />
        <VIcon>mdi-arrow-right</VIcon>
        <DisplayPhrase
          v-if="editWord"
          :words="[editWord]"
          centerline
          :translations="[]"
          showPossibleTranslations
          :colors="[]"
        />
        <VSpacer />
      </VCardTitle>
      <VCardText>
        <EditWord
          v-if="editWord"
          :id="editWord.id"
          v-model:categories="editWord.categories"
          v-model:color="editWord.color"
          v-model:context="editWord.context"
          v-model:definitions="editWord.defs"
          @update:definitions="onUpdateDefinitions"
          v-model:pages="editWord.pages"
          :graphemes="editWord.graphemes"
          @update:graphemes="onUpdateGraphemes"
          :wordsByHash="wordsByHash"
          @removeDefinition="removeDefinition"
          @updateDefinition="updateDefinition"
          isEditWord
        ></EditWord>
      </VCardText>
      <VCardActions>
        <VBtn color="primary" variant="elevated" @click="onSubmit()">Save</VBtn>
        <VBtn
          variant="elevated"
          @click="onSubmit(true)"
          :disabled="word.hash === editWord.hash"
          >Save as New Glyph</VBtn
        >
      </VCardActions>
    </VCard>
    <VDialog
      :modelValue="!!showExisting"
      @update:modelValue="showExisting = undefined"
    >
      <VCard>
        <VCardTitle>Glyph already exists. Edit that one instead?</VCardTitle>
        <VCardText v-if="showExisting">
          <WordCardDisplay :word="showExisting" />
        </VCardText>
        <VCardActions>
          <VBtn @click="showExisting = undefined">No</VBtn>
          <VSpacer />
          <VBtn
            v-if="showExisting"
            :to="
              toRouteLocation({
                name: 'Edit Word',
                params: { id: showExisting.id },
              })
            "
            @click="showExisting = undefined"
            >Yes</VBtn
          >
        </VCardActions>
      </VCard>
    </VDialog>
  </div>
</template>
