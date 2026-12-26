<script setup lang="tsx">
import { computed, ref, watchEffect } from "vue";
import type { Grapheme, GlyphWord, ReplaceWordEvent } from "../../types";
import {
  analyzeHashForSimilarity,
  applyGraphemeSideHalf,
  filterMap,
  getColor,
  getInitialGrapheme,
  glyphMime,
  graphemeIsEmpty,
  hashRegex,
  hashSimilarity,
  hashWord,
  invertHashGraphemes,
  zIgnore,
} from "../../utils";
import Glyphs from "./Glyphs.vue";
import { useLiveQuery } from "../../queries/dexieVue.ts";
import { db } from "../../db.ts";
import WordTooltip from "../WordTooltip.vue";
import { toast } from "../../helpers.ts";
import { isMobile$ } from "../../utils/hooks.ts";
import MobileGlyphDialog from "./MobileGlyphDialog.vue";
const props = defineProps<{
  centerline: boolean;
  hidePlaceholders?: boolean;
}>();
const graphemes = defineModel<Grapheme[]>({ required: true });

const emit = defineEmits<{
  (e: "replaceWord", v: ReplaceWordEvent): void;
}>();

const { data: allGlyphs } = useLiveQuery({
  query: () =>
    db.words.where({ type: "glyph" }).toArray((r) => r as GlyphWord[]),
  defaultValue: [],
});
const wordHash = computed(() => {
  return graphemes.value.map((grapheme) => grapheme.hash).join("|");
});

const wordHashAnalysis = computed(() =>
  analyzeHashForSimilarity(wordHash.value),
);

const relevantGlyphs = computed(() => {
  const data = graphemes.value;
  if (!data.length) return [];
  // Either directly on or shifted by half
  // if shifted by half, then verts shifted over,
  // but diags/tri shifted and swapped
  // If circle exists, cannot shift by half!
  return filterMap(allGlyphs.value, (word) => {
    const score = hashSimilarity(word.hash, wordHashAnalysis.value);
    if (score === Number.MAX_SAFE_INTEGER) return zIgnore;
    // // Skip the current word - its already there!
    if (word.hash === wordHash.value) return zIgnore;
    return {
      item: word,
      score,
    };
  }).sort((a, b) => {
    return a.score - b.score;
  });
});
const predictions = computed(() => {
  return relevantGlyphs.value.slice(0, 5).map(({ item }) => item);
});
// watchEffect(() => {
//   console.log(relevantGlyphs.value);
// });

