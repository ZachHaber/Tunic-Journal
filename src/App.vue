<script setup lang="ts">
import CreateWord from "./components/CreatePhrase.vue";
</script>

<template>
  <VApp>
    <VAppBar>
      <VTextField placeholder="Search" :appendIcon="'mdi-magnify'"></VTextField>
      <CreateWord></CreateWord>
    </VAppBar>
    <VMain> </VMain>
  </VApp>
</template>
