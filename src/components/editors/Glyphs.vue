<script setup lang="tsx">
import { computed } from "vue";
import type {
  DiagLine,
  GlyphData,
  GlyphHalf,
  GlyphHalfData,
  VertLine,
} from "../../types";
import {
  getInitialGlyph,
  glyphIsEmpty,
  hashGrapheme,
  setGlyphSideEqual,
} from "../../utils";

const props = withDefaults(
  defineProps<{
    centerline?: boolean;
    readonly?: boolean;
    hidePlaceholders?: boolean;
    width?: number;
    height?: number;
    /**
     * The color that the glyph should render
     */
    color?: string;
    /**
     * Embedded text within the glyph
     */
    text?: string;
    lengthAdjust?: "spacing" | "spacingAndGlyphs";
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
    lengthAdjust: "spacing",
    centerline: true,
    readonly: true,
  },
);
const sWidth = 6;
// Adjust aspect ratio to make it a little wider and a little more squat
const aspectRatio = computed(() => (props.readonly ? 1 : 40 / 60));
const perGlyphVWidth = 100;
const vHeight = computed(() => perGlyphVWidth / aspectRatio.value);
const vHMid = computed(() => vHeight.value / 2);

const heightSansCenterline = computed(() => props.width / aspectRatio.value);
const model = defineModel<GlyphData[]>({ required: true });
const cTOffsetFactor = computed(() =>
  props.centerline ? (props.readonly ? 15 / 60 : 10 / 60) : 0,
);
const inViewCTHeight = computed(() => vHeight.value * cTOffsetFactor.value * 2);
const inViewCTStart = vHMid;
const inViewCTMid = computed(() => vHMid.value + inViewCTHeight.value / 2);
const hasText = computed(() => !!props.text);
const textHeightFactor = computed(() => (hasText.value ? 75 / 60 : 0));
const inViewTextHeight = computed(() => vHeight.value * textHeightFactor.value);
const inViewCTBotMid = computed(
  () => inViewCTMid.value + inViewTextHeight.value,
);
const inViewCTEnd = computed(
  () => inViewCTBotMid.value + inViewCTHeight.value / 2,
);

const inViewTextFontSize = computed(() => (inViewTextHeight.value * 4) / 5);

