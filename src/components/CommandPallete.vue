<script setup lang="ts">
import { computed, ref } from "vue";
import { db } from "../db";
import { useLiveQuery } from "../queries/dexieVue";
import type { GlyphWord, Phrase, Word } from "../types";
import {
  analyzeHashForSimilarity,
  displayDef,
  filterMap,
  getColor,
  glyphMime,
  hashRegex,
  hashSimilarity,
  hashWord,
  hybridSearch,
  invertHashGraphemes,
  toRouteLocation,
  zIgnore,
} from "../utils";
import type { VCommandPaletteItem } from "vuetify/lib/components/VCommandPalette/commandPalette.types.mjs";
import Glyphs from "./editors/Glyphs.vue";
import { useRoute, useRouter } from "vue-router";
import { toast } from "../helpers.ts";
import { usePalleteData } from "../utils/injections.ts";
import { isMobile$ } from "../utils/hooks.ts";
import MobileGlyphDialog from "./editors/MobileGlyphDialog.vue";
import { deepToRaw } from "vuetify/lib/util/helpers.mjs";
import { createReusableTemplate } from "@vueuse/core";

const router = useRouter();
const route = useRoute();
const createVsCopy = computed(() =>
  route.name === "Create" ? "copy" : "create",
);
const { open, graphemes: searchGraphemes } = usePalleteData();
const search = ref("");
interface PartialFullPhrase extends Phrase {
  words: (Word | undefined)[];
}
const { data: phrasesBase } = useLiveQuery({
  query() {
    return db.phrases.toArray();
  },
  defaultValue: [],
});
const { data: words } = useLiveQuery({
  query() {
    return db.words.toArray();
  },
  defaultValue: [],
});
const wordsById = computed(
  () => new Map(words.value.map((word) => [word.id, word])),
);
const phrases = computed<PartialFullPhrase[]>(() =>
  phrasesBase.value.map((phrase) => ({
    ...phrase,
    words: phrase.wordIds.map((wordId) => wordsById.value.get(wordId)),
  })),
);
const glyphs = computed(() =>
  words.value.filter((word) => word.type === "glyph"),
);
type PalleteItem = VCommandPaletteItem &
  (
    | { type: "item"; subtype: "glyph"; glyph: GlyphWord }
    | { type: "item"; subtype: "phrase"; phrase: PartialFullPhrase }
    | { type: "subheader" }
    | { type: "divider" }
  );
const searchHash = computed(() =>
  searchGraphemes.value.map((grapheme) => grapheme.hash).join("|"),
);

