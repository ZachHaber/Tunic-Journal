<script setup lang="tsx">
import { computed } from "vue";
import { RouterLink, type RouteLocationRaw } from "vue-router";
import { downloadFile, invertHashGraphemes, toRouteLocation } from "../utils";
import Glyphs from "./editors/Glyphs.vue";
import { exportDB } from "dexie-export-import";
import { db } from "../db.ts";
import { usePalleteOpen } from "../utils/injections.ts";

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
async function handleExportDB() {
  const blob = await exportDB(db);
  downloadFile(blob, "db.json");
}
const open = usePalleteOpen();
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
@media (hover: none) {
  kbd {
    display: none;
  }
}
kbd {
  outline: 1px solid var(--surface-3);
  padding: var(--size-1);
}
</style>
<template>
  <VAppBar theme="dark">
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
    <VBtn @click="handleExportDB">Export DB</VBtn>
  </VAppBar>
</template>
