<script setup lang="tsx">
import { computed } from "vue";
import type { DiagLine, GlyphData, GlyphHalfData, VertLine } from "../types";

const props = withDefaults(
  defineProps<{
    centerLine?: boolean;
    readonly?: boolean;
    hidePlaceholders?: boolean;
    width?: number;
    height?: number;
  }>(),
  {
    width: 40,
    /**
     * The total height of the entire glyph
     */
    height: 60,
  },
);
const model = defineModel<GlyphData>({ required: true });
const cTOffsetFactor = 10 / 60;
const cTOffset = computed(() => props.height * cTOffsetFactor);
const centerlineHeight = computed(() => 2 + cTOffset.value * 2);
const halfHeight = computed(() => (props.height - centerlineHeight.value) / 2);

type LineBase = {
  x1: string;
  x2: string;
  y1: string;
  y2: string;
  class?: string;
};
type Line = LineBase & {
  px1?: string;
  px2?: string;
  active: boolean;
} & (
    | {
        property: "x" | "tri";
        type: "diag";
        subProp: keyof DiagLine;
      }
    | {
        property: "left" | "middle" | "right";
        type: "vert";
        subProp: keyof VertLine;
      }
  );
function glyphDataToLines(half?: GlyphHalfData) {
  const lines: Line[] = [];
  lines.push(
    {
      x1: "calc(0% + var(--s-width)/2)",
      x2: "calc(0% + var(--s-width)/2)",
      y1: "100%",
      y2: "50%",
      active: !!half?.left.bottom,
      type: "vert",
      property: "left",
      subProp: "bottom",
      class: "bottom left",
    },
    {
      x1: "calc(0% + var(--s-width)/2)",
      x2: "calc(0% + var(--s-width)/2)",
      y1: "50%",
      y2: "0%",
      active: !!half?.left.top,
      type: "vert",
      property: "left",
      subProp: "top",
      class: "top left",
    },
  );
  lines.push(
    {
      x1: "50%",
      y1: "100%",
      x2: "50%",
      y2: "50%",
      active: !!half?.middle.bottom,
      type: "vert",
      property: "middle",
      subProp: "bottom",
    },
    {
      x1: "50%",
      y1: "50%",
      x2: "50%",
      y2: "0%",
      active: !!half?.middle.top,
      type: "vert",
      property: "middle",
      subProp: "top",
    },
  );
  lines.push(
    {
      x1: "calc(100% - var(--s-width)/2)",
      x2: "calc(100% - var(--s-width)/2)",
      y1: "100%",
      y2: "50%",
      active: !!half?.right.bottom,
      type: "vert",
      property: "right",
      subProp: "bottom",
      class: "bottom right",
    },
    {
      x1: "calc(100% - var(--s-width)/2)",
      x2: "calc(100% - var(--s-width)/2)",
      y1: "50%",
      y2: "0%",
      active: !!half?.right.top,
      type: "vert",
      property: "right",
      subProp: "top",
      class: "top right",
    },
  );
  lines.push(
    {
      x1: "0%",
      x2: "50%",
      y1: "100%",
      y2: "50%",
      active: !!half?.x.bl,
      type: "diag",
      property: "x",
      subProp: "bl",
    },
    {
      x1: "0%",
      x2: "50%",
      y1: "0%",
      y2: "50%",
      active: !!half?.x.tl,
      type: "diag",
      property: "x",
      subProp: "tl",
    },
    {
      x1: "50%",
      y1: "50%",
      x2: "100%",
      y2: "100%",
      active: !!half?.x.br,
      type: "diag",
      property: "x",
      subProp: "br",
    },
    {
      x1: "50%",
      y1: "50%",
      x2: "100%",
      y2: "0%",
      active: !!half?.x.tr,
      type: "diag",
      property: "x",
      subProp: "tr",
    },
  );
  lines.push(
    {
      x1: "0%",
      x2: "50%",
      y1: "50%",
      y2: "100%",
      active: !!half?.tri.bl,
      type: "diag",
      property: "tri",
      subProp: "bl",
    },
    {
      x1: "0%",
      x2: "50%",
      y1: "50%",
      y2: "0%",
      active: !!half?.tri.tl,
      type: "diag",
      property: "tri",
      subProp: "tl",
    },
    {
      x1: "50%",
      x2: "100%",
      y1: "100%",
      y2: "50%",
      active: !!half?.tri.br,
      type: "diag",
      property: "tri",
      subProp: "br",
    },
    {
      x1: "50%",
      x2: "100%",
      y1: "0%",
      y2: "50%",
      active: !!half?.tri.tr,
      type: "diag",
      property: "tri",
      subProp: "tr",
    },
  );
  return lines;
}
const topLines = computed(() => {
  return glyphDataToLines(model.value?.top);
});
const bottomLines = computed(() => {
  return glyphDataToLines(model.value?.bottom);
});
function toggleLine(half: "top" | "bottom", line: Line) {
  if (props.readonly) return;
  if (line.type === "diag") {
    model.value = {
      ...model.value,
      [half]: {
        ...model.value[half],
        [line.property]: {
          ...model.value[half][line.property],
          [line.subProp]: !model.value[half][line.property][line.subProp],
        },
      },
    };
  } else {
    model.value = {
      ...model.value,
      [half]: {
        ...model.value[half],
        [line.property]: {
          ...model.value[half][line.property],
          [line.subProp]: !model.value[half][line.property][line.subProp],
        },
      },
    };
  }
}
function toggleCircle() {
  if (props.readonly) return;
  model.value = {
    ...model.value,
    circle: !model.value.circle,
  };
}
const centerLines = computed(() => {
  const lines: LineBase[] = [];
  const top = model.value.top;
  if (top.left.bottom || top.x.bl) {
    lines.push({
      x1: "calc(0% + var(--s-width)/2)",
      x2: "calc(0% + var(--s-width)/2)",
      y1: "0%",
      y2: "50%",
      class: "left",
    });
  }
  if (top.middle.bottom || top.tri.br /*|| top.tri.bl */) {
    lines.push({
      x1: "50%",
      x2: "50%",
      y1: "0%",
      y2: "50%",
    });
  }
  if (top.right.bottom /*|| top.x.br*/) {
    lines.push({
      x1: "calc(100% - var(--s-width)/2)",
      x2: "calc(100% - var(--s-width)/2)",
      y1: "0%",
      y2: "50%",
      class: "right",
    });
  }
  return lines;
});
</script>
<style scoped>
line {
  stroke-width: var(--s-width);
}

