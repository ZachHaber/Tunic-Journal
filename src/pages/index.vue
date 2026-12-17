<script setup lang="ts">
import MainHeader from "../components/MainHeader.vue";
import { toRouteLocation } from "../utils.ts";
</script>

<template>
  <div>
    <MainHeader>
      <template #actions>
        <VBtn :to="toRouteLocation('/create')"
          >Create <VIcon>mdi-plus</VIcon></VBtn
        >
      </template>
    </MainHeader>

    <h1>Home</h1>
  </div>
</template>
