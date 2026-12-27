<script setup lang="ts">
import CommandPallete from "./components/CommandPallete.vue";
import { useSettings } from "./utils/hooks.ts";
import { useProvidePalleteOpen } from "./utils/injections.ts";

useProvidePalleteOpen();
const settings = useSettings();
</script>

<script setup lang="ts"></script>
<style lang="css" scoped>
/* .v-application.v-theme--light {
  background-color: var(--surface-1);
} */
</style>
<template>
  <VApp :class="{ 'left-handed': settings.leftHanded }">
    <CommandPallete />
    <VMain><RouterView /></VMain>
  </VApp>
</template>
