import type { Get, Paths } from "type-fest";
import type {
  Candidate,
  DiagLine,
  GlyphData,
  GlyphHalf,
  GlyphHalfData,
  GlyphSide,
  GlyphWord,
} from "./types";
import type { RouteLocationRaw } from "vue-router";
import { capitalize } from "lodash-es";

export const getInitialGlyph = (): GlyphData => ({
  top: {
    left: {
      bottom: false,
      top: false,
    },
    middle: {
      bottom: false,
      top: false,
    },
    right: {
      bottom: false,
      top: false,
    },
    tri: {
      bl: false,
      br: false,
      tl: false,
      tr: false,
    },
    x: {
      bl: false,
      br: false,
      tl: false,
      tr: false,
    },
  },
  bottom: {
    left: {
      bottom: false,
      top: false,
    },
    middle: {
      bottom: false,
      top: false,
    },
    right: {
      bottom: false,
      top: false,
    },
    tri: {
      bl: false,
      br: false,
      tl: false,
      tr: false,
    },
    x: {
      bl: false,
      br: false,
      tl: false,
      tr: false,
    },
  },
  circle: false,
  hash: "",
});

export function glyphIsEmpty(
  glyph: GlyphData,
  ignoreSides?: ("left" | "right")[],
): boolean {
  const verts = ["left", "middle", "right"] as const;
  const diags = ["x", "tri"] as const;
  const halves = ["top", "bottom"] as const;
  const diagPieces = ["bl", "br", "tl", "tr"] satisfies (keyof DiagLine)[];
  if (glyph.circle) return false;
  for (const half of halves) {
    for (const diag of diags) {
      for (const key of diagPieces) {
        if (glyph[half][diag][key]) return false;
      }
    }
    for (const vert of verts) {
      if (ignoreSides?.includes(vert as "left" | "right")) continue;
      for (const key of halves) {
        if (glyph[half][vert][key]) return false;
      }
    }
  }
  return true;
}

export function isSideEqual(
  glyphA: GlyphData,
  sideA: "left" | "right",
  glyphB: GlyphData,
  sideB: "left" | "right",
): boolean {
  return (
    glyphA.bottom[sideA].bottom === glyphB.bottom[sideB].bottom &&
    glyphA.bottom[sideA].top === glyphB.bottom[sideB].top &&
    glyphA.top[sideA].bottom === glyphB.top[sideB].bottom &&
    glyphA.top[sideA].top === glyphB.top[sideB].top
  );
}
export function setGlyphSideEqual(
  glyphA: GlyphData,
  sideA: "left" | "right",
  glyphB: GlyphData,
  sideB: "left" | "right",
): GlyphData {
  const newGlyph: GlyphData = {
    ...glyphA,
    bottom: { ...glyphA.bottom, [sideA]: { ...glyphB.bottom[sideB] } },
    top: { ...glyphA.top, [sideA]: { ...glyphB.top[sideB] } },
  };
  newGlyph.hash = hashGrapheme(newGlyph);
  return newGlyph;
}

const halves = ["top", "bottom"] as const;
export const emptyHash = "0000000000000000-";
export const emptyGraphemeHash = "0000000000000000-|0000000000000000-";
// v:1234 =>
//   1|  |3
//   2|  |4
// d:5678 =>
//    5\/7
//    6/\8

