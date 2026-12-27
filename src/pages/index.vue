<script setup lang="ts">
import MainHeader from "../components/MainHeader.vue";
import { toRouteLocation } from "../utils.ts";
</script>
<style lang="css" scoped>
.sections {
  display: flex;
  flex-direction: column;
  gap: var(--size-4);
}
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
.about {
  margin-inline: var(--size-4);
  align-self: center;
}
.v-card-title {
  display: flex;
  justify-content: center;
}
@media (hover: none) {
  .compOnly {
    display: none;
  }
}
</style>
<template>
  <div>
    <MainHeader> </MainHeader>
    <div class="sections">
      <div class="cards">
        <VCard>
          <VCardTitle>Journal</VCardTitle>
          <VCardText class="subCards">
            <VCard
              variant="tonal"
              :to="
                toRouteLocation({
                  name: 'Journal',
                  params: { type: 'phrases' },
                })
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
      <VCard class="about">
        <VCardTitle>About</VCardTitle>
        <VCardText>
          <p>
            This is a journal to aid your journey through TUNIC and help you
            work through figuring out the language from TUNIC (known as Trunic).
            It will give no answers by itself and thus is a spoiler-free way to
            work towards understanding!
          </p>
          <p>
            You can input glyphs and possible definitions for them. You can also
            input entire phrases that are kept together and work towards their
            translation!
          </p>
        </VCardText>
      </VCard>
      <VCard class="about">
        <VCardTitle>Tips</VCardTitle>
        <VCardText>
          <p class="compOnly">
            Right click any glyph to copy it to the clipboard. You can then
            paste it into the glyph editors with <kbd>ctrl v</kbd>.
          </p>
          <p>
            Add <code>?</code> to the end of the definitions as you input them
            to automatically add levels of uncertainty! Each <code>?</code> is a
            level of uncertainty!
          </p>
        </VCardText>
      </VCard>
    </div>
  </div>
</template>
