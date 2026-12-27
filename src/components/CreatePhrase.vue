<script setup lang="ts">
import { computed, ref, toRaw, watch } from "vue";
import { useRouter, type RouteLocationRaw } from "vue-router";
import { deepToRaw } from "vuetify/lib/util/helpers.mjs";
import { db, type FullPhrase } from "../db.ts";
import { toast } from "../helpers.ts";
import { useLiveQuery } from "../queries/dexieVue.ts";
import {
  type Candidate,
  type Grapheme,
  type GlyphWord,
  type ReplaceWordEvent,
  type TextWord,
  type Word,
  type WordType,
} from "../types.ts";
import {
  Color,
  displayDef,
  emptyGraphemeHash,
  filterMap,
  formTranslation,
  getPhraseUpdate,
  getWordUpdateBase,
  glyphMime,
  hashRegex,
  hashWord,
  invertHashGraphemes,
  iteratorFilterMap,
  zIgnore,
} from "../utils.ts";
import CategorySelect from "./editors/CategorySelect.vue";
import ColorSelector from "./editors/ColorSelector.vue";
import type {
  RemovedDefsEvent,
  UpdateDefsEvent,
} from "./editors/DefinitionSelect.vue";
import DisplayPhrase from "./editors/DisplayPhrase.vue";
import PageSelect from "./editors/PageSelect.vue";
import EditWord from "./editors/EditWord.vue";
import { usePalleteData } from "../utils/injections.ts";
import Glyphs from "./editors/Glyphs.vue";

const {
  fullPhrase,
  returnTo,
  defaultIsPhrase = false,
  defaultGlyphHash,
} = defineProps<{
  fullPhrase?: FullPhrase;
  returnTo?: RouteLocationRaw;
  defaultIsPhrase?: boolean;
  defaultGlyphHash?: string;
}>();

const router = useRouter();

const { open: palleteOpen, graphemes: palleteGraphemes } = usePalleteData();

const centerline = ref(fullPhrase?.centerline ?? true);
const wordEditIndex = ref(0);
const isPhrase = ref(!!fullPhrase?.id || defaultIsPhrase);
/**
 * By hash for extant words,
 * by negative id for new words
 */
const wordData = ref(
  new Map<string, GlyphWord>([
    [
      "-1",
      getInitialWord(
        "glyph",
        "-1",
        invertHashGraphemes(defaultGlyphHash ?? ""),
      ),
    ],
  ]),
);
// const words = reactive<Word[]>([getInitialWord("glyph", -1)]);
const pages = ref<number[]>(fullPhrase?.pages.slice() ?? []);
const context = ref<string | null>(fullPhrase?.context ?? null);
const categories = ref<string[]>(fullPhrase?.categories.slice() ?? []);
const wordList = ref<
  ({ id: string; originalId: string; hash: string } & (
    | {
        type: "glyph";
        data: {
          color: Color | undefined;
          translations: Record<string, string | null>;
        };
      }
    | { type: "text"; data: TextWord }
  ))[]
>([
  {
    id: "-1",
    originalId: "-1",
    type: "glyph",
    hash: wordData.value.get("-1")?.hash ?? "",
    data: { color: undefined, translations: {} },
  },
]);
function resetToFullPhrase(phrase: FullPhrase) {
  centerline.value = phrase.centerline;
  wordEditIndex.value = 0;
  isPhrase.value = true;
  pages.value = phrase.pages.slice();
  context.value = phrase.context;
  categories.value = phrase.categories.slice();

  wordData.value.clear();
  wordList.value = [];
  for (const [index, word] of phrase.words.entries()) {
    if (word.type === "text") {
      wordList.value.push({
        data: structuredClone(deepToRaw(word)),
        hash: "",
        id: word.id,
        originalId: word.id,
        type: word.type,
      });
    } else {
      if (!wordData.value.has(word.hash)) {
        wordData.value.set(word.hash, structuredClone(deepToRaw(word)));
      }
      const id = getNextId();
      wordList.value.push({
        type: "glyph",
        id: word.id,
        hash: word.hash,
        originalId: id,
        data: {
          color: phrase.colors[index],
          translations: {
            [word.id]: phrase.translations[index] || null,
          },
        },
      });
      const newWord = getInitialWord("glyph", id);
      newWord.graphemes = structuredClone(deepToRaw(word.graphemes));
      newWord.createdDate = new Date().toISOString();
      newWord.updatedDate = new Date().toISOString();
      wordData.value.set(id, newWord);
    }
  }
}
watch(
  () => fullPhrase,
  (fullPhrase) => {
    if (!fullPhrase) return;
    resetToFullPhrase(fullPhrase);
  },
  { immediate: true },
);