const cTOffset = computed(
  () => heightSansCenterline.value * cTOffsetFactor.value,
);
const textHeight = computed(
  () => heightSansCenterline.value * textHeightFactor.value,
);
const centerlineHeight = computed(() => cTOffset.value * 2);
const circleFactor = 10 / 60;
const inViewCircleHeight = computed(() => vHeight.value * circleFactor);
const inViewCircleMid = computed(
  () =>
    vHeight.value +
    inViewCTHeight.value +
    inViewTextHeight.value +
    inViewCircleHeight.value / 2 -
    sWidth / 2,
);
const circleHeight = computed(() => heightSansCenterline.value * circleFactor);
const viewPortHeight = computed(
  () =>
    vHeight.value +
    inViewCTHeight.value +
    inViewTextHeight.value +
    inViewCircleHeight.value,
);
const height = computed(
  () =>
    heightSansCenterline.value +
    centerlineHeight.value +
    textHeight.value +
    circleHeight.value,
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
const numGlyphs = computed(() => Math.max(glyphs.value.length, 1));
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
function vertToLines({
  data: glyph,
  glyphIndex,
  property,
  x,
  yBottom,
  yMid,
  yTop,
  readonly,
}: {
  x: number;
  yBottom: number;
  yMid: number;
  yTop: number;
  data: GlyphHalfData;
  property: "left" | "right" | "middle";
  readonly: boolean;
  glyphIndex: number;
}): Line[] {
  const lines: Line[] = [];
  const vert = glyph[property];
  const className = property === "middle" ? "" : property;
  if (readonly) {
    if (!vert.bottom && !vert.top) return lines;
    if (vert.bottom && vert.top) {
      lines.push({
        active: true,
        glyphIndex,
        property,
        subProp: "bottom",
        type: "vert",
        x1: x,
        x2: x,
        y1: yBottom,
        y2: yTop,
        class: className,
      });
      return lines;
    }
  }
  lines.push(
    {
      x1: x,
      x2: x,
      y1: yBottom,
      y2: yMid,
      active: vert.bottom,
      type: "vert",
      glyphIndex,
      property,
      subProp: "bottom",
      class: className ? `bottom ${className}` : undefined,
    },
    {
      x1: x,
      x2: x,
      y1: yMid,
      y2: yTop,
      active: vert.top,
      type: "vert",
      glyphIndex,
      property,
      subProp: "top",
      class: className ? `top ${className}` : undefined,
    },
  );
  return lines;
}
function glyphDataToLines(
  glyph: GlyphData,
  half: GlyphHalf,
  glyphIndex: number,
) {
  const data = glyph[half];
  const lines: Line[] = [];
  const xStart = glyphIndex * 100;
  const xMin = Math.max(sWidth / 2, xStart);
  const xMax = Math.min(
    numGlyphs.value * 100 - sWidth / 2,
    (glyphIndex + 1) * 100,
  );
  // const yTopBase = half === "bottom" ? vHMid.value : 0;
  const yTop = half === "bottom" ? inViewCTEnd.value : 0;
  // yTopBase +
  // (half === "bottom" && props.centerline ? inViewCTHeight.value : 0);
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
  // const yTop = half==='bottom'? props.centerline
  if (glyphIndex === 0) {
    lines.push(
      ...vertToLines({
        data,
        glyphIndex,
        property: "left",
        readonly: props.readonly,
        x: xMin,
        yBottom,
        yMid,
        yTop,
      }),
    );
  }
  lines.push(
    ...vertToLines({
      data,
      glyphIndex,
      property: "middle",
      readonly: props.readonly,
      x: xMid,
      yBottom,
      yMid,
      yTop,
    }),
  );
  if (glyphIndex === 0 || glyphIndex !== numGlyphs.value - 1 || true) {
    lines.push(
      ...vertToLines({
        data,
        glyphIndex,
        property: "right",
        readonly: props.readonly,
        x: xMax,
        yBottom,
        yMid,
        yTop,
      }),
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
    const xMin = Math.max(sWidth / 2, xStart);
    const xMax = Math.min(
      numGlyphs.value * 100 - sWidth / 2,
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
  glyphs[glyphIndex].hash = hashGrapheme(glyph);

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
  const glyph = { ...glyphs[glyphIndex], circle: !glyphs[glyphIndex].circle };
  glyph.hash = hashGrapheme(glyph);
  model.value = glyphs.with(glyphIndex, glyph);
}
const centerlines = computed(() => {
  const lines: LineBase[] = [
    {
      x1: sWidth / 2,
      x2: numGlyphs.value * 100 - sWidth / 2,
      y1: inViewCTMid.value,
      y2: inViewCTMid.value,
    },
  ];
  if (hasText.value) {
    lines.push({
      x1: sWidth / 2,
      x2: numGlyphs.value * 100 - sWidth / 2,
      y1: inViewCTBotMid.value,
      y2: inViewCTBotMid.value,
    });
  }
  // const xMin = 2 * sWidth;
  const glyphs = model.value;
  for (let i = 0; i < model.value.length; ++i) {
    const { top, bottom } = glyphs[i];
    const xStart = i * 100;
    const xMin = Math.max(sWidth / 2, xStart);
    const xMax = Math.min(numGlyphs.value * 100 - sWidth / 2, (i + 1) * 100);
    const xMid = (xMax + xMin) / 2;
    const centerYMid = inViewCTMid; // 75 + inViewCTHeight / 2;
    const centerYTop = inViewCTStart; // 75;
    const prevTop = glyphs[i - 1]?.top as GlyphHalfData | undefined;
    const nextTop = glyphs[i + 1]?.top as GlyphHalfData | undefined;

    // const yTopBase = 0;
    // const yTop = yTopBase;
    // const yBottomBase = yTop + 75;
    // const yBottom = yBottomBase;
    // const yMid = (yBottom + yTop) / 2;
    if (
      i === 0 &&
      (top.left.bottom || (bottom.left.top && (top.x.bl || prevTop?.x.br)))
    ) {
      lines.push({
        x1: xMin,
        x2: xMin,
        y1: centerYTop.value,
        y2: centerYMid.value,
        class: "center-vert left",
      });
    }
    if (
      top.middle.bottom ||
      (bottom.middle.top && (top.tri.br || top.tri.bl))
    ) {
      lines.push({
        x1: xMid,
        x2: xMid,
        y1: centerYTop.value,
        y2: centerYMid.value,
        class: "center-vert ",
      });
    }
    if (top.right.bottom || (bottom.right.top && (top.x.br || nextTop?.x.bl))) {
      lines.push({
        x1: xMax,
        x2: xMax,
        y1: centerYTop.value,
        y2: centerYMid.value,
        class: "center-vert right",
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
.center-vert {
  stroke-linecap: butt;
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
    :style="{
      width: actualWidth,
      height,
      '--s-width-base': sWidth,
      color,
    }"
  >
    <g class="top">
      <template
        v-for="line of topLines"
        :key="`${line.glyphIndex}${line.property}${line.subProp}`"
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
    <g class="text" v-if="props.text">
      <text
        :x="0"
        :y="(inViewCTBotMid + inViewCTMid) / 2"
        :textLength="viewPortWidth"
        :lengthAdjust="lengthAdjust"
        fill="currentColor"
        :style="{
          fontSize: inViewTextFontSize,
          alignmentBaseline: 'central',
        }"
      >
        {{ props.text }}
      </text>
    </g>
    <g class="bottom">
      <template
        v-for="line of bottomLines"
        :key="`${line.glyphIndex}${line.property}${line.subProp}`"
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
    <g v-if="centerline">
      <line
        v-if="centerline"
        class="stroke"
        v-for="line of centerlines"
        :key="`${line.x1}${line.x2}${line.y1}${line.y2}`"
        v-bind="line"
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
