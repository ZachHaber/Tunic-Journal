<script setup lang="tsx">
import { computed, ref } from "vue";
import type { GlyphData } from "../../types";
import {
  applyGlyphSideHalf,
  getInitialGlyph,
  glyphIsEmpty,
  hashGlyph,
  isSideEqual,
  setGlyphSideEqual,
} from "../../utils";
import Glyph from "../Glyph.vue";
const props = defineProps<{
  centerline: boolean;
  hidePlaceholders: boolean;
}>();
const glyphs = defineModel<GlyphData[]>({ required: true });
const newGlyphInit = computed(() => {
  if (!glyphs.value.length) {
    return getInitialGlyph();
  }
  if (
    glyphs.value.length &&
    !glyphIsEmpty(
      glyphs.value.at(-1)!,
      glyphs.value.length > 1 ? ["left"] : undefined,
    )
  ) {
    return setGlyphSideEqual(
      getInitialGlyph(),
      "left",
      glyphs.value.at(-1)!,
      "right",
    );
  }
  return undefined;
});
function updateGlyph(glyphIndex: number, glyph: GlyphData) {
  if (glyphIndex === glyphs.value.length) {
    if (newGlyphInit.value) {
      glyphs.value.push(newGlyphInit.value);
    } else {
      return;
    }
  }
  // Clear the shifted by flag as the user has made changes
  shiftedBy.value = 0;

  const oldGlyph = glyphs.value[glyphIndex];
  const leftGlyph = glyphs.value[glyphIndex - 1];
  // let leftGlyphChanged = false;
  if (leftGlyph && !isSideEqual(glyph, "left", oldGlyph, "left")) {
    // let leftGlyphChanged = true;
    glyphs.value[glyphIndex - 1] = setGlyphSideEqual(
      leftGlyph,
      "right",
      glyph,
      "left",
    );
  }
  if (glyphIndex === glyphs.value.length - 1) {
    if (glyphIsEmpty(glyph, leftGlyph ? ["left"] : undefined)) {
      glyphs.value.splice(-1, 1);
      return;
    }
    // if (!glyphIsEmpty(glyph, leftGlyph ? ["left"] : undefined)) {
    //   glyphs.value.push(getInitialGlyph());
    // }
  } else if (glyphIndex === glyphs.value.length - 2) {
    if (glyphIsEmpty(glyph, ["left"])) {
      // This is being updated to be empty!
      const nextGlyph = glyphs.value.at(-1);
      if (nextGlyph && glyphIsEmpty(nextGlyph, ["left"])) {
        // Remove the glyph being edited - it's not relevant now!
        glyphs.value.splice(-1, 1);
      }
    }
  }

  const rightGlyph = glyphs.value[glyphIndex + 1];
  if (rightGlyph && !isSideEqual(glyph, "right", oldGlyph, "right")) {
    glyphs.value[glyphIndex + 1] = setGlyphSideEqual(
      rightGlyph,
      "left",
      glyph,
      "right",
    );
  }
  glyphs.value[glyphIndex] = {
    ...glyph,
    hash: hashGlyph(glyph, undefined, true),
  };
}
const shiftedBy = ref(0);
function shift(direction: "left" | "right", half: "top" | "bottom") {
  if (!glyphs.value.length) return;
  const updatedGlyphs = glyphs.value.slice();
  if (direction === "left") {
    const originalShiftedBy = shiftedBy.value;
    if (half === "bottom") {
      shiftedBy.value -= 1;
    }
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
    if (half === "bottom") {
      shiftedBy.value += 1;
    }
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
</style>
<template>
  <div class="FormWord">
    <div class="shifts">
      <VBtn @click="shift('left', 'top')"><VIcon>mdi-chevron-left</VIcon></VBtn>
      <VBtn @click="shift('left', 'bottom')"
        ><VIcon>mdi-chevron-left</VIcon></VBtn
      >
    </div>

    <div class="glyphs">
      <!-- For some reason, the svgs don't re-render properly when the stroke-width changes via css-->
      <Glyph
        v-for="(glyph, glyphIndex) of glyphs"
        :key="`${glyphIndex}${glyphs.length}`"
        :modelValue="glyph"
        @update:modelValue="updateGlyph(glyphIndex, $event)"
        :centerLine="centerline"
        :hidePlaceholders="hidePlaceholders"
        :height="200"
        :width="90"
      ></Glyph>
      <Glyph
        v-if="newGlyphInit"
        :key="glyphs.length"
        :modelValue="newGlyphInit"
        @update:modelValue="updateGlyph(glyphs.length, $event)"
        :centerLine="centerline"
        :hidePlaceholders="hidePlaceholders"
        :height="200"
        :width="90"
      />
    </div>
    <div class="shifts">
      <VBtn @click="shift('right', 'top')"
        ><VIcon>mdi-chevron-right</VIcon></VBtn
      >
      <VBtn @click="shift('right', 'bottom')"
        ><VIcon>mdi-chevron-right</VIcon></VBtn
      >
    </div>
  </div>
</template>