const wordIdsInUse = computed(
  () =>
    new Set(
      filterMap(wordList.value, (word) =>
        word.type === "glyph" ? word.id : zIgnore,
      ),
    ),
);
const wordsByHash = computed(
  () =>
    new Map(
      iteratorFilterMap(wordData.value.values(), (word) =>
        !isTempId(word.id) || wordIdsInUse.value.has(word.id)
          ? ([word.hash, word] as const)
          : zIgnore,
      ),
    ),
);
const { data: extantWords } = useLiveQuery({
  defaultValue: [],
  args() {
    return Array.from(wordData.value.values())
      .filter((word) => word.type === "glyph")
      .map((word) => word.hash);
  },
  query: (args) => db.words.where("hash").anyOf(args).toArray(),
});
const extantWordsByHash = computed(
  () =>
    new Map(
      filterMap(extantWords.value, (word) =>
        word.type === "glyph" ? ([word.hash, word] as const) : zIgnore,
      ),
    ),
);

const words = computed(() =>
  wordList.value.map((word) => {
    if (word.type === "text") return word.data;
    if (!word.hash || word.hash === emptyGraphemeHash) {
      // Override this for an empty word
      // So that creating multiple glyphs at once doesn't mess with people!
      return !isTempId(word.id)
        ? wordData.value.get(word.originalId)!
        : wordData.value.get(word.id)!;
    }
    let byHash =
      wordsByHash.value.get(word.hash) ??
      extantWordsByHash.value.get(word.hash);
    if (byHash) {
      if (byHash.id === word.originalId) {
        byHash = extantWordsByHash.value.get(word.hash);
      }
    }
    return byHash ?? wordData.value.get(word.originalId)!;
  }),
);
const colors = computed(() => wordList.value.map((entry) => entry.data.color));
const translations = computed(() =>
  wordList.value.map((entry, wordIndex) => {
    if (!isPhrase.value) return undefined;
    if (entry.type === "text") return undefined;
    const word = words.value[wordIndex] as GlyphWord;
    const def = word.defs.find(
      (def) => def.def === entry.data.translations[word.id],
    );
    return def ? displayDef(def) : undefined;
  }),
);
function isTempId(id: string) {
  return id[0] === "-";
}
function getNextId(): string {
  return `${
    Math.min(
      ...wordList.value.map((word) => Number.parseInt(word.originalId, 10)),
      0,
    ) - 1
  }`;
}
function getInitialWord<T extends WordType>(
  type: T,
  id?: string,
  graphemes: Grapheme[] = [],
): Word & { type: T } {
  id ??= getNextId();
  const similar = {
    id,
    createdDate: new Date().toISOString(),
    updatedDate: new Date().toISOString(),
  } satisfies Partial<Word>;
  switch (type) {
    case "glyph":
      return {
        hash: graphemes.map((grapheme) => grapheme.hash).join("|"),
        ...similar,
        defs: [],
        context: "",
        pages: [],
        categories: [],
        type,
        graphemes,
      } as Word & { type: "glyph" & T };
    case "text":
      return {
        text: "",
        ...similar,
        type: "text",
      } as Word & { type: "text" & T };
    default:
      return type;
  }
}
const listEntry = computed(() => wordList.value[wordEditIndex.value]);
const word = computed(() => words.value[wordEditIndex.value]);
function onUpdateWord(graphemes: Grapheme[]) {
  const hash = hashWord(graphemes);
  const wordIndex = wordEditIndex.value;
  const listEntry = wordList.value[wordIndex];
  const extant =
    hash === ""
      ? wordData.value.get(listEntry.originalId)
      : wordsByHash.value.get(hash) || extantWordsByHash.value.get(hash);
  if (listEntry.type === "text") return;
  const baseWord = wordData.value.get(listEntry.originalId);
  if (!baseWord) return;
  baseWord.graphemes = graphemes;
  baseWord.hash = hash;
  const updatedListEntry = { ...listEntry, hash };
  if (!extant) {
    if (listEntry.id !== listEntry.originalId) {
      // This is no longer linked to an existing word!
      updatedListEntry.id = listEntry.originalId;
    }
    wordList.value[wordIndex] = updatedListEntry;
    return;
  }
  if (listEntry.id !== extant.id) {
    updatedListEntry.id = extant.id;
  }
  wordList.value[wordIndex] = updatedListEntry;
}
function addWord(type: WordType) {
  const wordIndex = wordEditIndex.value;
  let listEntry: (typeof wordList.value)[number];
  if (type === "text") {
    const data = getInitialWord(type);
    listEntry = {
      id: data.id,
      originalId: data.id,
      data,
      hash: "",
      type: "text",
    };
  } else {
    const word = getInitialWord(type);
    listEntry = {
      id: word.id,
      originalId: word.id,
      hash: word.hash,
      type: "glyph",
      data: {
        color: undefined,
        translations: {},
      },
    };
    wordData.value.set(word.id, word);
  }
  wordList.value.splice(wordIndex + 1, 0, listEntry);
  wordEditIndex.value = wordIndex + 1;
}
async function reset({
  phrase = false,
  prompt,
}: { phrase?: boolean; prompt?: boolean } = {}) {
  if (prompt) {
    const result = await toast.prompt({
      title: "Are you sure?",
      answers: {
        Yes: true,
        No: false,
      },
    });
    if (!result) return;
  }
  if (fullPhrase) {
    resetToFullPhrase(fullPhrase);
  } else {
    wordEditIndex.value = 0;
    const word = getInitialWord(
      "glyph",
      undefined,
      invertHashGraphemes(defaultGlyphHash ?? ""),
    );
    wordData.value.clear();
    wordData.value.set(word.id, word);
    wordList.value = [
      {
        type: "glyph",
        hash: word.hash,
        id: word.id,
        originalId: word.id,
        data: {
          color: undefined,
          translations: {},
        },
      },
    ];

    isPhrase.value = phrase;
    pages.value = [];
    context.value = "";
    categories.value = [];
  }
}

