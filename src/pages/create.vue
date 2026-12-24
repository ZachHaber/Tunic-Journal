<script setup lang="tsx">
import { useRoute } from "vue-router";
import CreatePhrase from "../components/CreatePhrase.vue";
import MainHeader from "../components/MainHeader.vue";
import { computed } from "vue";
definePage({
  name: "Create",
  params: {
    query: {
      type: "type",
      /**
       * The initial glyph to start the creation off with!
       */
      glyph: "hash",
    },
  },
});
const route = useRoute("Create");
const type = computed(() => route.params.type);
const glyph = computed(() => route.params.glyph ?? undefined);
</script>
<style lang="css" scoped></style>
<template>
  <div>
    <MainHeader
      :logoTo="
        type
          ? {
              name: 'Journal',
              params: {
                type,
              },
            }
          : undefined
      "
    ></MainHeader>
    <CreatePhrase
      :defaultIsPhrase="route.params.type === 'phrases'"
      :defaultGlyphHash="glyph"
    />
  </div>
</template>
