<script setup lang="ts">
import MainHeader from "../components/MainHeader.vue";
import { toRouteLocation } from "../utils.ts";
</script>
<style lang="css" scoped>
.cards {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-evenly;
  margin-top: var(--size-4);
}
.subCards {
  display: flex;
  flex-direction: column;
  gap: var(--size-4);
}
</style>
<template>
  <div>
    <MainHeader>
      <template #actions>
        <VBtn :to="toRouteLocation('/create')"
          >Create <VIcon>mdi-plus</VIcon></VBtn
        >
      </template>
    </MainHeader>

    <div class="cards">
      <VCard>
        <VCardTitle>Journal</VCardTitle>
        <VCardText class="subCards">
          <VCard
            variant="tonal"
            :to="
              toRouteLocation({ name: 'Journal', params: { type: 'phrases' } })
            "
          >
            <VCardTitle>Phrases</VCardTitle>
          </VCard>
          <VCard
            variant="tonal"
            :to="
              toRouteLocation({ name: 'Journal', params: { type: 'words' } })
            "
          >
            <VCardTitle>Dictionary</VCardTitle>
          </VCard>
          <VCard :to="toRouteLocation('/create')" variant="tonal">
            <VCardTitle>Create</VCardTitle>
          </VCard>
        </VCardText>
      </VCard>
    </div>
  </div>
</template>
