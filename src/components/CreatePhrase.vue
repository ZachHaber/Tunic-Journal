<script setup lang="tsx">
import { computed, reactive, ref, toRaw } from "vue";
import { deepToRaw } from "vuetify/lib/util/helpers.mjs";
import { db } from "../db.ts";
import { toast } from "../helpers.ts";
import { useLiveQuery } from "../queries/dexieVue.ts";
import {
  type Candidate,
  type GlyphWord,
  type Word,
  type WordType,
} from "../types.ts";
import {
  displayDef,
  getInitialGlyph,
  glyphIsEmpty,
  hashWord,
} from "../utils.ts";
import FormWord from "./editors/FormWord.vue";
import Glyphs from "./editors/Glyphs.vue";

const open = ref(false);
const centerline = ref(true);
const hidePlaceholders = ref(false);
const wordEditIndex = ref(0);
const words = reactive<Word[]>([getInitialWord("glyph", -1)]);
const pages = reactive<number[]>([]);
const context = ref("");
const { data: categories, isLoading: categoriesLoading } = useLiveQuery(
  () => db.words.orderBy("categories").uniqueKeys((value) => value as string[]),
  [],
);
const defInput = ref("");
const { data: defWords } = useLiveQuery(
  computed(() => {
    const search = defInput.value;
    return () =>
      db.words
        .where("defs_def")
        // .equalsIgnoreCase("Two")
        .startsWithIgnoreCase(search)
        .distinct()
        .limit(10)
        .toArray((r) => r as GlyphWord[]);
  }),
  [],
);

function getNextId(): number {
  return words.reduce((id, word) => Math.min(id, word.id), 0) - 1;
}
function getInitialWord<T extends WordType>(
  type: T,
  id?: number,
): Word & { type: T } {
  id ??= getNextId();
  switch (type) {
    case "glyph":
      return {
        id,
        glyphs: [],
        defs: [],
        hash: "",
        context: "",
        pages: [],
        categories: [],
        type,
      } as Word & { type: "glyph" & T };
    case "text":
      return {
        id,
        text: "",
        type: "text",
      } as Word & { type: "text" & T };
    default:
      return type;
  }
}
const word = computed(() => words[wordEditIndex.value]);
function onWordUpdate() {
  const word = words[wordEditIndex.value];
  if (word.type === "text") return;
  word.hash = hashWord(word, true);
  if (word.id > 0) {
    // Unlink from existing word if the user changes the glyph!
    word.id = getNextId();
  }
}
function addWord(type: WordType) {
  words.push(getInitialWord(type));
  wordEditIndex.value = words.length - 1;
}
function reset() {
  wordEditIndex.value = 0;
  words.splice(0, words.length, getInitialWord("glyph"));
}
function parseDefinition(input: string): Candidate | undefined {
  const [inputVal, uncertainty] = input.split(/(?=\?+$)/);
  if (!inputVal.length) return;
  return {
    def: inputVal,
    uncertainty: uncertainty?.length ?? 0,
  };
}
function addDefinition(value: CandidateItems[]) {
  const word = words[wordEditIndex.value];
  if (word.type === "text") return;
  console.log(value, JSON.parse(JSON.stringify(word.defs)));
  const overrideValue = value.find(
    (value): value is CandidatePlus => !!value.word,
  );
  if (overrideValue) {
    // Replace the current instance with the selected glyph!
    words[wordEditIndex.value] = JSON.parse(JSON.stringify(overrideValue.word));
    defInput.value = "";
    return;
  }
  defInput.value = "";
}
// const wordDefs = computed(
//   () =>
//     new Set(
//       word.value.type === "glyph" ? word.value.defs.map((def) => def.def) : [],
//     ),
// );
type CandidatePlus = Candidate & { word: GlyphWord };
type CandidateItems =
  | (Candidate & Partial<Omit<CandidatePlus, keyof Candidate>>)
  | CandidatePlus;