function updateDefinitions(value: Candidate[]) {
  const { key, word } = getEditWordReference();
  // const prevTranslations = word.defs.
  wordData.value.set(key, { ...word, defs: value });
  // const sharedEntries = wordList.value.filter(entry=>entry.id===word.id);
  // const translations =
}
function replaceWordByDef(overrideValue: ReplaceWordEvent) {
  const wordIndex = wordEditIndex.value;
  const entry = wordList.value[wordIndex];
  if (entry.type === "text") return;
  if (
    !isTempId(overrideValue.word.id) &&
    !wordData.value.has(overrideValue.word.hash)
  ) {
    wordData.value.set(
      overrideValue.word.hash,
      structuredClone(deepToRaw(overrideValue.word)),
    );
  }
  wordList.value[wordIndex] = {
    ...entry,
    hash: overrideValue.word.hash,
    id: overrideValue.word.id,
    data: {
      ...entry.data,
      translations: overrideValue.def
        ? {
            ...entry.data.translations,
            [overrideValue.word.id]: overrideValue.def.def,
          }
        : entry.data.translations,
    },
  };
}
function removeDefinition({ defs, removedDefs }: RemovedDefsEvent) {
  const { key, word } = getEditWordReference();
  const removedSet = new Set(removedDefs.map((def) => def.def));
  wordData.value.set(key, { ...word, defs });
  let wordListChanged = false;
  const updatedWordList = wordList.value.map((entry) => {
    if (entry.type === "text" || entry.id !== word.id) return entry;
    if (!removedSet.has(entry.data.translations[word.id] as string))
      return entry;
    wordListChanged = true;
    return {
      ...entry,
      translations: {
        ...entry.data.translations,
        [word.id]: null,
      },
    };
  });
  if (wordListChanged) {
    wordList.value = updatedWordList;
  }
}
function updateDefinition(value: UpdateDefsEvent) {
  const { key, word } = getEditWordReference();
  const { def: newDef, index: defIndex, oldDef } = value;
  const defs = word.defs.map(
    (def, index): Candidate => (defIndex === index ? newDef : def),
  );
  wordData.value.set(key, { ...word, defs });
  let wordListChanged = false;
  const updatedWordList = wordList.value.map((entry) => {
    if (entry.type === "text" || entry.id !== word.id) return entry;
    if (entry.data.translations[word.id] !== oldDef.def) return entry;
    wordListChanged = true;
    return {
      ...entry,
      translations: {
        ...entry.data.translations,
        [word.id]: value.def.def,
      },
    };
  });
  if (wordListChanged) {
    wordList.value = updatedWordList;
  }
}

