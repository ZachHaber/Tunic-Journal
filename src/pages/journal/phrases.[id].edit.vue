<script setup lang="ts">
import { useRoute, type RouteLocationRaw } from "vue-router";
import { useLiveQuery } from "../../queries/dexieVue";
import { db, toFullPhrase } from "../../db";
import MainHeader from "../../components/MainHeader.vue";
import CreatePhrase from "../../components/CreatePhrase.vue";
import { useBrowserLocation } from "@vueuse/core";
import { computed } from "vue";

definePage({
  name: "Edit Phrase",
  params: {
    path: {
      id: "string",
    },
    query: {
      glyphId: "string",
    },
  },
});
const route = useRoute("Edit Phrase");
const { data: phrase } = useLiveQuery({
  args: () => route.params.id,
  async query(id) {
    const phrase = await db.phrases.get(id);
    if (!phrase) return;
    return await toFullPhrase(phrase);
  },
});
const loc = useBrowserLocation();
const returnTo = computed(
  (): RouteLocationRaw =>
    loc.value.state?.from ??
    (route.params.glyphId
      ? {
          name: "View Word",
          params: { id: route.params.glyphId },
        }
      : { name: "Journal", params: { type: "phrases" } }),
);
</script>
<style lang="css" scoped></style>
<template>
  <div>
    <MainHeader :logoTo="returnTo" />
    <div v-if="phrase">
      <CreatePhrase
        :phraseId="route.params.id"
        :fullPhrase="phrase"
        :returnTo="{
          name: 'Journal',
          params: {
            type: 'phrases',
          },
          hash: `#${route.params.id}`,
        }"
      />
    </div>
  </div>
</template>