const glyphOptions = computed(() =>
  glyphs.value.map(
    (glyph): PalleteItem & { type: "item"; subtype: "glyph" } => ({
      type: "item",
      subtype: "glyph",
      glyph,
      title: glyph.defs.map(displayDef).join("/"),
      to: {
        name: "View Word",
        params: {
          id: glyph.id,
        },
      },
    }),
  ),
);
const filteredGlyphs = computed(() => {
  if (!open.value) return [];
  const maxItems = 5;
  let filteredItems = glyphOptions.value;
  if (search.value) {
    if (search.value && !searchHash.value) {
      // Override this case with a more specific search functionality
      return hybridSearch(search.value, filteredItems, maxItems, "title");
    }
    const lowerSearch = search.value.toLowerCase();
    filteredItems = filteredItems.filter((opt) => {
      if (!opt.title) return false;
      return opt.title.toLowerCase().includes(lowerSearch);
    });
  }
  if (searchHash.value) {
    const analysis = analyzeHashForSimilarity(searchHash.value);
    const items = filterMap(filteredItems, (item) => {
      const score = hashSimilarity(item.glyph.hash, analysis);
      if (score === Number.MAX_SAFE_INTEGER) return zIgnore;
      return {
        item,
        score,
      };
    }).sort((a, b) => a.score - b.score);
    filteredItems = items.map((row) => row.item);
  }
  return filteredItems.slice(0, maxItems);
});
const phraseOptions = computed(() =>
  phrases.value.map(
    (phrase): PalleteItem & { type: "item"; subtype: "phrase" } => ({
      type: "item",
      subtype: "phrase",
      phrase,
      title: phrase.translation,
      to: {
        name: "Journal",
        params: {
          type: "phrases",
        },
        hash: `#${phrase.id}`,
      },
    }),
  ),
);
const filteredPhrases = computed(() => {
  if (!open.value) return [];
  const maxItems = 5;
  let filteredItems = phraseOptions.value;
  if (search.value) {
    if (search.value && !searchHash.value) {
      // Override this case with a more specific search functionality
      return hybridSearch(search.value, filteredItems, maxItems, "title");
    }
    const lowerSearch = search.value.toLowerCase();
    filteredItems = filteredItems.filter((opt) => {
      if (!opt.title) return false;
      return opt.title.toLowerCase().includes(lowerSearch);
    });
  }
  if (searchHash.value) {
    const analysis = analyzeHashForSimilarity(searchHash.value);
    const items = filterMap(filteredItems, (item) => {
      const score = item.phrase.wordHashes.reduce((min, hash) => {
        if (hash[0] === "t") return min;
        return Math.min(min, hashSimilarity(hash, analysis));
      }, Number.MAX_SAFE_INTEGER);
      if (score === Number.MAX_SAFE_INTEGER) return zIgnore;
      return {
        item,
        score,
      };
    }).sort((a, b) => a.score - b.score);
    filteredItems = items.map((row) => row.item);
  }
  return filteredItems.slice(0, maxItems);
});
const allItems = computed((): PalleteItem[] => {
  const items: PalleteItem[] = [];
  if (filteredGlyphs.value.length) {
    items.push({ type: "subheader", title: "Glyphs" }, ...filteredGlyphs.value);
  }
  if (filteredPhrases.value.length) {
    items.push(
      { type: "subheader", title: "Phrases" },
      ...filteredPhrases.value,
    );
  }
  return items;
});
function isActionItem(
  value: PalleteItem | VCommandPaletteItem,
): value is PalleteItem & { type: "item" } {
  return value.type === "item" && "subtype" in value;
}
function isGlyphItem(
  value: PalleteItem | VCommandPaletteItem,
): value is PalleteItem & { type: "item"; subtype: "glyph" } {
  return isActionItem(value) && value.subtype === "glyph";
}
function isPhraseItem(
  value: PalleteItem | VCommandPaletteItem,
): value is PalleteItem & { type: "item"; subtype: "phrase" } {
  return isActionItem(value) && value.subtype === "phrase";
}
function handleClickItem(item: PalleteItem | VCommandPaletteItem) {
  if (!isActionItem(item)) return;
  if (item.to) {
    router.push(item.to);
  }
}
function handleClear() {
  if (searchGraphemes.value.length) {
    searchGraphemes.value = [];
  } else {
    search.value = "";
  }
}
function onToggle(open: boolean) {
  if (!open) {
    searchGraphemes.value = [];
  }
}
async function handlePaste() {
  const [item] = await navigator.clipboard.read();
  if (!item) return;
  if (item.types.includes(glyphMime)) {
    const result = await item.getType(glyphMime).then((blob) => blob.text());
    if (hashRegex.test(result)) {
      searchGraphemes.value = invertHashGraphemes(result).slice(0, 2);
    } else {
      toast.error(`Invalid glyph pasted! ${result}`);
    }
  }
}
const copiedOpen = ref<HTMLElement | null>();
async function handleCopy(ev: MouseEvent) {
  const target = ev.currentTarget as HTMLElement | null;
  await navigator.clipboard.write([
    new ClipboardItem({ [glyphMime]: hashWord(searchGraphemes.value) }),
  ]);
  copiedOpen.value = target;
  // copiedOpen.value = true;
  setTimeout(() => {
    copiedOpen.value = null;
  }, 2000);
}
const editGlyphOpen = ref(false);
function onGlyphPredictionClick(value: GlyphWord) {
  searchGraphemes.value = structuredClone(
    deepToRaw(value.graphemes.slice(0, 2)),
  );
}
const [DefineCopyCreateButtons, CopyCreateButtons] = createReusableTemplate();
</script>
<style lang="css" scoped>
.search :deep(.v-field__prepend-inner) {
  padding-block: 0;
}
.glyph {
  cursor: auto;
}
.phraseDisplay {
  display: flex;
  overflow-x: clip;
  /* flex-wrap: wrap; */
  gap: var(--size-1);
  align-items: center;
  font-family: var(--fancy-font);
  .glyph {
    flex-shrink: 0;
  }
}