async function deleteWord() {
  const wordIndex = wordEditIndex.value;
  const entry = wordList.value[wordIndex];
  if (entry.type === "glyph" && entry.hash.length) {
    const result = await toast.prompt({
      title: "Delete Current Word?",
      answers: { Yes: true, No: false },
    });
    if (!result) return;
  }
  const id = entry.originalId;
  const sharedWords = wordList.value.filter(
    (word) => word.type === "glyph" && word.id === id && word.originalId !== id,
  );
  let newSharedId: string | undefined;
  for (const shared of sharedWords) {
    // These all pointed to this entry that is being deleted for their data!
    // Due to sharing the same hash!
    if (!newSharedId) {
      newSharedId ||= shared.originalId;
      const deletedWord = wordData.value.get(entry.originalId)!;
      wordData.value.set(newSharedId, { ...deletedWord, id: newSharedId });
    }
    shared.id = newSharedId;
    if (shared.type === "glyph") {
      if (
        shared.data.translations[id] !== shared.data.translations[newSharedId]
      ) {
        shared.data.translations[newSharedId] = shared.data.translations[id];
      }
      delete shared.data.translations[id];
    }
  }
  wordData.value.delete(entry.originalId);

  if (wordList.value.length === 1) {
    const word = getInitialWord("glyph");
    wordList.value[0] = {
      id: word.id,
      originalId: word.id,
      type: "glyph",
      hash: word.hash,
      data: {
        color: undefined,
        translations: {},
      },
    };
    wordData.value.set(word.id, word);
  } else {
    wordList.value.splice(wordIndex, 1);
    wordEditIndex.value = Math.min(wordIndex, wordList.value.length - 1);
  }
}
function move(dir: "left" | "right") {
  const wordIndex = wordEditIndex.value;
  const newIndex = Math.max(
    Math.min(wordIndex + (dir === "left" ? -1 : 1), wordList.value.length - 1),
    0,
  );
  if (wordIndex === newIndex) return;
  [wordList.value[wordIndex], wordList.value[newIndex]] = [
    wordList.value[newIndex],
    wordList.value[wordIndex],
  ];
  wordEditIndex.value = newIndex;
}
function getEditWordReference(): {
  key: string;
  word: GlyphWord;
  /**
   * The index of the original wordEditIndex
   */
  editIndex: number;
} {
  const wordIndex = wordEditIndex.value;
  const entry = wordList.value[wordIndex];
  if (!isTempId(entry.id) || !isTempId(words.value[wordIndex].id)) {
    if (!wordData.value.has(entry.hash)) {
      const extantWord = extantWordsByHash.value.get(entry.hash)!;
      if (!extantWord)
        throw new TypeError(
          `Extant word missing for id=${entry.id} ${entry.hash}`,
        );
      wordData.value.set(entry.hash, structuredClone(deepToRaw(extantWord)));
    }
    if (entry.id !== words.value[wordIndex].id) {
      wordList.value[wordIndex] = { ...entry, id: words.value[wordIndex].id };
    }
    return {
      word: wordData.value.get(entry.hash)!,
      key: entry.hash,
      editIndex: wordIndex,
    };
  }
  if (entry.hash === "") {
    return {
      word: wordData.value.get(entry.originalId)!,
      key: entry.originalId,
      editIndex: wordIndex,
    };
  }
  return {
    word: wordData.value.get(entry.id)!,
    key: entry.id,
    editIndex: wordIndex,
  };
}

function onColorChange(color: Color | undefined) {
  const { key, word } = getEditWordReference();
  wordData.value.set(key, { ...word, color: color || undefined });
}
function onContextChange(context: string | null) {
  const { key, word } = getEditWordReference();
  wordData.value.set(key, { ...word, context: context || null });
}
function onWordPagesChanged(pages: number[]) {
  const { key, word } = getEditWordReference();
  wordData.value.set(key, { ...word, pages });
}
function onWordCategoriesChanged(categories: string[]) {
  const { key, word } = getEditWordReference();
  wordData.value.set(key, { ...word, categories });
}

