<script setup lang="tsx">
import CreatePhrase from "../components/CreatePhrase.vue";
import MainHeader from "../components/MainHeader.vue";
definePage({
  name: "Create",
});
</script>
<style lang="css" scoped></style>
<template>
  <div>
    <MainHeader></MainHeader>
    <CreatePhrase />
  </div>
</template>
