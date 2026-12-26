<script setup lang="tsx">
import { computed, ref, useTemplateRef } from "vue";
import type {
  DiagLine,
  Grapheme,
  GraphemeHalf,
  GraphemeHalfData,
  VertLine,
} from "../../types";
import {
  getInitialGrapheme,
  glyphMime,
  graphemeIsEmpty,
  hashGrapheme,
  hashWord,
  setGraphemeSideEqual,
} from "../../utils";
import { toast } from "../../helpers";

const props = withDefaults(
  defineProps<{
    centerline?: boolean;
    readonly?: boolean;
    /**
     * Allows showing the extra new grapheme even in readonly mode
     */
    showExtraAnyway?: boolean;
    /**
     * When in read only mode, still use the edit-mode's aspect ratio
     */
    useEditAspect?: boolean;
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
    /**
     *  Max number of graphemes to display;
     */
    maxGraphemes?: number;
    onClick?: (ev: PointerEvent) => void;
    disableCopy?: boolean;
  }>(),
  {
    /**
     * Width per grapheme displayed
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
    disableCopy: false,
  },
);
const sWidth = 6;
// Adjust aspect ratio to make it a little wider and a little more squat
const useReadonlyAspect = computed(
  () => props.readonly && !props.useEditAspect,
);
const aspectRatio = computed(() => (useReadonlyAspect.value ? 1 : 40 / 60));
const perGraphemeVWidth = 100;
const vHeight = computed(() => perGraphemeVWidth / aspectRatio.value);
const vHMid = computed(() => vHeight.value / 2);

const heightSansCenterline = computed(() => props.width / aspectRatio.value);
const model = defineModel<Grapheme[]>({ required: true });
const cTOffsetFactor = computed(() =>
  props.centerline ? (useReadonlyAspect.value ? 15 / 60 : 10 / 60) : 0,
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
const newGraphemeBase = computed(() => {
  if (props.readonly && !props.showExtraAnyway) return undefined;
  if (props.maxGraphemes != null && model.value.length >= props.maxGraphemes) {
    return undefined;
  }
  if (!model.value.length) {
    return getInitialGrapheme();
  }
  if (
    !graphemeIsEmpty(
      model.value.at(-1)!,
      model.value.length > 1 ? ["left"] : undefined,
    )
  ) {
    return setGraphemeSideEqual(
      getInitialGrapheme(),
      "left",
      model.value.at(-1)!,
      "right",
    );
  }
  return undefined;
});
const graphemes = computed(() => {
  if (newGraphemeBase.value) {
    return [...model.value, newGraphemeBase.value];
  }
  return model.value;
});
const numGraphemes = computed(() => Math.max(graphemes.value.length, 1));
const viewPortWidth = computed(() => (numGraphemes.value || 1) * 100);
const actualWidth = computed(() => (numGraphemes.value || 1) * props.width);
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
  graphemeIndex: number;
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
  data: grapheme,
  graphemeIndex,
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
  data: GraphemeHalfData;
  property: "left" | "right" | "middle";
  readonly: boolean;
  graphemeIndex: number;
}): Line[] {
  const lines: Line[] = [];
  const vert = grapheme[property];
  const className = property === "middle" ? "" : property;
  if (readonly) {
    if (!vert.bottom && !vert.top) return lines;
    if (vert.bottom && vert.top) {
      lines.push({
        active: true,
        graphemeIndex,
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
      graphemeIndex,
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
      graphemeIndex,
      property,
      subProp: "top",
      class: className ? `top ${className}` : undefined,
    },
  );
  return lines;
}
function graphemeHalfToLines(
  grapheme: Grapheme,
  half: GraphemeHalf,
  graphemeIndex: number,
) {
  const data = grapheme[half];
  const lines: Line[] = [];
  const xStart = graphemeIndex * 100;
  const xMin = Math.max(sWidth / 2, xStart);
  const xMax = Math.min(
    numGraphemes.value * 100 - sWidth / 2,
    (graphemeIndex + 1) * 100,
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
  if (graphemeIndex === 0) {
    lines.push(
      ...vertToLines({
        data,
        graphemeIndex,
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
      graphemeIndex,
      property: "middle",
      readonly: props.readonly,
      x: xMid,
      yBottom,
      yMid,
      yTop,
    }),
  );
  if (graphemeIndex === 0 || graphemeIndex !== numGraphemes.value - 1 || true) {
    lines.push(
      ...vertToLines({
        data,
        graphemeIndex,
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
      graphemeIndex,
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
      graphemeIndex,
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
      graphemeIndex,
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
      graphemeIndex,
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
      graphemeIndex,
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
      graphemeIndex,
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
      graphemeIndex,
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
      graphemeIndex,
      property: "tri",
      subProp: "tr",
    },
  );
  return lines;
}
const topLines = computed(() => {
  return graphemes.value.flatMap((grapheme, i) =>
    graphemeHalfToLines(grapheme, "top", i),
  );
});
const bottomLines = computed(() => {
  return graphemes.value.flatMap((grapheme, i) =>
    graphemeHalfToLines(grapheme, "bottom", i),
  );
});
const circles = computed(() => {
  const circles: {
    cy: number;
    cx: number;
    r: number;
    active: boolean;
    graphemeIndex: number;
  }[] = [];
  for (
    let graphemeIndex = 0;
    graphemeIndex < graphemes.value.length;
    ++graphemeIndex
  ) {
    const xStart = graphemeIndex * 100;
    const xMin = Math.max(sWidth / 2, xStart);
    const xMax = Math.min(
      numGraphemes.value * 100 - sWidth / 2,
      (graphemeIndex + 1) * 100,
    );
    const xMid = (xMax + xMin) / 2;
    circles.push({
      active: graphemes.value[graphemeIndex].circle,
      cx: xMid,
      cy: inViewCircleMid.value,
      r: inViewCircleHeight.value / 2,
      graphemeIndex,
    });
  }
  return circles;
});
function toggleLine(half: "top" | "bottom", line: Line) {
  if (props.readonly) return;
  const graphemes = model.value.slice();
  const { graphemeIndex } = line;
  if (graphemeIndex === model.value.length) {
    if (newGraphemeBase.value) {
      graphemes.push(newGraphemeBase.value);
    } else {
      return;
    }
  }
  if (line.type === "diag") {
    const grapheme = graphemes[graphemeIndex];
    graphemes[graphemeIndex] = {
      ...grapheme,
      [half]: {
        ...grapheme[half],
        [line.property]: {
          ...grapheme[half][line.property],
          [line.subProp]: !grapheme[half][line.property][line.subProp],
        },
      },
    };
  } else {
    const grapheme = graphemes[graphemeIndex];
    graphemes[graphemeIndex] = {
      ...grapheme,
      [half]: {
        ...grapheme[half],
        [line.property]: {
          ...grapheme[half][line.property],
          [line.subProp]: !grapheme[half][line.property][line.subProp],
        },
      },
    };
  }
  const grapheme = graphemes[graphemeIndex];
  const leftGrapheme = graphemes[graphemeIndex - 1];
  if (leftGrapheme && line.property === "left") {
    graphemes[graphemeIndex - 1] = setGraphemeSideEqual(
      leftGrapheme,
      "right",
      grapheme,
      "left",
    );
  }
  for (let i = graphemes.length - 1; i >= 0; --i) {
    if (!graphemeIsEmpty(graphemes[i], i !== 0 ? ["left"] : undefined)) {
      break;
    }
    graphemes.splice(i, 1);
  }
  if (graphemeIndex >= graphemes.length) {
    // graphemes were removed - including the current edited one!
    model.value = graphemes;
    return;
  }
  const rightGrapheme = graphemes[graphemeIndex + 1];
  if (rightGrapheme && line.property === "right") {
    graphemes[graphemeIndex + 1] = setGraphemeSideEqual(
      rightGrapheme,
      "left",
      grapheme,
      "right",
    );
  }
  graphemes[graphemeIndex].hash = hashGrapheme(grapheme);

  model.value = graphemes;
}
function toggleCircle(graphemeIndex: number) {
  if (props.readonly) return;
  const graphemes = model.value.slice();
  if (graphemeIndex === model.value.length) {
    if (newGraphemeBase.value) {
      graphemes.push(newGraphemeBase.value);
    } else {
      return;
    }
  }
  const grapheme = {
    ...graphemes[graphemeIndex],
    circle: !graphemes[graphemeIndex].circle,
  };
  grapheme.hash = hashGrapheme(grapheme);
  model.value = graphemes.with(graphemeIndex, grapheme);
}
const centerlines = computed(() => {
  const lines: LineBase[] = [
    {
      x1: sWidth / 2,
      x2: numGraphemes.value * 100 - sWidth / 2,
      y1: inViewCTMid.value,
      y2: inViewCTMid.value,
    },
  ];
  if (hasText.value) {
    lines.push({
      x1: sWidth / 2,
      x2: numGraphemes.value * 100 - sWidth / 2,
      y1: inViewCTBotMid.value,
      y2: inViewCTBotMid.value,
    });
  }
  // const xMin = 2 * sWidth;
  const graphemes = model.value;
  for (let i = 0; i < model.value.length; ++i) {
    const { top, bottom } = graphemes[i];
    const xStart = i * 100;
    const xMin = Math.max(sWidth / 2, xStart);
    const xMax = Math.min(numGraphemes.value * 100 - sWidth / 2, (i + 1) * 100);
    const xMid = (xMax + xMin) / 2;
    const centerYMid = inViewCTMid; // 75 + inViewCTHeight / 2;
    const centerYTop = inViewCTStart; // 75;
    const prevTop = graphemes[i - 1]?.top as GraphemeHalfData | undefined;
    const nextTop = graphemes[i + 1]?.top as GraphemeHalfData | undefined;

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
const svgRef = useTemplateRef("glyph");
const copiedOpen = ref(false);
async function handleRightClick(ev: PointerEvent) {
  if (props.disableCopy) return;
  if (!model.value.length) return;
  if (ev.ctrlKey || ev.altKey || ev.shiftKey) return;
  try {
    ev.preventDefault();
    await navigator.clipboard.write([
      new ClipboardItem({ [glyphMime]: hashWord(model.value) }),
    ]);
    copiedOpen.value = true;
    setTimeout(() => {
      copiedOpen.value = false;
    }, 1000);
  } catch (error) {
    console.error(error);
    toast.error("Failed to copy glyph");
  }
}
defineExpose({
  $el: svgRef,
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
  cursor: pointer;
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
  <VTooltip
    v-if="svgRef && copiedOpen"
    :eager="false"
    :target="svgRef"
    :modelValue="copiedOpen"
  >
    Copied
  </VTooltip>
  <svg
    v-bind="$attrs"
    ref="glyph"
    class="glyph"
    :viewBox="`0 0 ${viewPortWidth} ${viewPortHeight}`"
    :style="{
      width: actualWidth,
      height,
      '--s-width-base': sWidth,
      color,
    }"
    @click="onClick"
    @contextmenu="handleRightClick"
  >
    <g class="top">
      <template
        v-for="line of topLines"
        :key="`${line.graphemeIndex}${line.property}${line.subProp}`"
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
        :key="`${line.graphemeIndex}${line.property}${line.subProp}`"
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
      <template v-for="circle of circles" :key="circle.graphemeIndex">
        <circle
          v-if="!readonly"
          class="placeholder"
          :class="{ active: circle.active, hide: props.hidePlaceholders }"
          :cx="circle.cx"
          :cy="circle.cy"
          :r="circle.r"
          @click="toggleCircle(circle.graphemeIndex)"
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