async function submit() {
  if (
    !wordList.value.length ||
    wordList.value.every((word) => word.type === "text")
  ) {
    toast.warning("Must include a glyph to submit");
    return;
  }
  if (
    wordList.value.some(
      (word) =>
        word.type === "glyph" &&
        (!word.hash || word.hash === emptyGraphemeHash),
    )
  ) {
    toast.warning("Cannot save empty glyph words");
    return;
  }
  const list = wordList.value;
  const wordsBase = words.value.map((word) => {
    if (!word) {
      toast.error(
        "Something went wrong setting up the words. Please refresh and try again!",
      );
      console.info({
        entry: deepToRaw(word),
        wordData: deepToRaw(wordData.value),
        list: deepToRaw(list),
      });
      throw new TypeError("Missing word for entry");
    }
    return deepToRaw(word);
  });
  const translationList = isPhrase
    ? list.map((entry, index) => {
        if (entry.type === "text") return entry.data.text;
        const word = wordsBase[index] as GlyphWord;
        // If a word doesn't actually have the translation as a def associated with the word
        // then it is likely something that wasn't cleaned up previously!
        // or something else went wrong
        // but it definitely shouldn't be part of the phrase's translation!
        const translation = entry.data.translations[word.id];
        const def = translation
          ? word.defs.find((def) => def.def === translation)
          : null;
        return def?.def || "";
      })
    : [];
  const colorsList = isPhrase
    ? list.map((entry) => {
        return entry.data.color;
      })
    : [];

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
  const mappedWords = Array.from(wordByHash.values()).map((word): GlyphWord => {
    const extant = extantWordsByHash.get(word.hash);
    if (!extant) {
      if (!isTempId(word.id)) {
        console.info({ word });
        throw new Error(`Glyph Word id ${word.id} had glyphs changed somehow!`);
      }
      const wordOverrides: Partial<GlyphWord> = {};
      if (isPhrase.value) {
        wordOverrides.context = undefined;
        wordOverrides.pages = [];
      } else {
        wordOverrides.context = word.context?.trim() || undefined;
      }
      return { ...word, ...wordOverrides };
    }
    const id = extant.id;
    if (!isTempId(word.id) && id !== word.id) {
      console.info({ word, extant });
      throw new Error(
        `Glyph Word id ${word.id} somehow maps to a different word!`,
      );
    }
    // Direct update - the user selected this and knows this is the one
    return { ...word, updatedDate: new Date().toISOString() };
    // // This is either a new word that turns out to be an existing one
    // // Or an existing one that was modified into a new word without re-linking to the
    // // correct other existing word
    // const wordDefs = word.defs.reduce((map, def) => {
    //   return map.set(def.def.toLowerCase(), def);
    // }, new Map<string, Candidate>());
    // const extantDefs = new Set(extant.defs.map((def) => def.def.toLowerCase()));
    // const defs = extant.defs
    //   .map((def) => {
    //     const wordDef = wordDefs.get(def.def.toLowerCase());
    //     if (!wordDef) return def;
    //     return {
    //       ...def,
    //       uncertainty: Math.min(wordDef.uncertainty, def.uncertainty),
    //     };
    //   })
    //   .concat(
    //     word.defs.filter((def) => !extantDefs.has(def.def.toLowerCase())),
    //   );
    // return {
    //   ...word,
    //   categories: Array.from(
    //     new Set(word.categories).union(new Set(extant.categories)),
    //   ),
    //   color: word.color ?? extant.color,
    //   pages: Array.from(
    //     new Set(word.pages).union(new Set(extant.pages)),
    //   ).sort(),
    //   context:
    //     word.context === extant.context
    //       ? extant.context
    //       : word.context && extant.context
    //         ? extant.context.concat(`\n`, word.context)
    //         : word.context || extant.context,
    //   defs,
    //   id,
    // };
  });
  for (const word of mappedWords) {
    // Update the wordByHash map to the mapped words so they'll have the new correct ids!
    wordByHash.set(word.hash, word);
  }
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
  const oldTextWordsById = new Map(
    filterMap(fullPhrase?.words ?? [], (word) =>
      word.type === "glyph" ? zIgnore : [word.id, word],
    ),
  );
  const [wordsToAdd, wordsToUpdate] = wordsToAddBase.reduce<
    [Word[], { key: string; changes: Partial<Word> }[]]
  >(
    (acc, { id, ...word }) => {
      // This is an update to an existing word!
      if (!isTempId(id)) {
        if (word.type === "text") {
          const changes = getWordUpdateBase(word, oldTextWordsById.get(id));
          if (changes) {
            acc[1].push({ key: id, changes });
          }
        } else {
          const changes = getWordUpdateBase(
            word,
            extantWordsByHash.get(word.hash),
          );
          if (changes) {
            acc[1].push({ key: id, changes });
          }
        }
      } else {
        // Otherwise, this is a brand new word! We don't want temporary ids in the DB!
        acc[0].push({ id, ...word });
      }
      return acc;
    },
    [[], []],
  );
  try {
    let navId: string = "";
    await db.transaction("rw", [db.phrases, db.words], async (trans) => {
      // console.log(wordsToAdd);
      await trans.words.bulkUpdate(wordsToUpdate);
      const result = await trans.words.bulkPut(
        wordsToAdd.map(({ id, ...word }) => word),
        { allKeys: true },
      );
      const addedWords = new Map(
        wordsToAdd.map((word, index) => [
          word.type === "glyph" ? word.hash : word.id,
          {
            ...word,
            id: result[index],
          },
        ]),
      );
      navId = result[0];
      if (isPhrase.value) {
        // Only need to save the phrase if its actually a phrase!
        const wordIds = list.map((word) => {
          if (!isTempId(word.id)) return word.id;
          const newId = addedWords.get(
            word.type === "glyph" ? word.hash : word.id,
          )?.id;
          if (!newId) {
            console.info(word);
            toast.error(
              `${word.type === "glyph" ? word.hash : word.data.text} missing its official id!`,
            );
            throw TypeError(
              `${word.type === "glyph" ? word.hash : word.data.text} missing its official id!`,
            );
          }
          return newId;
        });
        const newWordIds = new Set(wordIds);
        const textNodesToRemove =
          fullPhrase?.words.filter(
            (word) =>
              word.type === "text" &&
              !isTempId(word.id) &&
              !newWordIds.has(word.id),
          ) ?? [];
        const translation = formTranslation(translationList);
        if (fullPhrase?.id) {
          const update = getPhraseUpdate(
            {
              id: fullPhrase?.id,
              wordIds,
              wordHashes: Array.from(wordByHash.keys()),
              pages: toRaw(pages.value),
              centerline: centerline.value,
              context: context.value?.trim() || null,
              categories: toRaw(categories.value),
              translation,
              translations: translationList,
              colors: colorsList,
              createdDate: new Date().toISOString(),
              updatedDate: new Date().toISOString(),
            },
            fullPhrase,
          );
          navId = fullPhrase.id;
          if (update) {
            const { id, ...changes } = update;
            await db.phrases.update(id, changes);
          }
        } else {
          navId = await db.phrases.put({
            id: fullPhrase?.id,
            wordIds,
            wordHashes: Array.from(wordByHash.keys()),
            pages: toRaw(pages.value),
            centerline: centerline.value,
            context: context.value?.trim() || null,
            categories: toRaw(categories.value),
            translation,
            translations: translationList,
            colors: colorsList,
            createdDate: new Date().toISOString(),
            updatedDate: new Date().toISOString(),
          });
        }
        if (textNodesToRemove.length) {
          await db.words.bulkDelete(textNodesToRemove.map((word) => word.id));
        }
      }
    });
    const wasPhrase = isPhrase.value;
    const promptResult = fullPhrase
      ? false
      : await toast.prompt({
          title: `Saved ${isPhrase.value ? "Phrase" : "Word"}! Create Another?`,
          answers: {
            Yes: true,
            No: false,
          },
        });
    reset({
      prompt: false,
      phrase: wasPhrase,
    });
    if (!promptResult) {
      if (isPhrase.value) {
        router.push(
          returnTo ?? {
            name: "Journal",
            params: { type: "phrases" },
            hash: `#${navId}`,
          },
        );
      } else {
        router.push({ name: "View Word", params: { id: navId } });
      }
    }
  } catch (error) {
    console.info({ wordsToAdd });
    console.error(error);
    toast.error("Failed to saved submission");
  }
}
function convertToPhrase() {
  if (wordList.value.length !== 1) return;
  const entry = wordList.value[0];
  // This is an existing word
  const word = wordsByHash.value.get(entry.hash);
  if (!word) {
    reset();
    isPhrase.value = !isPhrase.value;
    return;
  }
  if (isPhrase.value) {
    isPhrase.value = false;
    if (!isTempId(entry.id)) {
      const original = extantWordsByHash.value.get(entry.hash);
      if (!original) return;
      word.context = original.context;
      word.pages = original.pages.slice();
      pages.value = [];
      context.value = null;
    } else {
      word.pages = pages.value;
      word.context = context.value;
      pages.value = [];
      context.value = null;
    }
  } else {
    isPhrase.value = true;
    if (isTempId(entry.id)) {
      pages.value = word.pages;
      context.value = word.context;
      word.pages = [];
      word.context = null;
    } else {
      const original = extantWordsByHash.value.get(entry.hash);
      if (!original) return;
      if (word.context !== original.context) {
        context.value = word.context;
        word.context = original.context;
      }
      if (word.pages.join(",") !== original.pages.join(",")) {
        pages.value = word.pages.slice();
        word.pages = original.pages.slice();
      }
    }
  }
}
function duplicateWord() {
  if (!isPhrase.value) return;
  const entry = wordList.value[wordEditIndex.value];
  if (entry.type === "text") {
    const id = getNextId();
    wordList.value.push({
      id,
      originalId: id,
      data: { ...entry.data },
      type: entry.type,
      hash: "",
    });
    return;
  }
  const { word } = getEditWordReference();
  const id = getNextId();
  wordList.value.push({
    id: word.id,
    originalId: id,
    type: entry.type,
    data: structuredClone(deepToRaw(entry.data)),
    hash: entry.hash,
  });
  wordData.value.set(id, {
    graphemes: structuredClone(deepToRaw(word.graphemes)),
    hash: word.hash,
    color: word.color,
    categories: [],
    defs: [],
    id,
    pages: [],
    type: "glyph",
    context: null,
    createdDate: new Date().toISOString(),
    updatedDate: new Date().toISOString(),
  });
}
function searchCurrentGlyph() {
  if (word.value.type !== "glyph") return;
  palleteGraphemes.value = structuredClone(
    deepToRaw(word.value.graphemes.slice(0, 2)),
  );
  palleteOpen.value = true;
}
const defaultGlyph = computed(() =>
  invertHashGraphemes(defaultGlyphHash ?? ""),
);