circle {
  stroke-width: var(--s-width);
  fill: transparent;
}
.stroke {
  --s-width: calc(var(--s-width-base) * var(--s-width-mult));
  pointer-events: none;
  stroke: var(--text-h);
  stroke-linecap: round;
  /* stroke-miterlimit: 20;
  stroke-linejoin: miter; */
}
.placeholder {
  --s-width: round(
    up,
    calc(var(--s-width-base) * 2.5 * var(--s-width-mult)),
    1px
  );
  opacity: 0.5;
  stroke: var(--gray-8);
  &:hover {
    stroke: var(--gray-5);
    z-index: 5;
  }
  &:is(.active, .hide) {
    stroke: transparent;
    &:hover {
      stroke: var(--gray-5);
    }
  }
}
.glyph:not(:first-child) .left {
  --s-width-mult: 0.7;
}

.glyph:not(:last-child) .right {
  --s-width-mult: 0.7;
}
.glyph:has(+ .glyph .top .placeholder.top.left:hover)
  .top
  .placeholder.top.right {
  stroke: var(--gray-5);
}
.glyph:has(+ .glyph .top .placeholder.bottom.left:hover)
  .top
  .placeholder.bottom.right {
  stroke: var(--gray-5);
}
.glyph:has(.top .placeholder.bottom.right:hover)
  + .glyph
  .top
  .placeholder.bottom.left {
  stroke: var(--gray-5);
}
.glyph:has(.top .placeholder.top.right:hover)
  + .glyph
  .top
  .placeholder.top.left {
  stroke: var(--gray-5);
}
.glyph:has(+ .glyph .bottom .placeholder.top.left:hover)
  .bottom
  .placeholder.top.right {
  stroke: var(--gray-5);
}
.glyph:has(+ .glyph .bottom .placeholder.bottom.left:hover)
  .bottom
  .placeholder.bottom.right {
  stroke: var(--gray-5);
}
.glyph:has(.bottom .placeholder.bottom.right:hover)
  + .glyph
  .bottom
  .placeholder.bottom.left {
  stroke: var(--gray-5);
}
.glyph:has(.bottom .placeholder.top.right:hover)
  + .glyph
  .bottom
  .placeholder.top.left {
  stroke: var(--gray-5);
}

