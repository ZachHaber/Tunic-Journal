<script setup lang="tsx">
import { computed } from "vue";
import type { DiagLine, GlyphData, GlyphHalf, VertLine } from "../../types";
import {
  getInitialGlyph,
  glyphIsEmpty,
  hashGlyph,
  setGlyphSideEqual,
} from "../../utils";

const props = withDefaults(
  defineProps<{
    centerLine?: boolean;
    readonly?: boolean;
    hidePlaceholders?: boolean;
    width?: number;
    height?: number;
    /**
     * The color that the glyph should render
     */
    color?: string;
  }>(),
  {
    /**
     * Width per glyph displayed
     */
    width: 40,
    // /**
    //  * The total height of the entire glyph
    //  */
    // height: 60,
    color: "var(--text-1)",
  },
);
const sWidth = 6;
// Adjust aspect ratio to make it a little wider and a little more squat
const aspectRatio = computed(() => (props.readonly ? 1 : 40 / 60));
const perGlyphVWidth = 100;
const vHeight = computed(() => perGlyphVWidth / aspectRatio.value);
const vHMid = computed(() => vHeight.value / 2);
const vHMin = 0;
const vHMax = vHeight;
const heightSansCenterline = computed(() => props.width / aspectRatio.value);
const model = defineModel<GlyphData[]>({ required: true });
const cTOffsetFactor = computed(() => (props.readonly ? 15 / 60 : 10 / 60));
const inViewCTHeight = computed(() => vHeight.value * cTOffsetFactor.value * 2);
const inViewCTStart = vHMid;
const inViewCTEnd = computed(() => vHMid.value + inViewCTHeight.value);
const inViewCTMid = computed(
  () => (inViewCTStart.value + inViewCTEnd.value) / 2,
);
const cTOffset = computed(
  () => heightSansCenterline.value * cTOffsetFactor.value,
);
const centerlineHeight = computed(() =>
  props.centerLine ? cTOffset.value * 2 : 0,
);
const circleFactor = 10 / 60;
const inViewCircleHeight = computed(() => vHeight.value * circleFactor);
const inViewCircleMid = computed(
  () =>
    vHeight.value +
    (props.centerLine ? inViewCTHeight.value : 0) +
    inViewCircleHeight.value / 2 -
    sWidth / 2,
);
const circleHeight = computed(() => heightSansCenterline.value * circleFactor);
const viewPortHeight = computed(
  () =>
    vHeight.value +
    (props.centerLine ? inViewCTHeight.value : 0) +
    inViewCircleHeight.value,
);
const height = computed(
  () =>
    heightSansCenterline.value + centerlineHeight.value + circleHeight.value,
);
const newGlyphBase = computed(() => {
  if (props.readonly) return undefined;
  if (!model.value.length) {
    return getInitialGlyph();
  }
  if (
    !glyphIsEmpty(
      model.value.at(-1)!,
      model.value.length > 1 ? ["left"] : undefined,
    )
  ) {
    return setGlyphSideEqual(
      getInitialGlyph(),
      "left",
      model.value.at(-1)!,
      "right",
    );
  }
  return undefined;
});
const glyphs = computed(() => {
  if (newGlyphBase.value) {
    return [...model.value, newGlyphBase.value];
  }
  return model.value;
});
const numGlyphs = computed(() => glyphs.value.length);
const viewPortWidth = computed(() => (numGlyphs.value || 1) * 100);
const actualWidth = computed(() => (numGlyphs.value || 1) * props.width);
type LineBase = {
  x1: string | number;
  x2: string | number;
  y1: string | number;
  y2: string | number;
  class?: string;
};
type Line = LineBase & {
  px1?: string;
  px2?: string;
  active: boolean;
  glyphIndex: number;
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
function glyphDataToLines(
  glyph: GlyphData,
  half: GlyphHalf,
  glyphIndex: number,
) {
  const data = glyph[half];
  const lines: Line[] = [];
  const xStart = glyphIndex * 100;
  const xMin = Math.max(2 * sWidth, xStart);
  const xMax = Math.min(numGlyphs.value * 100 - sWidth, (glyphIndex + 1) * 100);
  const yTopBase = half === "bottom" ? vHMid.value : 0;
  const yTop =
    yTopBase +
    (half === "bottom" && props.centerLine ? inViewCTHeight.value : 0);
  const yBottomBase = yTop + vHeight.value / 2;
  const yBottom = yBottomBase;
  const yMid = (yBottom + yTop) / 2;
  const xMid = (xMax + xMin) / 2;
  // if (half === "top") {
  //   console.log({
  //     height: height.value,
  //     heightSansCenterline: heightSansCenterline.value,
  //     viewPortHeight: viewPortHeight.value,
  //     cTOffset: cTOffset.value,
  //     yTop,
  //     yMid,
  //     yBottom,
  //     xMin,
  //     xMid,
  //     xMax,
  //   });
  // }
  // const yTop = half==='bottom'? props.centerLine
  if (glyphIndex === 0) {
    lines.push(
      {
        // x1: "0",
        // x2: "0",
        x1: xMin,
        x2: xMin,
        y1: yBottom,
        y2: yMid,
        active: !!data?.left.bottom,
        type: "vert",
        glyphIndex,
        property: "left",
        subProp: "bottom",
        class: "bottom left",
      },
      {
        // x1: "0",
        // x2: "0",
        x1: xMin,
        x2: xMin,
        y1: yMid,
        y2: yTop,
        active: !!data?.left.top,
        type: "vert",
        glyphIndex,
        property: "left",
        subProp: "top",
        class: "top left",
      },
    );
  }
  lines.push(
    {
      x1: xMid,
      x2: xMid,
      y1: yBottom,
      y2: yMid,
      active: !!data?.middle.bottom,
      type: "vert",
      glyphIndex,
      property: "middle",
      subProp: "bottom",
    },
    {
      x1: xMid,
      x2: xMid,
      y1: yMid,
      y2: yTop,
      active: !!data?.middle.top,
      type: "vert",
      glyphIndex,
      property: "middle",
      subProp: "top",
    },
  );
  if (glyphIndex === 0 || glyphIndex !== numGlyphs.value - 1 || true) {
    lines.push(
      {
        // x1: "100",
        // x2: "100",
        x1: xMax,
        x2: xMax,
        y1: yBottom,
        y2: yMid,
        active: !!data?.right.bottom,
        type: "vert",
        glyphIndex,
        property: "right",
        subProp: "bottom",
        class: "bottom right",
      },
      {
        // x1: "100",
        // x2: "100",
        x1: xMax,
        x2: xMax,
        y1: yMid,
        y2: yTop,
        active: !!data?.right.top,
        type: "vert",
        glyphIndex,
        property: "right",
        subProp: "top",
        class: "top right",
      },
    );
  }
  lines.push(
    {
      x1: xMin,
      x2: xMid,
      y1: yBottom,
      y2: yMid,
      active: !!data?.x.bl,
      type: "diag",
      glyphIndex,
      property: "x",
      subProp: "bl",
    },
    {
      x1: xMin,
      x2: xMid,
      y1: yTop,
      y2: yMid,
      active: !!data?.x.tl,
      type: "diag",
      glyphIndex,
      property: "x",
      subProp: "tl",
    },
    {
      x1: xMid,
      x2: xMax,
      y1: yMid,
      y2: yBottom,
      active: !!data?.x.br,
      type: "diag",
      glyphIndex,
      property: "x",
      subProp: "br",
    },
    {
      x1: xMid,
      x2: xMax,
      y1: yMid,
      y2: yTop,
      active: !!data?.x.tr,
      type: "diag",
      glyphIndex,
      property: "x",
      subProp: "tr",
    },
  );
  lines.push(
    {
      x1: xMin,
      x2: xMid,
      y1: yMid,
      y2: yBottom,
      active: !!data?.tri.bl,
      type: "diag",
      glyphIndex,
      property: "tri",
      subProp: "bl",
    },
    {
      x1: xMin,
      x2: xMid,
      y1: yMid,
      y2: yTop,
      active: !!data?.tri.tl,
      type: "diag",
      glyphIndex,
      property: "tri",
      subProp: "tl",
    },
    {
      x1: xMid,
      x2: xMax,
      y1: yBottom,
      y2: yMid,
      active: !!data?.tri.br,
      type: "diag",
      glyphIndex,
      property: "tri",
      subProp: "br",
    },
    {
      x1: xMid,
      x2: xMax,
      y1: yTop,
      y2: yMid,
      active: !!data?.tri.tr,
      type: "diag",
      glyphIndex,
      property: "tri",
      subProp: "tr",
    },
  );
  return lines;
}
const topLines = computed(() => {
  return glyphs.value.flatMap((glyph, i) => glyphDataToLines(glyph, "top", i));
  // return glyphDataToLines(model.value, "top", 0);
});
const bottomLines = computed(() => {
  return glyphs.value.flatMap((glyph, i) =>
    glyphDataToLines(glyph, "bottom", i),
  );
  // return glyphDataToLines(model.value, "bottom", 0);
});
const circles = computed(() => {
  const circles: {
    cy: number;
    cx: number;
    r: number;
    active: boolean;
    glyphIndex: number;
  }[] = [];
  for (let glyphIndex = 0; glyphIndex < glyphs.value.length; ++glyphIndex) {
    const xStart = glyphIndex * 100;
    const xMin = Math.max(2 * sWidth, xStart);
    const xMax = Math.min(
      numGlyphs.value * 100 - sWidth,
      (glyphIndex + 1) * 100,
    );
    const xMid = (xMax + xMin) / 2;
    circles.push({
      active: glyphs.value[glyphIndex].circle,
      cx: xMid,
      cy: inViewCircleMid.value,
      r: inViewCircleHeight.value / 2,
      glyphIndex,
    });
  }
  return circles;
});
function toggleLine(half: "top" | "bottom", line: Line) {
  if (props.readonly) return;
  const glyphs = model.value.slice();
  const { glyphIndex } = line;
  if (glyphIndex === model.value.length) {
    if (newGlyphBase.value) {
      glyphs.push(newGlyphBase.value);
    } else {
      return;
    }
  }
  if (line.type === "diag") {
    const glyph = glyphs[glyphIndex];
    glyphs[glyphIndex] = {
      ...glyph,
      [half]: {
        ...glyph[half],
        [line.property]: {
          ...glyph[half][line.property],
          [line.subProp]: !glyph[half][line.property][line.subProp],
        },
      },
    };
  } else {
    const glyph = glyphs[glyphIndex];
    glyphs[glyphIndex] = {
      ...glyph,
      [half]: {
        ...glyph[half],
        [line.property]: {
          ...glyph[half][line.property],
          [line.subProp]: !glyph[half][line.property][line.subProp],
        },
      },
    };
  }
  const glyph = glyphs[glyphIndex];
  const leftGlyph = glyphs[glyphIndex - 1];
  if (leftGlyph && line.property === "left") {
    glyphs[glyphIndex - 1] = setGlyphSideEqual(
      leftGlyph,
      "right",
      glyph,
      "left",
    );
  }
  for (let i = glyphs.length - 1; i >= 0; --i) {
    if (!glyphIsEmpty(glyphs[i], i !== 0 ? ["left"] : undefined)) {
      break;
    }
    glyphs.splice(i, 1);
  }
  if (glyphIndex >= glyphs.length) {
    // Glyphs were removed - including the current edited one!
    model.value = glyphs;
    return;
  }
  const rightGlyph = glyphs[glyphIndex + 1];
  if (rightGlyph && line.property === "right") {
    glyphs[glyphIndex + 1] = setGlyphSideEqual(
      rightGlyph,
      "left",
      glyph,
      "right",
    );
  }
  glyphs[glyphIndex].hash = hashGlyph(glyph, undefined);

  model.value = glyphs;
}
function toggleCircle(glyphIndex: number) {
  if (props.readonly) return;
  const glyphs = model.value.slice();
  if (glyphIndex === model.value.length) {
    if (newGlyphBase.value) {
      glyphs.push(newGlyphBase.value);
    } else {
      return;
    }
  }
  const glyph = glyphs[glyphIndex];
  model.value[glyphIndex] = {
    ...glyph,
    circle: !glyph.circle,
  };
}
const centerLines = computed(() => {
  const lines: LineBase[] = [];
  // const xMin = 2 * sWidth;
  const glyphs = model.value;
  for (let i = 0; i < model.value.length; ++i) {
    const top = glyphs[i].top;
    const xStart = i * 100;
    const xMin = Math.max(2 * sWidth, xStart);
    const xMax = Math.min(numGlyphs.value * 100 - sWidth, (i + 1) * 100);
    const xMid = (xMax + xMin) / 2;
    const centerYMid = inViewCTMid; // 75 + inViewCTHeight / 2;
    const centerYTop = inViewCTStart; // 75;

    // const yTopBase = 0;
    // const yTop = yTopBase;
    // const yBottomBase = yTop + 75;
    // const yBottom = yBottomBase;
    // const yMid = (yBottom + yTop) / 2;
    if (i === 0 && (top.left.bottom || top.x.bl)) {
      lines.push({
        x1: xMin,
        x2: xMin,
        y1: centerYTop.value,
        y2: centerYMid.value,
        class: "left",
      });
    }
    if (top.middle.bottom || top.tri.br /*|| top.tri.bl */) {
      lines.push({
        x1: xMid,
        x2: xMid,
        y1: centerYTop.value,
        y2: centerYMid.value,
      });
    }
    if (
      ((i === 0 || i !== glyphs.length - 1) &&
        top.right.bottom) /*|| top.x.br*/ ||
      glyphs.at(i + 1)?.top.x.bl
    ) {
      lines.push({
        x1: xMax,
        x2: xMax,
        y1: centerYTop.value,
        y2: centerYMid.value,
        class: "right",
      });
    }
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
  stroke: currentColor;
  stroke-linecap: round;
  /* stroke-miterlimit: 20;
  stroke-linejoin: miter; */
}
.placeholder {
  --s-width: calc(var(--s-width-base) * 1.5 * var(--s-width-mult));
  opacity: 0.5;
  stroke: var(--placeholder);
  &:hover {
    stroke: var(--placeholder-hover);
    z-index: 5;
  }
  &:is(.active, .hide) {
    stroke: transparent;
    &:hover {
      stroke: var(--placeholder-hover);
    }
  }
}
svg {
  color: var(--text-1);
  --c-t-off: 5;
  --s-width-mult: 1;
  --s-width: calc(var(--s-width-base) * var(--s-width-mult));
  --circ-radius: calc(var(--s-width-base) * 2 * var(--s-width-mult));
  user-select: none;
}
</style>
<template>
  <svg
    class="glyph"
    :viewBox="`0 0 ${viewPortWidth} ${viewPortHeight}`"
    :style="{ width: actualWidth, height, '--s-width-base': sWidth, color }"
  >
    <g class="top">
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
        ></line>
      </template>
    </g>
    <g class="bottom">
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
    </g>
    <g v-if="centerLine">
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
        :y1="inViewCTMid"
        x2="100%"
        :y2="inViewCTMid"
      ></line>
    </g>
    <g>
      <template v-for="circle of circles" :key="circle.glyphIndex">
        <circle
          v-if="!readonly"
          class="placeholder"
          :class="{ active: circle.active, hide: props.hidePlaceholders }"
          :cx="circle.cx"
          :cy="circle.cy"
          :r="circle.r"
          @click="toggleCircle(circle.glyphIndex)"
        ></circle>
        <circle
          v-if="circle.active"
          class="stroke"
          :cx="circle.cx"
          :cy="circle.cy"
          :r="circle.r"
        ></circle>
      </template>
    </g>
  </svg>
</template>