// 1111111111111111c|1011111111111110-|1111111111111111c|1111111111111111-
// 1234567812345678c|1034567812345670-
// const leftProperties = [
//   {
//     section: 'left',
//     properties:
//   }
// ] satisfies {section: keyof GlyphHalfData, properties: GlyphHalfData}[]
const leftProperties = {
  left: {
    section: "left",
    properties: {
      top: 0,
      bottom: 1,
    },
  },
  middle: {
    section: "middle",
    properties: {
      top: 2,
      bottom: 3,
    },
  },
  x: {
    section: "x",
    properties: {
      tl: 4,
      bl: 5,
    },
  },
  tri: {
    section: "tri",
    properties: {
      tl: 6,
      bl: 7,
    },
  },
} satisfies {
  [P in keyof GlyphHalfData]?: {
    section: P;
    properties: { [SP in keyof GlyphHalfData[P]]?: number };
  };
};
const rightProperties = {
  middle: {
    section: "middle",
    properties: {
      top: 0,
      bottom: 1,
    },
  },
  right: {
    section: "right",
    properties: {
      top: 2,
      bottom: 3,
    },
  },
  tri: {
    section: "tri",
    properties: {
      tr: 4,
      br: 5,
    },
  },
  x: {
    section: "x",
    properties: {
      tr: 6,
      br: 7,
    },
  },
} satisfies {
  [P in keyof GlyphHalfData]?: {
    section: P;
    properties: { [SP in keyof GlyphHalfData[P]]?: number };
  };
};
const allHashProperties = [
  Object.values(leftProperties),
  Object.values(rightProperties),
];
export function hashGrapheme(grapheme: GlyphData): string {
  let hash = "";
  for (const sections of allHashProperties) {
    const isLeft = hash === "";
    let sideHash = "";

    for (const half of halves) {
      for (const section of sections) {
        if (section.section === "x" || section.section === "tri") {
          const data = grapheme[half][section.section];
          for (const property of objectKeys(section.properties)) {
            sideHash += data[property] ? "1" : "0";
          }
        } else {
          const data = grapheme[half][section.section];
          for (const property of objectKeys(section.properties)) {
            sideHash += data[property] ? "1" : "0";
          }
        }
      }
    }
    sideHash += isLeft && grapheme.circle ? "c" : "-";
    hash += `${isLeft ? "" : "|"}${sideHash}`;
  }
  return hash;
}
export function invertHashGraphemes(hash: string): GlyphData[] {
  const sectionHashes = hash.split("|");
  const halfOffset = 8;
  const graphemes: GlyphData[] = [];
  for (let i = 0; i < sectionHashes.length; i += 2) {
    const grapheme = getInitialGlyph();
    for (let sectionIdx = 0; sectionIdx < 2; ++sectionIdx) {
      const isLeft = sectionIdx === 0;
      const sectionHash = sectionHashes[i + sectionIdx];
      const sectionsData = allHashProperties[sectionIdx];
      for (const half of halves) {
        const offset = half === "bottom" ? halfOffset : 0;
        for (const section of sectionsData) {
          if (section.section === "tri" || section.section === "x") {
            for (const [key, propertyIndex] of objectEntries(
              section.properties,
            )) {
              const index = propertyIndex + offset;
              if (sectionHash[index] === "1") {
                grapheme[half][section.section][key as keyof DiagLine] = true;
              }
            }
          } else {
            for (const [key, propertyIndex] of objectEntries(
              section.properties,
            )) {
              const index = propertyIndex + offset;
              if (sectionHash[index] === "1") {
                grapheme[half][section.section][key] = true;
              }
            }
          }
        }
      }
      if (isLeft && sectionHash.at(-1) === "c") {
        grapheme.circle = true;
      }
    }
    grapheme.hash = sectionHashes.slice(i, i + 2).join("|");
    if (import.meta.env.DEV && grapheme.hash !== hashGrapheme(grapheme)) {
      console.error("Grapheme failed to survive inversion properly!", {
        grapheme,
        hash: grapheme.hash,
        inversionHash: hashGrapheme(grapheme),
      });
    }
    graphemes.push(grapheme);
  }
  return graphemes;
}
export function hashGraphemesRegex(graphemes: GlyphData[]): string {
  const anyValue = "([01])";
  const anyCirc = "([-c])";
  const hashes: string[] = [];
  let firstValueIdx: number | undefined;
  let lastValueIdx: number | undefined;
  for (const grapheme of graphemes) {
    for (const sections of allHashProperties) {
      const isLeft = hashes.length % 2 === 0;
      let sideHash = "";
      let hasValue = false;

      for (const half of halves) {
        for (const section of sections) {
          if (section.section === "x" || section.section === "tri") {
            const data = grapheme[half][section.section];
            for (const property of objectKeys(section.properties)) {
              if (data[property]) hasValue = true;
              sideHash += data[property] ? "1" : anyValue;
            }
          } else {
            const data = grapheme[half][section.section];
            for (const property of objectKeys(section.properties)) {
              if (data[property]) hasValue = true;
              sideHash += data[property] ? "1" : anyValue;
            }
          }
        }
      }
      if (isLeft && grapheme.circle) hasValue = true;
      sideHash += isLeft && grapheme.circle ? "c" : anyCirc;
      hashes.push(sideHash);
      if (hasValue) {
        lastValueIdx = hashes.length - 1;
        if (firstValueIdx == null) {
          firstValueIdx = hashes.length - 1;
        }
      }
    }
  }
  if (firstValueIdx == null || lastValueIdx == null) return "";
  return hashes.slice(firstValueIdx, lastValueIdx + 1).join("\\|");
}

