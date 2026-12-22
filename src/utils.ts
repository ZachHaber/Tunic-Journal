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
  newGlyph.hash = hashGlyph(newGlyph, undefined);
  return newGlyph;
}

const verts = ["left", "middle", "right"] as const;
const diags = ["x", "tri"] as const;
const halves = ["top", "bottom"] as const;
const diagPieces = ["bl", "br", "tl", "tr"] satisfies (keyof DiagLine)[];
export function hashGlyph(glyph: GlyphData, ignoreSides?: GlyphSide[]): string {
  let hash = "";
  for (const half of halves) {
    let halfHash = "";
    for (const diag of diags) {
      let diagPieceHash = "";
      for (const key of diagPieces) {
        if (glyph[half][diag][key]) {
          diagPieceHash += key;
        }
      }
      if (diagPieceHash) {
        halfHash += `${halfHash ? "|" : ""}${diag}:${diagPieceHash}`;
      }
    }
    for (const vert of verts) {
      let vertHash = "";
      if (ignoreSides?.includes(vert as GlyphSide)) continue;
      for (const key of halves) {
        if (glyph[half][vert][key]) {
          vertHash += key[0];
        }
      }
      if (vertHash) {
        halfHash += `${halfHash ? "|" : ""}${vert[0]}:${vertHash}`;
      }
    }
    if (half === "bottom" && glyph.circle) {
      halfHash += `${halfHash ? "|" : ""}c:c`;
    }
    if (halfHash) {
      hash += `${hash ? "/" : ""}${half[0]}-${halfHash}`;
    }
  }
  return hash;
}
export function hashGlyphRegex(glyph: GlyphData): string {
  let hash = "";
  let hasAny = false;
  let hasPrevHalf = false;
  for (const half of halves) {
    let halfHash = "";
    let hasAnyHalf = false;
    let hasPrevSection = false;
    for (const diag of diags) {
      let diagPieceHash = "";
      let hasAnyDiags = false;
      for (const key of diagPieces) {
        if (glyph[half][diag][key]) {
          hasAnyDiags = true;
          diagPieceHash += key;
        } else {
          diagPieceHash += `(${key})?`;
        }
      }
      halfHash += `${halfHash ? (hasPrevSection ? "\\|" : "\\|?") : ""}${hasAnyDiags ? `${diag}:${diagPieceHash}` : `(?:${diag}:${diagPieceHash})?`}`;
      hasAnyHalf ||= hasAnyDiags;
      hasPrevSection = hasAnyDiags;
    }
    for (const vert of verts) {
      let vertHash = "";
      let hasAnyVert = false;
      for (const key of halves) {
        if (glyph[half][vert][key]) {
          vertHash += key[0];
          hasAnyVert = true;
        } else {
          vertHash += `(${key[0]})?`;
        }
      }
      halfHash += `${hasPrevSection ? "\\|" : "\\|?"}${hasAnyVert ? `${vert[0]}:${vertHash}` : `(?:${vert[0]}:${vertHash})?`}`;
      hasAnyHalf ||= hasAnyVert;
      hasPrevSection = hasAnyVert;
    }
    if (half === "bottom") {
      const circHashPiece = glyph.circle ? "c:c" : `(c:c)?`;
      halfHash += `${hasPrevSection ? "\\|" : "\\|?"}${circHashPiece}`;
      hasAnyHalf ||= glyph.circle;
      hasPrevSection = glyph.circle;
    }
    const halfHashPiece = hasAnyHalf
      ? `${half[0]}-${halfHash}`
      : `(?:${half[0]}-${halfHash})?`;
    hash += `${hasPrevHalf ? "/" : hash ? "/?" : ""}${halfHashPiece}`;
    // if (hasAnyHalf) {
    //   hash += `${hasAny ? "/" : "/?"}${half[0]}-${halfHash}`;
    // } else {
    //   hash += `${hasAny ? "/" : "/?"}(?:${half[0]}-${halfHash})?`;
    // }
    hasAny ||= hasAnyHalf;
    hasPrevHalf = hasAnyHalf;
  }
  return hash;
}
type FirstCharacter<T extends string> = T extends `${infer F}${string}`
  ? F
  : string;
export function invertGlyphHash(glyphHash: string): GlyphData {
  const glyph = getInitialGlyph();
  if (!glyphHash) return glyph;
  const glyphHalves = glyphHash.split("/");
  const halvesMap = { top: "t", bottom: "b" } satisfies Record<
    GlyphHalf,
    string
  >;
  const vertsMap = Object.fromEntries(
    verts.map((vert) => [vert[0], vert]),
  ) as Record<FirstCharacter<(typeof verts)[number]>, (typeof verts)[number]>;
  const sections = {
    l: halves,
    m: halves,
    r: halves,
    x: diagPieces,
    tri: diagPieces,
    c: ["c"] as const,
  };
  for (const glyphHalf of glyphHalves) {
    const half: GlyphHalf = glyphHalf[0] === "t" ? "top" : "bottom";
    const glyphSections = glyphHalf
      .slice(2)
      .split("|")
      .map((hash) => hash.split(":") as [keyof typeof sections, string]);
    for (const [key, section] of glyphSections) {
      if (key === "c") {
        glyph.circle = true;
        continue;
      }
      let index = 0;
      if (key === "tri" || key === "x") {
        for (const property of sections[key]) {
          if (section.slice(index, index + property.length) === property) {
            index += property.length;
            glyph[half][key][property] = true;
          }
        }
      } else {
        const vertProperty = vertsMap[key];
        for (const property of sections[key]) {
          const sectionProperty = halvesMap[property];
          if (
            section.slice(index, index + sectionProperty.length) ===
            sectionProperty
          ) {
            index += sectionProperty.length;
            glyph[half][vertProperty][property] = true;
          }
        }
      }
    }
  }
  return glyph;
}
export function invertWordHash(wordHash: string): GlyphData[] {
  const glyphHashes = wordHash.split("+").map((hash) => hash.slice(2));
  return glyphHashes.map(invertGlyphHash);
}

export function hashWord(
  word: GlyphWord | GlyphData[],
  force?: boolean,
): string {
  if (!force && "hash" in word) return word.hash;
  let hash = "";
  for (const glyph of Array.isArray(word) ? word : word.glyphs) {
    const glyphHash = hashGlyph(glyph, undefined);
    hash += `${hash ? "+" : ""}g=${glyphHash}`;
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
  glyph.hash = hashGlyph(glyph);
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