/* .v-command-palette > :deep(.v-overlay-content) {
  & > :deep(.v-sheet) {
    margin-block-start: 0;
  }
} */
.mobileActions {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
<style lang="css" module>
.content {
  top: calc(
    var(--v-command-palette-top-offset) + env(safe-area-inset-top, 0px)
  );
  max-height: calc(
    100% - 48px -
      calc(var(--v-command-palette-top-offset) + env(safe-area-inset-top, 0px))
  );
  & > :global(.v-sheet) {
    margin-block-start: 0;
    padding: var(--size-2);
  }
}
</style>
<template>
  <DefineCopyCreateButtons>
    <VBtn
      v-if="createVsCopy === 'create'"
      title="Go to Create Word page with the Search Glyph"
      :disabled="!searchGraphemes.length"
      :to="
        toRouteLocation({
          name: 'Create',
          params: { glyph: searchHash },
        })
      "
      >{{ isMobile$ ? "Create " : "" }}<VIcon>mdi-plus</VIcon></VBtn
    >
    <VBtn
      v-else
      title="Copy Search Glyph to clipboard"
      :disabled="!searchGraphemes.length"
      ref="copyBtnRef"
      @click="handleCopy"
      >{{ isMobile$ ? "Copy " : "" }}<VIcon>mdi-clipboard</VIcon></VBtn
    >
  </DefineCopyCreateButtons>
  <VCommandPalette
    v-bind="$attrs"
    hotkey="ctrl+k"
    v-model="open"
    v-model:search="search"
    @update:modelValue="onToggle"
    :items="allItems"
    @click:item="handleClickItem"
    noFilter
    :contentClass="$style.content"
    @paste.stop="handlePaste"
  >
    <template #input="{ props }">
      <VTextField
        ref="input"
        class="search"
        v-bind="props"
        v-model="search"
        clearable
        persistentClear
        placeholder="Search..."
        hideDetails
        variant="plain"
        :dirty="true"
      >
        <template #clear="{ props: { onClick, ...props } }">
          <VBtn
            v-bind="props"
            icon="mdi-close-circle"
            density="compact"
            @click="handleClear"
            :title="`Clear ${searchGraphemes.length ? 'Glyph Search' : 'Text Search'}`"
          ></VBtn>
        </template>
        <template #prepend-inner v-if="!isMobile$">
          <Glyphs
            v-model="searchGraphemes"
            :readonly="false"
            centerline
            :maxGraphemes="2"
            :width="70"
          />
        </template>
        <template #append-inner v-if="!isMobile$">
          <CopyCreateButtons />
        </template>
      </VTextField>
      <div v-if="isMobile$" class="mobileActions">
        <button @click="editGlyphOpen = true">
          <Glyphs
            v-if="isMobile$"
            :modelValue="searchGraphemes"
            :width="20"
            disableCopy
          ></Glyphs>
        </button>
        <CopyCreateButtons />
      </div>
      <VTooltip
        v-if="copiedOpen"
        :modelValue="!!copiedOpen"
        :target="copiedOpen"
        location="top center"
      >
        Copied. Press the paste button in the create page to replace a word with
        this.
      </VTooltip>
      <MobileGlyphDialog
        v-model="searchGraphemes"
        v-model:open="editGlyphOpen"
        :predictions="filteredGlyphs.map((item) => item.glyph)"
        @click:prediction="onGlyphPredictionClick"
      >
        <template #actions:prepend>
          <VBtn @click="searchGraphemes = []">Clear</VBtn>
          <VSpacer />
          <VBtn @click="handlePaste"
            >Paste <VIcon>mdi-content-paste</VIcon></VBtn
          >
          <VBtn :disabled="!searchGraphemes.length" @click="handleCopy"
            >Copy <VIcon>mdi-clipboard</VIcon></VBtn
          >
        </template>
      </MobileGlyphDialog>
    </template>
    <template #item="{ props, item }">
      <VListItem v-bind="props">
        <template #append>
          <span v-if="isGlyphItem(item)">
            <Glyphs
              centerline
              :width="20"
              :modelValue="item.glyph.graphemes"
              :color="getColor(item.glyph.color)"
            />
          </span>
        </template>
        <VListItemSubtitle v-if="isPhraseItem(item)" class="phraseDisplay">
          <template v-for="(word, index) in item.phrase.words">
            <Glyphs
              v-if="word?.type === 'glyph'"
              :centerline="item.phrase.centerline"
              :color="getColor(item.phrase.colors[index] ?? word.color)"
              :modelValue="word.graphemes"
              :width="20"
            />
            <span
              v-else-if="word?.type === 'text'"
              :style="{
                color: getColor(item.phrase.colors[index] ?? word.color),
              }"
              >{{ word.text }}</span
            >
            <span v-else>{{ item.phrase.wordIds[index] }}</span>
          </template>
        </VListItemSubtitle>
      </VListItem>
    </template>
  </VCommandPalette>
</template>
