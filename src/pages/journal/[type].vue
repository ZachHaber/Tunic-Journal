<script setup lang="ts">
import { useRoute, useRouter } from "vue-router";
import MainHeader from "../../components/MainHeader.vue";
import { computed } from "vue";
import DisplayWords from "../../components/DisplayWords.vue";
import DisplayPhrases from "../../components/DisplayPhrases.vue";

definePage({
  name: "Journal",
  params: {
    path: {
      type: "type",
    },
  },
});
const route = useRoute("Journal");
const router = useRouter();
const type = computed({
  get() {
    return route.params.type;
  },
  set(type) {
    if (type === route.params.type) return;
    router.push({
      name: route.name,
      params: {
        type: type,
      },
    });
  },
});
</script>
<style lang="css" scoped>
.tabs {
  position: sticky;
  top: var(--header-height);
  z-index: 2;
  background-color: rgb(var(--v-theme-background));
}
</style>
<template>
  <div>
    <MainHeader :createType="type"></MainHeader>
    <VTabs v-model="type" class="tabs">
      <VTab value="words">Dictionary</VTab>
      <VTab value="phrases">Phrases</VTab>
    </VTabs>
    <VDivider />
    <VTabsWindow v-model="type">
      <VTabsWindowItem value="words">
        <DisplayWords />
      </VTabsWindowItem>
      <VTabsWindowItem value="phrases">
        <DisplayPhrases />
      </VTabsWindowItem>
    </VTabsWindow>
  </div>
</template>
