<script setup lang="tsx"></script>
<template>
  <VAppBar theme="dark">
    <template #title><RouterLink to="/">Tunic Journal</RouterLink></template>
    <VTextField placeholder="Search" :appendIcon="'mdi-magnify'"></VTextField>
    <span style="color: var(--placeholder-hover)">Test</span>
    <slot name="actions"></slot>
  </VAppBar>
</template>