const extantDefs = computed(() => {
  const search = defInput.value.toLowerCase();
  return defWords.value.flatMap((word) => {
    const relevantDefs = word.defs.filter((def) =>
      def.def.toLowerCase().startsWith(search),
    );
    return relevantDefs.map<CandidatePlus>((def) => ({
      ...def,
      word,
    }));
  });
});
// const extantDefTexts = computed(
//   () =>
//     new Set(
//       defWords.value.flatMap((word) =>
//         word.defs.map((def) => def.def.toLowerCase()),
//       ),
//     ),
// );
const defItems = computed((): CandidateItems[] => {
  const def = parseDefinition(defInput.value);
  if (!def) return [];
  const extant = extantDefs.value;
  // if (wordDefs.value.has(def.def)) {
  // }
  return [{ ...def }, ...extant];
});

const categorySearch = ref("");
const extantCategories = computed(
  () => new Set(categories.value.map((cat) => cat.toLowerCase())),
);
const categoryItems = computed(() => {
  if (!categorySearch.value) return categories.value;
  const lowerSearch = categorySearch.value.toLowerCase();
  if (extantCategories.value.has(lowerSearch)) {
    return categories.value;
  }
  return categories.value.concat(categorySearch.value);
});

async function deleteWord() {
  const word = words[wordEditIndex.value];
  if (word.type === "glyph" && word.glyphs.length) {
    const result = await toast.prompt({
      title: "Delete Current Word?",
      answers: { Yes: true, No: false },
    });
    if (!result) return;
  }
  words.splice(wordEditIndex.value, 1);
  wordEditIndex.value = Math.min(wordEditIndex.value, words.length - 1);
}
function move(dir: "left" | "right") {
  const newIndex = Math.max(
    Math.min(wordEditIndex.value + (dir === "left" ? -1 : 1), words.length - 1),
    0,
  );
  if (wordEditIndex.value === newIndex) return;
  [words[wordEditIndex.value], words[newIndex]] = [
    words[newIndex],
    words[wordEditIndex.value],
  ];
  wordEditIndex.value = newIndex;
}
async function submit() {
  if (!words.length || words.every((word) => word.type === "text")) {
    toast.warning("Must include a glyph to submit");
    return;
  }
  if (
    words.some(
      (word) =>
        word.type === "glyph" &&
        (!word.glyphs.length ||
          word.glyphs.every((glyph) => glyphIsEmpty(glyph))),
    )
  ) {
    toast.warning("Cannot save empty glyph words");
    return;
  }
  const wordsBase = words.map((word) => deepToRaw(word));
  const wordByHash = wordsBase.reduce((map, word) => {
    if (word.type !== "glyph") return map;
    if (map.has(word.hash)) return map;
    return map.set(word.hash, word);
  }, new Map<string, GlyphWord>());
  // const extantIdsByHash = new Map<string, number>();
  const extantGlyphWords = (await db.words
    .where("hash")
    .anyOf(Array.from(wordByHash.keys()))
    .toArray()) as GlyphWord[];
  const extantWordsByHash = new Map(
    extantGlyphWords.map((word) => [word.hash, word]),
  );
  let nextFakeId = getNextId();
  const mappedWords = Array.from(wordByHash.values()).map((word): GlyphWord => {
    const context = word.context?.trim();
    const extant = extantWordsByHash.get(word.hash);
    if (!extant) {
      if (word.id >= 0) {
        // Turns out this is a new word after all!
        return { ...word, context, id: nextFakeId-- };
      }
      return word;
    }
    const id = extant.id;
    if (id === word.id) {
      // Direct update - the user selected this and knows this is the one
      return word;
    }
    // This is either a new word that turns out to be an existing one
    // Or an existing one that was modified into a new word without re-linking to the
    // correct other existing word
    const wordDefs = word.defs.reduce((map, def) => {
      return map.set(def.def.toLowerCase(), def);
    }, new Map<string, Candidate>());
    const extantDefs = new Set(extant.defs.map((def) => def.def.toLowerCase()));
    const defs = extant.defs
      .map((def) => {
        const wordDef = wordDefs.get(def.def.toLowerCase());
        if (!wordDef) return def;
        return {
          ...def,
          uncertainty: Math.min(wordDef.uncertainty, def.uncertainty),
        };
      })
      .concat(
        word.defs.filter((def) => !extantDefs.has(def.def.toLowerCase())),
      );
    return {
      ...word,
      categories: Array.from(
        new Set(word.categories).union(new Set(extant.categories)),
      ),
      color: word.color ?? extant.color,
      pages: Array.from(
        new Set(word.pages).union(new Set(extant.pages)),
      ).sort(),
      context:
        word.context === extant.context
          ? extant.context
          : word.context && extant.context
            ? extant.context.concat(`\n`, word.context)
            : word.context || extant.context,
      defs,
      id,
    };
  });
  for (const word of mappedWords) {
    // Update the wordByHash map to the mapped words so they'll have the new correct ids!
    wordByHash.set(word.hash, word);
  }
  try {
    await db.transaction("rw", [db.phrases, db.words], async (trans) => {
      const wordsToAddBase = [
        // Split out the glyphs from the text values
        // The text values will always need to be freshly added
        // The words, on the other hand, need to be unique on the hash!
        ...Array.from(wordByHash.values()),
        ...wordsBase.filter((word) => word.type === "text"),
      ];
      // .filter(
      //   (word) =>
      //     word.id < 0 &&
      //     (word.type !== "glyph" || !extantWordsByHash.has(word.hash)),
      // );
      const wordsToAdd = wordsToAddBase.map(({ id, ...word }) => {
        // This is an update to an existing word!
        if (id > 0) return { id, ...word };
        // Otherwise, this is a brand new word! We don't want negative ids in the DB!
        return word;
      });
      console.log(wordsToAdd);
      const result = await trans.words.bulkPut(wordsToAdd, { allKeys: true });
      const addedWords = new Map(
        wordsToAddBase.map((word, index) => [
          word.type === "glyph" ? word.hash : word.id,
          {
            ...word,
            id: result[index],
          },
        ]),
      );
      if (words.length === 1) {
        // Only need to add the single word!
        // It's not a full phrase - that consists of more than 1 word!
        return;
      }
      const wordIds = wordsBase.map((word) => {
        const newId = addedWords.get(
          word.type === "glyph" ? word.hash : word.id,
        )?.id;
        if (!newId) {
          console.info(word);
          throw TypeError(
            `${word.type === "glyph" ? word.hash : word.text} missing its official id!`,
          );
        }
        return newId;
      });
      await db.phrases.add({
        wordIds,
        pages: toRaw(pages),
        centerline: centerline.value,
        context: context.value,
      });
    });
  } catch (error) {
    console.error(error);
    toast.error("Failed to saved submission");
  }
}
</script>
<style scoped>
.title {
  display: flex;
  align-items: center;
}
.word {
  display: flex;
  flex-direction: column;
}
.glyphs {
  display: flex;
}
.phrase {
  display: flex;
  flex-wrap: wrap;
  gap: var(--size-3);
  :is(.glyphs, .text) {
    cursor: pointer;
    &:where(.active) {
      background-color: var(--surface-2);
    }
    &:hover {
      background-color: var(--surface-3);
    }
  }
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
</style>
<template>
  <VBtn @click="open = true">Create <VIcon>mdi-plus</VIcon></VBtn>
  <VDialog v-model="open">
    <VCard>
      <VCardTitle class="title">
        Create {{ words.length > 1 ? "Phrase" : "Word" }}
        <VSpacer />
        <VBtn @click="reset()">Reset</VBtn>
        <VSpacer />
        <VBtn variant="text" icon density="comfortable" @click="open = false"
          ><VIcon>mdi-close</VIcon></VBtn
        >
      </VCardTitle>
      <VCardText>
        <VCheckbox label="Show Centerline" v-model="centerline"></VCheckbox>
        <VCheckbox
          label="Show as Completed"
          v-model="hidePlaceholders"
        ></VCheckbox>
        <VCardActions>
          <VBtn @click="addWord('glyph')" variant="tonal">Add Glyph</VBtn>
          <VBtn @click="addWord('text')" variant="tonal">Add Text Node</VBtn>
          <VBtn
            density="compact"
            icon
            title="Move Word Left"
            @click="move('left')"
            :disabled="wordEditIndex === 0"
            ><VIcon>mdi-arrow-left</VIcon></VBtn
          >
          <VBtn density="compact" icon title="Delete Word" @click="deleteWord"
            ><VIcon>mdi-delete</VIcon></VBtn
          >
          <VBtn
            density="compact"
            icon
            title="Move Word Right"
            @click="move('right')"
            :disabled="wordEditIndex === words.length - 1"
            ><VIcon>mdi-arrow-right</VIcon></VBtn
          >
        </VCardActions>
        <div class="word">
          <template v-if="word.type === 'glyph'">
            <div class="actions">
              <VAutocomplete
                label="Definition"
                hideDetails
                name="definition"
                v-model:search="defInput"
                v-model:modelValue="word.defs"
                @update:modelValue="addDefinition"
                multiple
                chips
                closableChips
                :items="defItems"
                :itemValue="(def) => `${def.def.toLowerCase()}|${def.word?.id}`"
                itemTitle="def"
                returnObject
                density="compact"
                autocomplete="off"
                clearOnSelect
              >
                <template #chip="{ props, item }">
                  <VChip v-bind="props" :text="displayDef(item)"></VChip>
                </template>
                <template #item="{ props, item }">
                  <VListItem v-bind="props" :title="displayDef(item)">
                    <template #append v-if="item.word">
                      <Glyphs
                        :width="20"
                        centerLine
                        readonly
                        :modelValue="item.word.glyphs"
                      />
                    </template>
                  </VListItem>
                </template>
              </VAutocomplete>
              <div>
                <VAutocomplete
                  label="Categories"
                  :items="categoryItems"
                  multiple
                  v-model:search="categorySearch"
                  :loading="categoriesLoading"
                  autoSelectFirst
                  clearOnSelect
                  variant="filled"
                  v-model="word.categories"
                  hideDetails
                  chips
                  closableChips
                  density="compact"
                  autocomplete="off"
                >
                  <template #item="{ props, item }">
                    <VListItem
                      v-bind="props"
                      :prependIcon="
                        extantCategories.has(item.toLowerCase())
                          ? undefined
                          : 'mdi-plus'
                      "
                    ></VListItem>
                  </template>
                  <template #chip="{ props, item }">
                    <VChip
                      v-bind="props"
                      :prependIcon="
                        extantCategories.has(item.toLowerCase())
                          ? undefined
                          : 'mdi-plus'
                      "
                    ></VChip>
                  </template>
                </VAutocomplete>
              </div>
            </div>
            <FormWord
              v-model="word.glyphs"
              @update:modelValue="onWordUpdate"
              :centerline="centerline"
              :hidePlaceholders="hidePlaceholders"
            /> </template
          ><template v-else-if="word.type === 'text'">
            <VTextField
              label="Text"
              hideDetails
              name="text"
              v-model="word.text"
            ></VTextField>
          </template>
        </div>
        <br />
        <div class="phrase">
          <template v-for="(word, wordIndex) of words" :key="wordIndex">
            <VCard class="word">
              <VCardText v-if="word.type === 'glyph'">
                <div>
                  {{
                    word.defs
                      .map(
                        (def) =>
                          `${def.def}${"".padStart(def.uncertainty, "?")}`,
                      )
                      .join("/")
                  }}
                </div>
                <div
                  class="glyphs"
                  :class="{ active: wordIndex === wordEditIndex }"
                  @click="wordEditIndex = wordIndex"
                >
                  <Glyphs
                    :modelValue="
                      word.glyphs.length ? word.glyphs : [getInitialGlyph()]
                    "
                    :centerLine="centerline"
                    readonly
                  />
                </div>
              </VCardText>
              <VCardText
                class="text"
                :class="{ active: wordIndex === wordEditIndex }"
                v-else
                @click="wordEditIndex = wordIndex"
                >{{ word.text }}</VCardText
              >
            </VCard>
          </template>
        </div>
      </VCardText>
      <VCardActions>
        <VBtn
          color="primary"
          variant="elevated"
          :disabled="!words.length"
          @click="submit"
          >Submit {{ words.length <= 1 ? "Word" : "Phrase" }}</VBtn
        >
      </VCardActions>
    </VCard>
  </VDialog>
</template>
