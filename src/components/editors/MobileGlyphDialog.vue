<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef } from "vue";
import type { GlyphWord, Grapheme } from "../../types";
import Glyphs from "./Glyphs.vue";
import { useDebounceFn, useResizeObserver } from "@vueuse/core";
import {
  getColor,
  glyphMime,
  hashRegex,
  hashWord,
  invertHashGraphemes,
} from "../../utils.ts";
import WordTooltip from "../WordTooltip.vue";
import { useSettings } from "../../utils/hooks.ts";
import { toast } from "../../helpers.ts";
const { centerline = true, predictions } = defineProps<{
  centerline?: boolean;
  predictions?: GlyphWord[];
}>();
const modelValue = defineModel<Grapheme[]>({ required: true });
const open = defineModel<boolean>("open", { default: false });
const emit = defineEmits<{
  (e: "click:prediction", value: GlyphWord): void;
}>();

const glyphRef = useTemplateRef("mobileGlyph");
const mapRef = useTemplateRef("map");
const glyphDimensions = reactive({ width: 0, scrollWidth: 0, mapWidth: 0 });
const glyphPercent = computed(() =>
  glyphDimensions.scrollWidth
    ? glyphDimensions.width / glyphDimensions.scrollWidth
    : 1,
);
const scrollWidth = computed(() => {
  if (!glyphDimensions.mapWidth) return 25;
  return glyphDimensions.mapWidth * glyphPercent.value;
});
const scrollWidthPx = computed(() => {
  return `${scrollWidth.value}px`;
});
const glyphSvgRef = useTemplateRef("mobileGlyphSvg");
const glyphSvgElem = computed(() => glyphSvgRef.value?.$el as SVGElement);
useResizeObserver([glyphRef, mapRef, glyphSvgElem], (entries) => {
  for (const entry of entries) {
    if (entry.target === glyphRef.value?.$el) {
      glyphDimensions.width = entry.contentBoxSize[0].inlineSize;
      glyphDimensions.scrollWidth = entry.target.scrollWidth;
    } else if (entry.target === mapRef.value) {
      glyphDimensions.mapWidth = entry.contentBoxSize[0].inlineSize;
    } else if (entry.target === glyphSvgElem.value) {
      glyphDimensions.scrollWidth = entry.contentBoxSize[0].inlineSize;
    }
  }
});
function onMapClick(ev: PointerEvent) {
  const xPos = ev.offsetX;
  const elem = ev.currentTarget as HTMLDivElement;
  const percent = Math.max(0, xPos - scrollWidth.value / 2) / elem.clientWidth;
  const glyphX = percent * glyphDimensions.scrollWidth;
  const glyphEl = glyphRef.value?.$el as HTMLElement | undefined;
  if (!glyphEl) return;
  glyphEl.scrollLeft = glyphX;
}
const dragging = ref(false);
function onDrag(ev: PointerEvent) {
  if (!dragging.value) return;
  const xPos = ev.offsetX;
  const elem = (ev.currentTarget ?? mapRef.value) as HTMLDivElement;
  const percent = Math.max(0, xPos - scrollWidth.value / 2) / elem.clientWidth;
  const glyphX = percent * glyphDimensions.scrollWidth;
  const glyphEl = glyphRef.value?.$el as HTMLElement | undefined;
  if (!glyphEl) return;
  glyphEl.scrollLeft = glyphX;
}
const debouncedDrag = useDebounceFn(onDrag, 10, { maxWait: 20 });
const settings = useSettings();
async function handlePaste() {
  const [item] = await navigator.clipboard.read();
  if (!item) return;
  if (item.types.includes(glyphMime)) {
    const result = await item.getType(glyphMime).then((blob) => blob.text());
    if (hashRegex.test(result)) {
      modelValue.value = invertHashGraphemes(result).slice(0, 2);
    } else {
      toast.error(`Invalid glyph pasted! ${result}`);
    }
  }
}
const copiedOpen = ref<HTMLElement | null>();
async function handleCopy(ev: MouseEvent) {
  const target = ev.currentTarget as HTMLElement | null;
  await navigator.clipboard.write([
    new ClipboardItem({ [glyphMime]: hashWord(modelValue.value) }),
  ]);
  copiedOpen.value = target;
  // copiedOpen.value = true;
  setTimeout(() => {
    copiedOpen.value = null;
  }, 2000);
}
</script>
<style lang="css" scoped>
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
.predictionsWrapper {
  display: flex;
  flex-direction: column;
}
.predictions {
  display: flex;
  flex-direction: row;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: thin;
  min-height: calc(
    var(--show-centerline, 1) * 10px + 23.333px + var(--size-1) * 2
  );
  gap: var(--size-2);
  & > :hover {
    cursor: pointer;
    background-color: var(--surface-2);
  }
}
.prediction {
  display: flex;
  align-content: center;
  padding: var(--size-1);
}
.leftHandedActions {
  justify-content: flex-start;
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
  <VDialog v-model="open" :contentClass="$style.editDialog">
    <VCard class="editCard">
      <VCardTitle
        ><div
          class="map"
          ref="map"
          @click="onMapClick"
          @pointerdown="dragging = true"
          @pointercancel="dragging = false"
          @pointerup="dragging = false"
          @pointermove="debouncedDrag"
        >
          <Glyphs
            :modelValue="modelValue"
            :width="20"
            :centerline
            showExtraAnyway
          />
          <!-- <div class="scrollIndicator"></div> -->
        </div>
      </VCardTitle>
      <VCardText class="editText" ref="mobileGlyph">
        <Glyphs
          ref="mobileGlyphSvg"
          v-model="modelValue"
          :readonly="false"
          disableCopy
          :centerline
          :width="180"
        />
        <div
          class="scrollIndicator"
          :style="{ '--scroll-width': scrollWidthPx }"
        ></div>
      </VCardText>
      <slot name="predictions" :predictions>
        <div class="predictionsWrapper" v-if="predictions">
          <div class="predictions">
            <WordTooltip
              v-for="word of predictions"
              :key="word.id"
              :word
              location="top center"
            >
              <template #activator="{ props: attrs }">
                <div
                  v-bind="attrs"
                  class="prediction"
                  @click="emit('click:prediction', word)"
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
      </slot>
      <slot name="extras"></slot>
      <VCardActions :class="{ leftHandedActions: settings.leftHanded }">
        <template v-if="settings.leftHanded">
          <slot name="actions:append" :leftHanded="settings.leftHanded"></slot>
          <VBtn @click="open = false">Close</VBtn>
          <slot name="actions:prepend" :leftHanded="settings.leftHanded">
            <VBtn :disabled="!modelValue.length" @click="handleCopy"
              >Copy <VIcon>mdi-clipboard</VIcon></VBtn
            >
            <VBtn @click="handlePaste"
              >Paste <VIcon>mdi-content-paste</VIcon></VBtn
            >
            <VSpacer />
            <VBtn @click="modelValue = []">Clear</VBtn>
          </slot>
        </template>
        <template v-else>
          <slot name="actions:prepend" :leftHanded="settings.leftHanded">
            <VBtn @click="modelValue = []">Clear</VBtn>
            <VSpacer />
            <VBtn @click="handlePaste"
              >Paste <VIcon>mdi-content-paste</VIcon></VBtn
            >
            <VBtn :disabled="!modelValue.length" @click="handleCopy"
              >Copy <VIcon>mdi-clipboard</VIcon></VBtn
            >
          </slot>
          <VBtn @click="open = false">Close</VBtn>
          <slot name="actions:append" :leftHanded="settings.leftHanded"></slot>
        </template>
        <VTooltip
          v-if="copiedOpen"
          :modelValue="!!copiedOpen"
          :target="copiedOpen"
          location="bottom center"
        >
          Copied. Press the paste button in this modal to replace a glyph with
          this.
        </VTooltip>
      </VCardActions>
    </VCard>
  </VDialog>
</template>
