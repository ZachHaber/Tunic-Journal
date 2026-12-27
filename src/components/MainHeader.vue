<script setup lang="tsx">
import { computed, ref } from "vue";
import { RouterLink, type RouteLocationRaw } from "vue-router";
import {
  downloadFile,
  filterMap,
  formTranslation,
  getWordUpdateBase,
  invertHashGraphemes,
  toRouteLocation,
  zIgnore,
} from "../utils";
import Glyphs from "./editors/Glyphs.vue";
import { exportDB, importInto } from "dexie-export-import";
import { db } from "../db.ts";
import { usePalleteOpen } from "../utils/injections.ts";
import { isMobile$, useSettings } from "../utils/hooks.ts";
import { toast } from "../helpers.ts";
import type { GlyphWord, Phrase, Word } from "../types.ts";
import SettingsDialog from "./editors/SettingsDialog.vue";

const {
  title = "Journal",
  logoTo = "/",
  createType,
} = defineProps<{
  title?: string;
  logoTo?: RouteLocationRaw;
  createType?: "phrases" | "words";
}>();

const titleGlyph = computed(() => {
  const wordHash =
    "0111001010110011-|1100010011000100-|0011000000000000-|1100010000001000-|0011000000110001-|1100010011000100-|0000000100110000-|\
0000010011000000-|0001000000100000-|0111000010110001-|1101000011100100-|0111000010000011-|1100000000000100-|0000000100000010-|\
0000000000001000-|0011000000000010-|1100000000001000-|0000000000000000-";
  return invertHashGraphemes(wordHash);
});
const navOpen = ref(false);
async function handleExportDB() {
  const blob = await exportDB(db, {
    skipTables: ["$phrases_mutations", "$words_mutations"],
  });
  downloadFile(blob, "db.json");
}
const uploadedFiles = ref<File[]>([]);
async function handleImportDB(files: File[]) {
  try {
    uploadedFiles.value = files;
    uploadedFiles.value = [];
    if (files.length !== 1) return;
    const [file] = files;
    const phrases = await db.phrases.toArray();
    const phraseById = new Map(phrases.map((phrase) => [phrase.id, phrase]));
    const nonModifiedPhraseIds = new Map(phraseById);
    const allWords = await db.words.toArray();
    const words = allWords.filter((word) => word.type === "glyph");
    const wordByHash = new Map(words.map((word) => [word.hash, word]));
    const wordById = new Map(allWords.map((word) => [word.id, word]));
    const glyphWordById = new Map(words.map((word) => [word.id, word]));
    const alteredHashes = new Map<string, string>();
    const updatedWordsById = new Map<string, GlyphWord>();
    const newWordIdsToFinal = new Map<string, Word>(wordById);
    await importInto(db, file, {
      overwriteValues: true,
      skipTables: ["$phrases_mutations", "$words_mutations"],
      acceptMissingTables: false,
      transform(table, value, key) {
        if (table === "words") {
          const word = value as Word;
          if (word.type === "text") {
            newWordIdsToFinal.set(word.id, word);
            return {
              key,
              value,
            };
          }
          newWordIdsToFinal.set(word.id, word);
          const extantId = glyphWordById.get(key);
          const extantHash = wordByHash.get(word.hash);
          if (extantId && extantId === extantHash) {
            // This exists under the same id and hasn't changed hashes!
            if (word.updatedDate > extantHash.createdDate) {
              const updates = getWordUpdateBase(word, extantHash);
              if (updates?.color || updates?.defs) {
                updatedWordsById.set(word.id, word);
              }
              return {
                key,
                value: word,
              };
            }
            newWordIdsToFinal.set(word.id, extantHash);
            return {
              key,
              value: extantHash,
            };
          } else if (
            extantId &&
            extantHash &&
            !alteredHashes.has(extantId.hash)
          ) {
            // This Id already exists *and* this hash also exists... not good!
            toast.error(
              `Data Incompatible. ${word.id} exists as ${extantId.id} and ${extantHash.id}`,
            );
            throw new Error("Data incompatible!");
          } else if (extantId) {
            // This Id already exists, but with a different hash!
            // Presumably, this has been changed in one side or another!
            if (word.updatedDate > extantId.updatedDate) {
              alteredHashes.set(extantId.hash, word.id);
              const updates = getWordUpdateBase(word, extantId);
              if (updates?.color || updates?.defs) {
                updatedWordsById.set(key, word);
              }
              return {
                key,
                value: word,
              };
            } else {
              newWordIdsToFinal.set(word.id, extantId);
              return {
                key: extantId.id,
                value: extantId,
              };
            }
          } else if (extantHash) {
            if (word.updatedDate > extantHash.updatedDate) {
              newWordIdsToFinal.set(word.id, { ...word, id: extantHash.id });
              return {
                key: extantHash.id,
                value: {
                  ...word,
                  id: extantHash.id,
                },
              };
            }
            newWordIdsToFinal.set(word.id, extantHash);
            return {
              key: extantHash.id,
              value: extantHash,
            };
          } else {
            return { key, value };
          }
        } else {
          // Phrase Table
          const phraseBase = value as Phrase;
          const curPhrase = phraseById.get(phraseBase.id);
          nonModifiedPhraseIds.delete(phraseBase.id);
          const phrase =
            curPhrase && curPhrase.updatedDate > phraseBase.updatedDate
              ? curPhrase
              : phraseBase;
          const words = phrase.wordIds.map(
            (wordId) => newWordIdsToFinal.get(wordId)!,
          );
          const translations = phrase.translations.map((translation, index) => {
            const word = words[index];
            if (word.type === "text") return word.text;
            if (!translation) return translation;
            const def = word.defs.find(
              (def) => def.def.toLowerCase() === translation.toLowerCase(),
            );
            return def?.def || "";
          });
          const translation = formTranslation(translations);
          const wordHashes = Array.from(
            new Set(
              filterMap(words, (word) =>
                word.type === "text" ? zIgnore : word.hash,
              ),
            ),
          );
          const wordIds = words.map((word) => word.id);
          return {
            key,
            value: {
              ...phrase,
              wordIds,
              translations,
              translation,
              wordHashes,
            } satisfies Phrase,
          };
        }
      },
    });
    await db.transaction("rw", [db.phrases, db.words], async (tx) => {
      tx.phrases
        .where("id")
        .anyOf(...nonModifiedPhraseIds.keys())
        .modify((phrase) => {
          const words = phrase.wordIds.map(
            (wordId) => newWordIdsToFinal.get(wordId)!,
          );
          const translations = phrase.translations.map((translation, index) => {
            const word = words[index];
            if (word.type === "text") return word.text;
            if (!translation) return translation;
            const def = word.defs.find(
              (def) => def.def.toLowerCase() === translation.toLowerCase(),
            );
            return def?.def || "";
          });
          const translation = formTranslation(translations);
          const wordHashes = Array.from(
            new Set(
              filterMap(words, (word) =>
                word.type === "text" ? zIgnore : word.hash,
              ),
            ),
          );
          const wordIds = words.map((word) => word.id);
          phrase.wordIds = wordIds;
          phrase.translations = translations;
          phrase.translation = translation;
          phrase.wordHashes = wordHashes;
        });
    });
    toast.success("Successfully imported DB JSON file!");
  } catch (error) {
    console.error(error);
    toast.error("Failed to import DB json file");
  }
}
const open = usePalleteOpen();
const settingsOpen = ref(false);
const settings = useSettings();
</script>
<style lang="css" scoped>
.logo {
  display: flex;
  align-items: center;
  text-decoration: none;
  width: fit-content;
  gap: var(--size-2);
  color: var(--text-1);
  font-family: var(--fancy-font);
}