svg {
  color: var(--text-h);
  --c-t-off: 5%;
  /* --s-width-base: 3px; */
  --s-width-mult: 1;
  --s-width: calc(var(--s-width-base) * var(--s-width-mult));
  --circ-radius: calc(var(--s-width-base) * 2 * var(--s-width-mult));
  user-select: none;
  /* overflow: visible; */
}
</style>
<template>
  <div class="glyph">
    <svg view-box="0 0 100 100" :width="width" :height="halfHeight" class="top">
      <template
        v-for="line of topLines"
        :key="`${line.property}${line.subProp}`"
      >
        <line
          v-if="!readonly"
          class="placeholder"
          :class="[
            line.class,
            { active: line.active, hide: props.hidePlaceholders },
          ]"
          :x1="line.px1 ?? line.x1"
          :x2="line.px2 ?? line.x2"
          :y1="line.y1"
          :y2="line.y2"
          stroke="var(--place-color)"
          @click="toggleLine('top', line)"
        ></line>
        <line
          class="stroke"
          :class="line.class"
          v-if="line.active"
          :x1="line.x1"
          :x2="line.x2"
          :y1="line.y1"
          :y2="line.y2"
          cs
          stroke="currentColor"
        ></line>
      </template>
    </svg>
    <svg
      v-if="centerLine"
      view-box="0 0 200 200"
      :width="width"
      :height="centerlineHeight"
    >
      <line
        class="stroke"
        v-for="line of centerLines"
        :key="line.x1"
        v-bind="line"
      ></line>
      <line
        v-if="centerLine"
        class="stroke"
        x1="0"
        y1="50%"
        x2="100%"
        y2="50%"
      ></line>
    </svg>
    <svg
      view-box="0 0 200 200"
      :width="width"
      :height="halfHeight"
      class="bottom"
    >
      <template
        v-for="line of bottomLines"
        :key="`${line.property}${line.subProp}`"
      >
        <line
          v-if="!readonly"
          class="placeholder"
          :class="[
            line.class,
            { active: line.active, hide: props.hidePlaceholders },
          ]"
          :x1="line.px1 ?? line.x1"
          :x2="line.px2 ?? line.x2"
          :y1="line.y1"
          :y2="line.y2"
          @click="toggleLine('bottom', line)"
        ></line>
        <line
          class="stroke"
          :class="line.class"
          v-if="line.active"
          :x1="line.x1"
          :x2="line.x2"
          :y1="line.y1"
          :y2="line.y2"
        ></line>
      </template>
    </svg>
    <svg :width="width" height="calc(var(--circ-radius)*2 + 2px)">
      <circle
        v-if="!readonly"
        class="placeholder"
        :class="{ active: model.circle, hide: props.hidePlaceholders }"
        cx="50%"
        cy="50%"
        r="var(--circ-radius)"
        @click="toggleCircle"
      ></circle>
      <circle
        v-if="model.circle"
        class="stroke"
        cx="50%"
        cy="50%"
        r="var(--circ-radius)"
      ></circle>
    </svg>
  </div>
</template>