function updateGlyphs(newGlyphs: Grapheme[]) {
  graphemes.value = newGlyphs;
  shiftedBy.value = 0;
}
const shiftedBy = ref(0);
function shift(direction: "left" | "right", half: "top" | "bottom") {
  if (!graphemes.value.length) return;
  const updatedGraphemes = graphemes.value.slice();
  const directionSign = direction === "left" ? -1 : 1;
  const originalShiftedBy = shiftedBy.value;
  if (half === "bottom") {
    const onlyCircles = updatedGraphemes.every(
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
    let carryover = getInitialGrapheme();
    for (let i = updatedGraphemes.length - 1; i >= 0; --i) {
      const grapheme = updatedGraphemes[i];
      const nextCarryover = applyGraphemeSideHalf(
        undefined,
        "right",
        grapheme,
        "left",
        half,
        {
          circle: half === "bottom" && shiftedBy.value === -2 ? "apply" : false,
        },
      );
      updatedGraphemes[i] = applyGraphemeSideHalf(
        applyGraphemeSideHalf(grapheme, "left", grapheme, "right", half, {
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
        i === updatedGraphemes.length - 1 &&
        graphemeIsEmpty(updatedGraphemes[i], ["left"])
      ) {
        updatedGraphemes.splice(i, 1);
      }
      carryover = nextCarryover;
    }
    if (!graphemeIsEmpty(carryover, ["right"])) {
      // You cannot shift past the start of the glyph. That wouldn't really make sense.
      shiftedBy.value = originalShiftedBy;
      return;
    }
  } else {
    let carryover = getInitialGrapheme();
    for (let i = 0; i < updatedGraphemes.length; ++i) {
      const grapheme = updatedGraphemes[i];
      const nextCarryover = applyGraphemeSideHalf(
        undefined,
        "left",
        grapheme,
        "right",
        half,
        {
          circle: half === "bottom" && shiftedBy.value === 2 ? "apply" : false,
        },
      );
      updatedGraphemes[i] = applyGraphemeSideHalf(
        applyGraphemeSideHalf(grapheme, "right", grapheme, "left", half, {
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
    if (!graphemeIsEmpty(carryover, ["left"])) {
      updatedGraphemes.push(carryover);
    }
  }
  if (shiftedBy.value === 2 || shiftedBy.value === -2) {
    shiftedBy.value = 0;
  }
  graphemes.value = updatedGraphemes;
}
watchEffect((cleanup) => {
  const controller = new AbortController();
  document.addEventListener(
    "paste",
    async (ev) => {
      if (ev.defaultPrevented) return;
      const [item] = await navigator.clipboard.read();
      if (!item) return;
      if (item.types.includes(glyphMime)) {
        const result = await item
          .getType(glyphMime)
          .then((blob) => blob.text());
        if (hashRegex.test(result)) {
          graphemes.value = invertHashGraphemes(result);
        } else {
          toast.error(`Invalid glyph pasted! ${result}`);
        }
      }
    },
    { signal: controller.signal },
  );
  cleanup(() => {
    controller.abort();
  });
});
const editModalOpen = ref(false);
function openEditModal() {
  editModalOpen.value = true;
}
function clearGlyph() {
  graphemes.value = [];
}
async function pasteGlyph() {
  const [item] = await navigator.clipboard.read();
  if (!item) return;
  if (item.types.includes(glyphMime)) {
    const result = await item.getType(glyphMime).then((blob) => blob.text());
    if (hashRegex.test(result)) {
      graphemes.value = invertHashGraphemes(result).slice(0, 2);
    } else {
      toast.error(`Invalid glyph pasted! ${result}`);
    }
  }
}
const copiedOpen = ref<HTMLElement | null>();
async function copyGlyph(ev: MouseEvent) {
  const target = ev.currentTarget as HTMLElement | null;
  await navigator.clipboard.write([
    new ClipboardItem({ [glyphMime]: hashWord(graphemes.value) }),
  ]);
  copiedOpen.value = target;
  setTimeout(() => {
    copiedOpen.value = null;
  }, 2000);
}
</script>
<style lang="css" scoped>
.word {
  display: flex;
  align-items: stretch;
  overflow-x: auto;
  /* flex-shrink: 0;
  max-width: 100dvw; */
}
.FormWord {
  /* display: flex; */
  gap: var(--size-1);
  display: grid;
  grid-template-columns: max-content 1fr max-content max-content;
  grid-template-rows: min-content;
}
.shifts {
  display: flex;
  flex-direction: column;
  justify-content: stretch;
  gap: var(--size-1);
  .v-btn {
    height: unset;
    flex-basis: 0px;
    flex-shrink: 1;
    flex-grow: 1;
  }
}
.v-icon {
  font-size: 2em;
}
.predictionsWrapper {
  display: flex;
  flex-direction: column;
}
.predictions {
  display: flex;
  flex-direction: column;
  overscroll-behavior-y: contain;
  overflow-y: auto;
  scrollbar-width: thin;
  & > :hover {
    cursor: pointer;
    background-color: var(--surface-2);
  }
  flex-shrink: 1;
  flex-grow: 1;
  flex-basis: calc(var(--show-centerline, 1) * 50px + 157px);
}
.prediction {
  display: flex;
  align-content: center;
  padding: var(--size-1);
}
@media (hover: none) or (width <= 600px) {
  .FormWord {
    grid-template-columns: max-content 1fr max-content;
  }
  .predictionsWrapper {
    min-height: calc(
      var(--show-centerline, 1) * 10px + 23.333px + var(--size-1) * 2
    );
    grid-column: span 3;
    flex-direction: row;
    overflow-y: unset;
    overflow-x: auto;
    overscroll-behavior-x: contain;
  }
  .predictions {
    flex-direction: row;
    gap: var(--size-2);
  }
}
.editText {
  padding-inline: 0;
  overflow-x: scroll;
  scrollbar-width: auto;
  scroll-timeline: --glyph-scroll inline;
}
.editCard {
  padding: var(--size-2);
}
.map {
  display: inline-flex;
  position: relative;
  anchor-name: --glyph-overview;
  touch-action: none;
}
.scrollIndicator {
  --scroll-width: 50px;
  position: absolute;
  top: anchor(top);
  bottom: anchor(bottom);
  width: var(--scroll-width);
  opacity: 0.5;
  background-color: var(--surface-4);
  animation-name: action;
  animation-timing-function: linear;
  animation-timeline: --glyph-scroll;
  position-anchor: --glyph-overview;
  pointer-events: none;
}
@keyframes action {
  from {
    left: anchor(left);
  }
  to {
    left: calc(anchor(right) - var(--scroll-width));
  }
}
</style>
<style lang="css" module>
.editDialog {
  margin: 0;
  max-width: 100dvw;
  width: 100dvw;
  max-height: 100dvh;
}
</style>
<template>
  <div class="FormWord" :style="{ '--show-centerline': +centerline }">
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
    <button class="word" v-if="isMobile$" @click="openEditModal">
      <div>
        <Glyphs
          disableCopy
          :modelValue="graphemes"
          showExtraAnyway
          :centerline
          :hidePlaceholders="false"
          :width="50"
          useEditAspect
        ></Glyphs>
      </div>
    </button>
    <div v-else class="word">
      <div>
        <Glyphs
          :readonly="false"
          :modelValue="graphemes"
          @update:modelValue="updateGlyphs"
          :centerline
          :hidePlaceholders
          :width="90"
        ></Glyphs>
      </div>
    </div>
    <MobileGlyphDialog
      :modelValue="graphemes"
      @update:modelValue="updateGlyphs"
      v-model:open="editModalOpen"
      :centerline
      :predictions="predictions"
      @click:prediction="emit('replaceWord', { word: $event })"
    >
      <template #actions:prepend>
        <VBtn @click="clearGlyph">Clear</VBtn>
        <VSpacer />
        <VBtn @click="pasteGlyph">Paste <VIcon>mdi-content-paste</VIcon></VBtn>
        <VBtn @click="copyGlyph" :disabled="!graphemes.length"
          >Copy <VIcon>mdi-clipboard</VIcon></VBtn
        >
        <VTooltip
          v-if="copiedOpen"
          :modelValue="!!copiedOpen"
          :target="copiedOpen"
          location="bottom center"
        >
          Copied. Press the paste while editing a glyph to replace a glyph with
          this.
        </VTooltip>
      </template>
    </MobileGlyphDialog>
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
    <div class="predictionsWrapper" v-if="!isMobile$">
      <div class="predictions">
        <WordTooltip v-for="word of predictions" :key="word.id" :word>
          <template #activator="{ props: attrs }">
            <div
              v-bind="attrs"
              class="prediction"
              @click="emit('replaceWord', { word })"
            >
              <Glyphs
                :centerline="centerline"
                readonly
                :width="20"
                :color="getColor(word.color)"
                :modelValue="word.graphemes"
              />
            </div>
          </template>
        </WordTooltip>
      </div>
    </div>
  </div>
</template>