export function hashWord(
  word: GlyphWord | GlyphData[],
  force?: boolean,
): string {
  if (!force && "hash" in word) return word.hash;
  let hash = "";
  for (const glyph of Array.isArray(word) ? word : word.glyphs) {
    const glyphHash = hashGrapheme(glyph);
    hash += `${hash ? "|" : ""}${glyphHash}`;
  }
  return hash;
}

const sideProperties = {
  left: [
    "left.bottom",
    "left.top",
    "middle.bottom",
    "middle.top",
    "tri.bl",
    "tri.tl",
    "x.bl",
    "x.tl",
  ],
  right: [
    "right.bottom",
    "right.top",
    "middle.bottom",
    "middle.top",
    "tri.br",
    "tri.tr",
    "x.br",
    "x.tr",
  ],
} satisfies Record<GlyphSide, Paths<GlyphHalfData>[]>;
const sidePropertyMapping = {
  left: {
    "left.bottom": "middle.bottom",
    "left.top": "middle.top",
    "middle.bottom": "right.bottom",
    "middle.top": "right.top",
    "tri.bl": "x.br",
    "tri.tl": "x.tr",
    "x.bl": "tri.br",
    "x.tl": "tri.tr",
  } satisfies Record<
    (typeof sideProperties)["left"][number],
    (typeof sideProperties)["right"][number]
  >,
  right: {
    "right.bottom": "middle.bottom",
    "right.top": "middle.top",
    "middle.bottom": "left.bottom",
    "middle.top": "left.top",
    "tri.br": "x.bl",
    "tri.tr": "x.tl",
    "x.br": "tri.bl",
    "x.tr": "tri.tl",
  } satisfies Record<
    (typeof sideProperties)["right"][number],
    (typeof sideProperties)["left"][number]
  >,
} satisfies Record<GlyphSide, Record<string, string>>;

export function applyGlyphSideHalf(
  applyTo: GlyphData | undefined,
  applyToSide: GlyphSide,
  applyFrom: GlyphData,
  applyFromSide: GlyphSide,
  half: "top" | "bottom",
  {
    keepOtherSide = true,
    keepOtherHalf = true,
    circle = half === "top" ? "keep" : "apply",
  }: {
    /**
     * @default true
     */
    keepOtherSide?: boolean;
    /**
     * @default true
     */
    keepOtherHalf?: boolean;
    /**
     * Only applies when the half is either `bottom` or `keepOtherHalf` is enabled
     * - apply: applies the circle from applyFrom
     * - keep: keeps whatever circle exists already
     * - boolean: applies directly to the circle
     * @default `keep`|`apply`  based on which half
     */
    circle?: "apply" | "keep" | boolean;
  } = {},
): GlyphData {
  const glyph = getInitialGlyph();
  const otherSide: GlyphSide = applyToSide === "left" ? "right" : "left";
  const otherHalf: GlyphHalf = half === "top" ? "bottom" : "top";
  for (const key of sideProperties[applyToSide]) {
    const fromKey =
      applyFromSide === applyToSide
        ? key
        : sidePropertyMapping[applyToSide][
            key as keyof (typeof sidePropertyMapping)[typeof applyToSide]
          ];
    setDeep(glyph[half], key, getDeep(applyFrom[half], fromKey));
  }
  if (half === "bottom" || keepOtherHalf) {
    if (circle === "keep") {
      glyph.circle = applyTo?.circle ?? false;
    } else if (circle === "apply") {
      glyph.circle = applyFrom.circle;
    } else {
      glyph.circle = circle;
    }
  }
  if (applyTo && keepOtherSide) {
    for (const key of sideProperties[otherSide]) {
      setDeep(glyph[half], key, getDeep(applyTo[half], key));
    }
  }
  if (applyTo && keepOtherHalf) {
    for (const keys of Object.values(sideProperties)) {
      for (const key of keys) {
        setDeep(glyph[otherHalf], key, getDeep(applyTo[otherHalf], key));
      }
    }
  }
  glyph.hash = hashGrapheme(glyph);
  return glyph;
}

