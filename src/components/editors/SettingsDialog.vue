<script setup lang="ts">
import { useSettings } from "../../utils/hooks";

const open = defineModel<boolean>({ required: true });
const settings = useSettings();
</script>
<style lang="css" scoped></style>
<template>
  <VDialog v-model="open">
    <VCard>
      <VCardTitle>Settings</VCardTitle>
      <VCardText>
        <VCheckbox
          label="Left Handed"
          v-model="settings.leftHanded"
          hideDetails
        />
      </VCardText>
      <VCardActions><VBtn @click="open = false">Close</VBtn></VCardActions>
    </VCard>
  </VDialog>
</template>