async function paste() {
  if (word.value.type !== "glyph") return;
  const [item] = await navigator.clipboard.read();
  if (!item) return;
  if (item.types.includes(glyphMime)) {
    const result = await item.getType(glyphMime).then((blob) => blob.text());
    if (hashRegex.test(result)) {
      onUpdateWord(invertHashGraphemes(result));
    } else {
      toast.error(`Invalid glyph pasted! ${result}`);
    }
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
  &.active {
    outline: 1px solid var(--text-1);
  }
  .textarea {
    grid-column: span 2;
  }
}
.glyphs {
  display: flex;
}
.text:not(.glyph-translation) {
  align-content: center;
  font-size: 2em;
  /* font-weight: 400; */
}
.phrase {
  display: flex;
  flex-wrap: wrap;
  gap: var(--size-3);
  :is(.glyphs, .word-text) {
    cursor: pointer;
    &:hover {
      background-color: var(--surface-2);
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
.textarea :deep(textarea) {
  field-sizing: content;
  resize: none;
}
.color-pickers {
  display: flex;
}
.color-persistence {
  flex-basis: 130px;
  flex-grow: 0;
  flex-shrink: 0;
}
.controls {
  padding-top: 0;
  margin-top: var(--size-1);
}
.saveActions {
  justify-content: flex-end;
  .left-handed & {
    justify-content: flex-start;
  }
}
</style>
<template>
  <VCard>
    <VCardTitle class="title">
      {{ fullPhrase ? "Update" : "Create" }} {{ isPhrase ? "Phrase" : "Word" }}
      <VSpacer />
      <VBtn @click="reset()"
        >Reset<template v-if="defaultGlyphHash">
          to &nbsp;<Glyphs
            :centerline
            :modelValue="defaultGlyph"
            :width="15" /></template
      ></VBtn>
      <VSpacer />
      <VBtn
        @click="convertToPhrase()"
        v-if="
          !fullPhrase &&
          isPhrase &&
          words.length === 1 &&
          words[0].type === 'glyph'
        "
        >Convert to Word</VBtn
      >
    </VCardTitle>
    <VCardText>
      <VCheckbox
        label="Show Centerline"
        v-model="centerline"
        hideDetails
      ></VCheckbox>
      <div v-if="isPhrase" class="form">
        <CategorySelect
          class="fcol-6"
          label="Phrase Categories"
          table="phrases"
          v-model="categories"
        />
        <PageSelect v-model="pages" class="fcol-6" />
        <VTextarea
          label="Phrase Notes"
          class="textarea fcol-12"
          hideDetails
          v-model="context"
        ></VTextarea>
      </div>
      <VCardActions class="controls">
        <VBtn v-if="!isPhrase" @click="convertToPhrase">Convert to Phrase</VBtn>
        <template v-else>
          <VBtn @click="addWord('glyph')" variant="tonal"
            ><VIcon>mdi-plus</VIcon> Glyph</VBtn
          >
          <VBtn @click="addWord('text')" variant="tonal"
            ><VIcon>mdi-plus</VIcon> Text</VBtn
          >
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
          <VBtn
            density="compact"
            icon
            title="Duplicate current word"
            @click="duplicateWord"
            ><VIcon>mdi-content-duplicate</VIcon></VBtn
          >
        </template>
        <VBtn
          density="compact"
          icon
          title="Search Current Glyph"
          v-if="word.type === 'glyph'"
          :disabled="!word.graphemes.length"
          @click="searchCurrentGlyph"
          ><VIcon>mdi-magnify</VIcon></VBtn
        >
        <VSpacer />
        <VBtn
          density="compact"
          icon
          title="Paste over Current Glyph"
          v-if="word.type === 'glyph'"
          @click="paste"
          ><VIcon>mdi-content-paste</VIcon></VBtn
        >
      </VCardActions>
      <div class="word">
        <EditWord
          v-if="word.type === 'glyph' && listEntry.type === 'glyph'"
          :graphemes="word.graphemes"
          @update:graphemes="onUpdateWord"
          :pages="word.pages"
          @update:pages="onWordPagesChanged"
          :id="word.id"
          :categories="word.categories"
          @update:categories="onWordCategoriesChanged"
          :color="word.color"
          @update:color="onColorChange"
          v-model:phraseColor="listEntry.data.color"
          :context="word.context"
          @update:context="onContextChange"
          :definitions="word.defs"
          @update:definitions="updateDefinitions"
          @updateDefinition="updateDefinition"
          @removeDefinition="removeDefinition"
          v-model:translation="listEntry.data.translations[word.id]"
          @replaceWord="replaceWordByDef"
          :wordsByHash="wordsByHash"
          :requiredDefs="
            !isTempId(word.id)
              ? extantWordsByHash.get(word.hash)?.defs
              : undefined
          "
          @update="updateDefinition"
          @remove="removeDefinition"
          :isPhrase
          :centerline="centerline"
        />
        <div class="actions" v-else-if="word.type === 'text'">
          <VTextField
            label="Text"
            hideDetails
            name="text"
            v-model="word.text"
          ></VTextField>
          <ColorSelector v-model="word.color" />
        </div>
      </div>
      <br />
      <DisplayPhrase
        :activeIndex="wordEditIndex"
        :centerline
        :colors
        :translations
        showPossibleTranslations
        :words
        @clickWord="
          ($event) => {
            wordEditIndex = $event.index;
          }
        "
      />
    </VCardText>
    <VCardActions class="saveActions">
      <VBtn
        color="primary"
        variant="elevated"
        :disabled="!words.length"
        @click="submit"
        >Save {{ isPhrase ? "Phrase" : "Word" }}</VBtn
      >
    </VCardActions>
  </VCard>
</template>
