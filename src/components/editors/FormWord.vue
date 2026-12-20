<script setup lang="tsx">
import { ref } from "vue";
import type { GlyphData } from "../../types";
import { applyGlyphSideHalf, getInitialGlyph, glyphIsEmpty } from "../../utils";
import Glyphs from "./Glyphs.vue";
const props = defineProps<{
  centerline: boolean;
  hidePlaceholders?: boolean;
}>();
const glyphs = defineModel<GlyphData[]>({ required: true });
function updateGlyphs(newGlyphs: GlyphData[]) {
  glyphs.value = newGlyphs;
  shiftedBy.value = 0;
}
const shiftedBy = ref(0);
function shift(direction: "left" | "right", half: "top" | "bottom") {
  if (!glyphs.value.length) return;
  const updatedGlyphs = glyphs.value.slice();
  const directionSign = direction === "left" ? -1 : 1;
  const originalShiftedBy = shiftedBy.value;
  if (half === "bottom") {
    const onlyCircles = updatedGlyphs.every(
      (section) =>
        section.hash.includes("b-c:c") || !section.hash.includes("b-"),
    );
    if (onlyCircles) {
      shiftedBy.value = 2 * directionSign;
    } else {
      shiftedBy.value += 1 * directionSign;
    }
  }
  if (direction === "left") {
    let carryover = getInitialGlyph();
    for (let i = updatedGlyphs.length - 1; i >= 0; --i) {
      const glyph = updatedGlyphs[i];
      const nextCarryover = applyGlyphSideHalf(
        undefined,
        "right",
        glyph,
        "left",
        half,
        {
          circle: half === "bottom" && shiftedBy.value === -2 ? "apply" : false,
        },
      );
      updatedGlyphs[i] = applyGlyphSideHalf(
        applyGlyphSideHalf(glyph, "left", glyph, "right", half, {
          keepOtherSide: false,
        }),
        "right",
        carryover,
        "right",
        half,
        {
          circle:
            half === "bottom"
              ? shiftedBy.value === -2
                ? "apply"
                : "keep"
              : undefined,
        },
      );
      if (
        i === updatedGlyphs.length - 1 &&
        glyphIsEmpty(updatedGlyphs[i], ["left"])
      ) {
        updatedGlyphs.splice(i, 1);
      }
      carryover = nextCarryover;
    }
    if (!glyphIsEmpty(carryover, ["right"])) {
      // You cannot shift past the start of the glyph. That wouldn't really make sense.
      shiftedBy.value = originalShiftedBy;
      return;
    }
  } else {
    let carryover = getInitialGlyph();
    for (let i = 0; i < updatedGlyphs.length; ++i) {
      const glyph = updatedGlyphs[i];
      const nextCarryover = applyGlyphSideHalf(
        undefined,
        "left",
        glyph,
        "right",
        half,
        {
          circle: half === "bottom" && shiftedBy.value === 2 ? "apply" : false,
        },
      );
      updatedGlyphs[i] = applyGlyphSideHalf(
        applyGlyphSideHalf(glyph, "right", glyph, "left", half, {
          keepOtherSide: false,
        }),
        "left",
        carryover,
        "left",
        half,
        {
          circle:
            half === "bottom"
              ? shiftedBy.value === 2
                ? "apply"
                : "keep"
              : undefined,
        },
      );
      carryover = nextCarryover;
    }
    if (!glyphIsEmpty(carryover, ["left"])) {
      updatedGlyphs.push(carryover);
    }
  }
  if (shiftedBy.value === 2 || shiftedBy.value === -2) {
    shiftedBy.value = 0;
  }
  glyphs.value = updatedGlyphs;
}
</script>
<style lang="css" scoped>
.word {
  display: flex;
  flex-direction: column;
}
.glyphs {
  display: flex;
  align-items: stretch;
}
.FormWord {
  display: flex;
  gap: var(--size-1);
}
.shifts {
  display: flex;
  flex-direction: column;
  justify-content: stretch;
  gap: var(--size-1);
  .v-btn {
    height: unset;
    flex-grow: 1;
  }
}
.v-icon {
  font-size: 2em;
}
</style>
<template>
  <div class="FormWord">
    <div class="shifts">
      <VBtn title="Shift Top Left" variant="tonal" @click="shift('left', 'top')"
        ><VIcon>mdi-chevron-left</VIcon></VBtn
      >
      <VBtn
        title="Shift Bottom Left"
        variant="tonal"
        @click="shift('left', 'bottom')"
        ><VIcon>mdi-chevron-left</VIcon></VBtn
      >
    </div>

    <div class="glyphs">
      <Glyphs
        :modelValue="glyphs"
        @update:modelValue="updateGlyphs"
        :centerLine="centerline"
        :hidePlaceholders="hidePlaceholders"
        :width="90"
      ></Glyphs>
    </div>
    <div class="shifts">
      <VBtn
        title="Shift Top Right"
        variant="tonal"
        @click="shift('right', 'top')"
        ><VIcon>mdi-chevron-right</VIcon></VBtn
      >
      <VBtn
        title="Shift Bottom Right"
        variant="tonal"
        @click="shift('right', 'bottom')"
        ><VIcon>mdi-chevron-right</VIcon></VBtn
      >
    </div>
  </div>
</template>