export function displayDef(def: Candidate): string {
  return `${def.def}${"".padEnd(def.uncertainty, "?")}`;
}
export function parseDefinition(input: string): Candidate | undefined {
  const [inputVal, uncertainty] = input.split(/(?<!\?)(?=\?+$)/);
  if (!inputVal.length) return;
  return {
    def: inputVal,
    uncertainty: uncertainty?.length ?? 0,
    category: undefined,
  };
}

export function formTranslation(translations: string[]): string {
  return translations.map((text) => text || "___").join(" ");
}

export const Color = {
  gray: "var(--gray)",
  stone: "var(--stone)",
  sand: "var(--sand)",
  brown: "var(--brown)",
  choco: "var(--choco)",
  orange: "var(--orange)",
  yellow: "var(--yellow)",
  camo: "var(--camo)",
  jungle: "var(--jungle)",
  lime: "var(--lime)",
  green: "var(--green)",
  teal: "var(--teal)",
  cyan: "var(--cyan)",
  blue: "var(--blue)",
  indigo: "var(--indigo)",
  violet: "var(--violet)",
  purple: "var(--purple)",
  pink: "var(--pink)",
  red: "var(--red)",
} as const;

export type Color = keyof typeof Color;

export const colorOptions = objectKeys(Color)
  .toReversed()
  .map((value) => ({
    title: capitalize(value),
    value,
  }));
export function getColor(color: Color | undefined | null): string | undefined {
  if (color == null) return undefined;
  return Color[color];
}
// #region helper utils

export function toRouteLocation(to: RouteLocationRaw) {
  return to;
}

export function objectEntries<T extends object>(
  obj: T,
): [keyof T, T[keyof T]][] {
  return Object.entries(obj) as [keyof T, T[keyof T]][];
}
export function objectKeys<T extends object>(obj: T): (keyof T)[] {
  return Object.keys(obj) as (keyof T)[];
}

export function getDeep<T extends object, K extends Paths<T> & string>(
  obj: T,
  path: K,
): Get<T, K> {
  const paths = path.split(".");
  let value: any = obj;
  for (const key of paths) {
    if (value == null) return undefined as Get<T, K>;
    value = value[key];
  }
  return value;
}
export function setDeep<T extends object, K extends Paths<T> & string>(
  obj: T,
  path: K,
  newValue: Get<T, K>,
): void {
  const paths = path.split(".");
  let value: any = obj;
  for (let i = 0; i < paths.length - 1; ++i) {
    if (value == null || typeof value !== "object") return;
    const key = paths[i];
    value = value[key];
  }
  if (obj == null || typeof obj !== "object") return;
  value[paths.at(-1)!] = newValue;
}

export const zIgnore = Symbol("zIgnore");
export type zIgnore = typeof zIgnore;
export function filterMap<T, Y>(
  arr: T[],
  iteratee: (
    value: NoInfer<T>,
    index: number,
    arr: NoInfer<T>[],
  ) => typeof zIgnore | Y,
): Y[] {
  const newArr: Y[] = [];
  for (let i = 0; i < arr.length; ++i) {
    const result = iteratee(arr[i], i, arr);
    if (result !== zIgnore) {
      newArr.push(result);
    }
  }
  return newArr;
}
export function* iteratorFilterMap<T, Y>(
  iter: Iterable<T>,
  iteratee: (value: NoInfer<T>, index: number) => typeof zIgnore | Y,
): Generator<Y, void, unknown> {
  let i = 0;
  for (const val of iter) {
    const result = iteratee(val, i++);
    if (result !== zIgnore) {
      yield result;
    }
  }
}

export function ensureArray<T>(v: T | T[] | null | undefined): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}
// #endregion helper utils
