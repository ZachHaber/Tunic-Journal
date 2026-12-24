<script setup lang="ts">
import CommandPallete from "./components/CommandPallete.vue";
import { useProvidePalleteOpen } from "./utils/injections.ts";

useProvidePalleteOpen();
</script>

<script setup lang="ts"></script>
<style lang="css" scoped>
/* .v-application.v-theme--light {
  background-color: var(--surface-1);
} */
</style>
<template>
  <VApp>
    <CommandPallete />
    <VMain><RouterView /></VMain>
  </VApp>
</template>