kbd {
  outline: 1px solid var(--surface-3);
  padding: var(--size-1);
}
nav > :deep(.v-navigation-drawer__content) {
  display: flex;
  flex-direction: column;
}
@media (hover: none) {
  kbd {
    display: none;
  }
  nav > :deep(.v-navigation-drawer__content) {
    flex-direction: column-reverse;
  }
}
.import {
  flex-grow: 0;
}
</style>
<style lang="css" module>
:global(.left-handed) .toolbar {
  :global(.v-toolbar-title__placeholder) {
    display: flex;
    justify-content: flex-end;
    margin: 0;
  }
  > :global(.v-toolbar__content) {
    flex-direction: row-reverse;
    reading-flow: flex-flow;
  }
}
</style>
<template>
  <VAppBar
    theme="dark"
    :location="isMobile$ ? 'bottom' : undefined"
    :class="$style.toolbar"
  >
    <template #title>
      <RouterLink :to="logoTo" class="logo">
        <Glyphs
          :modelValue="titleGlyph"
          centerline
          :width="22"
          readonly
          :text="`TUNIC ${title}`"
      /></RouterLink>
    </template>
    <slot name="actions">
      <VBtn @click="open = true"
        >Search&nbsp;<kbd>Ctrl K</kbd><VIcon>mdi-magnify</VIcon></VBtn
      >
      <VBtn
        v-if="!isMobile$"
        :to="
          toRouteLocation({
            name: 'Create',
            params: createType
              ? {
                  type: createType,
                }
              : undefined,
          })
        "
        >Create <VIcon>mdi-plus</VIcon></VBtn
      ></slot
    >
    <VBtn @click="navOpen = !navOpen"><VIcon>mdi-menu</VIcon></VBtn>
  </VAppBar>
  <VNavigationDrawer
    v-model="navOpen"
    :location="settings.leftHanded ? 'start' : 'end'"
    captureFocus
  >
    <VListItem
      title="Create"
      :to="
        toRouteLocation({
          name: 'Create',
          params: createType
            ? {
                type: createType,
              }
            : undefined,
        })
      "
      prependIcon="mdi-plus"
    ></VListItem>
    <VSpacer />
    <VListItem
      title="Settings"
      prependIcon="mdi-cog"
      @click="settingsOpen = true"
    ></VListItem>
    <VListItem
      title="Export DB"
      @click="handleExportDB"
      prependIcon="mdi-database"
    ></VListItem>
    <VFileUpload
      density="compact"
      title="Import DB"
      @update:modelValue="handleImportDB"
      hideDetails
      filterByType="application/json"
      :modelValue="uploadedFiles"
      class="import"
    />
  </VNavigationDrawer>
  <SettingsDialog v-model="settingsOpen" />
</template>
