import type {
  ExtractValues,
  Get,
  Paths,
  SetOptional,
  SetOptionalExcept,
} from "type-fest";
import type {
  Candidate,
  DiagLine,
  Grapheme,
  GraphemeHalf,
  GraphemeHalfData,
  Monopheme,
  GlyphWord,
  Word,
  TextWord,
  Phrase,
} from "./types";
import type { RouteLocationRaw } from "vue-router";
import { capitalize, isEqual } from "lodash-es";

export const getInitialGrapheme = (): Grapheme => ({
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

export function graphemeIsEmpty(
  grapheme: Grapheme,
  ignoreSides?: ("left" | "right")[],
): boolean {
  const verts = ["left", "middle", "right"] as const;
  const diags = ["x", "tri"] as const;
  const halves = ["top", "bottom"] as const;
  const diagPieces = ["bl", "br", "tl", "tr"] satisfies (keyof DiagLine)[];
  if (grapheme.circle) return false;
  for (const half of halves) {
    for (const diag of diags) {
      for (const key of diagPieces) {
        if (grapheme[half][diag][key]) return false;
      }
    }
    for (const vert of verts) {
      if (ignoreSides?.includes(vert as "left" | "right")) continue;
      for (const key of halves) {
        if (grapheme[half][vert][key]) return false;
      }
    }
  }
  return true;
}

export function isSideEqual(
  graphemeA: Grapheme,
  sideA: "left" | "right",
  graphemeB: Grapheme,
  sideB: "left" | "right",
): boolean {
  return (
    graphemeA.bottom[sideA].bottom === graphemeB.bottom[sideB].bottom &&
    graphemeA.bottom[sideA].top === graphemeB.bottom[sideB].top &&
    graphemeA.top[sideA].bottom === graphemeB.top[sideB].bottom &&
    graphemeA.top[sideA].top === graphemeB.top[sideB].top
  );
}
export function setGraphemeSideEqual(
  graphemeA: Grapheme,
  sideA: "left" | "right",
  graphemeB: Grapheme,
  sideB: "left" | "right",
): Grapheme {
  const oppositeSide = sideA === "left" ? "right" : "left";
  const newGrapheme: Grapheme = {
    ...graphemeA,
    bottom: {
      ...graphemeA.bottom,
      tri: { ...graphemeA.bottom.tri },
      x: { ...graphemeA.bottom.x },
      middle: { ...graphemeA.bottom.middle },
      [oppositeSide]: { ...graphemeA.bottom[oppositeSide] },
      [sideA]: { ...graphemeB.bottom[sideB] },
    },
    top: {
      ...graphemeA.top,
      tri: { ...graphemeA.top.tri },
      x: { ...graphemeA.top.x },
      middle: { ...graphemeA.top.middle },
      [oppositeSide]: { ...graphemeA.top[oppositeSide] },
      [sideA]: { ...graphemeB.top[sideB] },
    },
  };
  newGrapheme.hash = hashGrapheme(newGrapheme);
  return newGrapheme;
}
type WordUpdate = SetOptionalExcept<Word, "id">;
export function getWordUpdateBase<T extends Word>(
  newWord: SetOptional<T, "id">,
  old?: T,
): Partial<T> | undefined {
  if (!old) return newWord as Partial<T>;
  if (old.type !== newWord.type)
    throw new Error("Type mismatch calculating wordUpdate");
  if (newWord.id && old.id !== newWord.id)
    throw new Error("id mismatch calculating wordUpdate");

  if (old.type === "text" && newWord.type === "text") {
    const update: Partial<TextWord> = {};
    if (old.color !== newWord.color) update.color = newWord.color;
    if (old.text !== newWord.text) update.text = newWord.text;
    if (Object.keys(update).length === 0) {
      return undefined;
    }
    update.updatedDate = new Date().toISOString();
    return update as Partial<T>;
  } else if (old.type === "glyph" && newWord.type === "glyph") {
    const update: Partial<GlyphWord> = {};
    if (old.hash !== newWord.hash) {
      update.hash = newWord.hash;
      update.graphemes = newWord.graphemes;
    }
    if (!isEqual(old.pages, newWord.pages)) {
      update.pages = newWord.pages;
    }
    if (!isEqual(old.categories, newWord.categories)) {
      update.categories = newWord.categories;
    }
    if (old.color !== newWord.color) update.color = newWord.color;
    if (old.context !== newWord.context) update.context = newWord.context;
    if (!isEqual(old.defs, newWord.defs)) {
      update.defs = newWord.defs;
    }
    if (Object.keys(update).length === 0) {
      return undefined;
    }
    update.updatedDate = new Date().toISOString();
    return update as Partial<T>;
  }
}
export function getWordUpdate(
  newWord: Word,
  old?: Word,
): WordUpdate | undefined {
  if (!old) return newWord;
  const update = getWordUpdateBase(newWord, old);
  if (!update) return update;
  update.id = old.id;
  return update as WordUpdate;
}
type PhraseUpdate = SetOptionalExcept<Phrase, "id">;
export function getPhraseUpdate(
  value: Phrase,
  old?: Phrase,
): PhraseUpdate | undefined {
  if (!old) return value;
  if (old.id !== value.id)
    throw new Error("id mismatch calculating phraseUpdate");
  const update: PhraseUpdate = { id: old.id };
  if (!isEqual(old.categories, value.categories))
    update.categories = value.categories;
  if (old.centerline !== value.centerline) update.centerline = value.centerline;
  if (!isEqual(old.colors, value.colors)) update.colors = value.colors;
  if (old.context !== value.context) update.context = value.context;
  if (!isEqual(old.pages, value.pages)) update.pages = value.pages;
  if (old.translation !== value.translation)
    update.translation = value.translation;
  if (!isEqual(old.translations, value.translations))
    update.translations = value.translations;
  if (!isEqual(old.wordHashes, value.wordHashes))
    update.wordHashes = value.wordHashes;
  if (!isEqual(old.wordIds, value.wordIds)) update.wordIds = value.wordIds;
  if (Object.keys(update).length === 1) {
    return undefined;
  }
  update.updatedDate = new Date().toISOString();
  return update;
}
const halves = ["top", "bottom"] as const;
export const emptyHash = "0000000000000000-";
export const emptyGraphemeHash = "0000000000000000-|0000000000000000-";
export const hashRegex = /^(?:(?:^|\|)[01]{16}[c-]\|[01]{16}[c-])+$/;
export const glyphMime = "web text/glyph";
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
  [P in keyof GraphemeHalfData]?: {
    section: P;
    properties: { [SP in keyof GraphemeHalfData[P]]?: number };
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
  [P in keyof GraphemeHalfData]?: {
    section: P;
    properties: { [SP in keyof GraphemeHalfData[P]]?: number };
  };
};
const allHashProperties = [
  Object.values(leftProperties),
  Object.values(rightProperties),
];
export function hashGrapheme(grapheme: Grapheme): string {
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
export function invertHashGraphemes(hash: string): Grapheme[] {
  const graphemes: Grapheme[] = [];
  if (!hash) return graphemes;
  const sectionHashes = hash.split("|");
  const halfOffset = 8;
  for (let i = 0; i < sectionHashes.length; i += 2) {
    const grapheme = getInitialGrapheme();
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
export function hashGraphemesRegex(graphemes: Grapheme[]): string {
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
const charsPerHalpheme = 17;
/**
 * The index between top/bottom in a halpheme
 */
const halphemeTopBottomIndex = 8;

function halphemesLength(numHalphemes: number): number {
  if (numHalphemes === 0) return 0;
  return charsPerHalpheme + (charsPerHalpheme + 1) * (numHalphemes - 1);
}
function indexToHalphemeIndex(index: number): number {
  if (index < charsPerHalpheme) return 0;
  return Math.floor((index - charsPerHalpheme) / (charsPerHalpheme + 1));
}
function halphemeIndexToIndex(halphemeIndex: number, index: number = 0) {
  if (index > charsPerHalpheme)
    throw RangeError(`index out of range 0-17: ${index}`);
  const start = halphemesLength(halphemeIndex);
  return start + (halphemeIndex ? 1 : 0) + index;
}

export interface HashSimilarityAnalysis {
  firstHalpheme: number;
  /**
   * Inclusive
   */
  lastHalpheme: number;
  activeTop: number;
  activeBottom: number;
  activeIndices: Set<number>;
  numHalphemes: number;
  numActiveHalphemes: number;
  edgesToSkip: Set<number>;
}
export function analyzeHashForSimilarity(
  searchHash: string,
): HashSimilarityAnalysis {
  const numHalphemes =
    searchHash.length === 0 ? 0 : indexToHalphemeIndex(searchHash.length) + 1;
  if (halphemesLength(numHalphemes) !== searchHash.length)
    throw TypeError("Invalid Hash!");
  const result: HashSimilarityAnalysis = {
    numHalphemes,
    firstHalpheme: numHalphemes,
    lastHalpheme: 0,
    activeTop: 0,
    activeBottom: 0,
    activeIndices: new Set(),
    numActiveHalphemes: 0,
    edgesToSkip: new Set(),
  };
  if (!numHalphemes) return result;
  let lastHalphemeHadNonEdge = false;
  for (let i = 0; i < numHalphemes; ++i) {
    let hasNonEdge = false;
    for (let j = 0; j < charsPerHalpheme; ++j) {
      const idx = halphemeIndexToIndex(i, j);
      if (searchHash[idx] === "1" || searchHash[idx] === "c") {
        if (
          result.firstHalpheme === numHalphemes ||
          result.firstHalpheme === i
        ) {
          if (
            i !== numHalphemes - 1 &&
            (j === 2 ||
              j === 3 ||
              j === 2 + halphemeTopBottomIndex ||
              j === 3 + halphemeTopBottomIndex)
          ) {
          } else {
            hasNonEdge = true;
          }
        } else {
          // After the first active Halpheme
          if (
            j === 0 ||
            j === 1 ||
            j === 0 + halphemeTopBottomIndex ||
            j === 1 + halphemeTopBottomIndex
          ) {
            // The left side is active!
          } else {
            hasNonEdge = true;
          }
        }
        if (j < halphemeTopBottomIndex) {
          ++result.activeTop;
        } else {
          ++result.activeBottom;
        }
        if (result.firstHalpheme === numHalphemes) {
          result.firstHalpheme = i;
        }
        result.activeIndices.add(
          halphemeIndexToIndex(i - result.firstHalpheme, j),
        );
        result.lastHalpheme = i;
      }
    }
    if (!hasNonEdge && result.firstHalpheme === i) {
      ++result.firstHalpheme;
      result.activeIndices.clear();
      result.activeBottom = 0;
      result.activeTop = 0;
    }
    if (i === result.lastHalpheme) {
      lastHalphemeHadNonEdge = hasNonEdge;
    }
  }
  if (!lastHalphemeHadNonEdge) {
    const prevLast = result.lastHalpheme--;
    const start = halphemeIndexToIndex(prevLast);
    const edges = [
      start,
      start + 1,
      start + halphemeTopBottomIndex,
      start + 1 + halphemeTopBottomIndex,
    ];
    for (const edge of edges) {
      if (result.activeIndices.has(edge)) {
        result.activeIndices.delete(edge);
        if (edge < halphemeTopBottomIndex) {
          --result.activeTop;
        } else {
          --result.activeBottom;
        }
      }
    }
  }
  for (let i = result.firstHalpheme + 1; i <= result.lastHalpheme; ++i) {
    const start = halphemeIndexToIndex(i);
    for (const propertyIdx of Object.values(leftProperties.left.properties)) {
      result.edgesToSkip.add(start + propertyIdx);
    }
  }
  result.numActiveHalphemes = result.lastHalpheme - result.firstHalpheme + 1;
  return result;
}

export function hashSimilarity(
  hash: string,
  searchHash: string | HashSimilarityAnalysis,
): number {
  let analysis: HashSimilarityAnalysis;
  if (typeof searchHash === "string") {
    if (!searchHash) return Number.MAX_SAFE_INTEGER;
    analysis = analyzeHashForSimilarity(searchHash);
  } else {
    analysis = searchHash;
  }
  const {
    activeBottom,
    activeIndices,
    activeTop,
    numActiveHalphemes,
    edgesToSkip,
  } = analysis;
  if (!activeIndices.size) return Number.MAX_SAFE_INTEGER;
  const hashNumHalphemes = indexToHalphemeIndex(hash.length) + 1;
  if (numActiveHalphemes > hashNumHalphemes) return Number.MAX_SAFE_INTEGER;
  const numCharsInOneSmaller = halphemesLength(numActiveHalphemes - 1);
  let foundMatchStart = -1;
  hashLoop: for (
    let start = 0;
    start < hash.length - numCharsInOneSmaller;
    start += charsPerHalpheme + 1
  ) {
    // console.log(
    //   indexToHalphemeIndex(start),
    //   Array.from(activeIndices).map(
    //     (index) =>
    //       `${indexToHalphemeIndex(start + index)}.${index}:${hash[start + index]}`,
    //   ),
    // );
    for (const activeIdx of activeIndices) {
      if (edgesToSkip.has(activeIdx)) continue;
      if (hash[start + activeIdx] !== "1" && hash[start + activeIdx] !== "c") {
        // This isn't a valid match!
        continue hashLoop;
      }
    }
    foundMatchStart = start;
    break;
  }
  // console.log({
  //   analysis,
  //   hashNumHalphemes,
  //   hash,
  //   foundMatchStart,
  //   hashLength: hash.length,
  //   end: hash.length - numCharsInOneSmaller,
  // });
  if (foundMatchStart === -1) return Number.MAX_SAFE_INTEGER;
  let numActiveInHash = 0;
  let numActiveInHashTop = 0;
  let numActiveInHashBottom = 0;
  for (
    let i = indexToHalphemeIndex(foundMatchStart);
    i < numActiveHalphemes;
    ++i
  ) {
    for (let j = 0; j < charsPerHalpheme; ++j) {
      const idx = halphemeIndexToIndex(i, j);
      if (hash[idx] === "1" || hash[idx] === "c") {
        ++numActiveInHash;
        if (j < halphemeTopBottomIndex) {
          ++numActiveInHashTop;
        } else {
          ++numActiveInHashBottom;
        }
      }
    }
  }
  const topScore = activeTop > 0 ? Math.abs(numActiveInHashTop - activeTop) : 0;
  const bottomScore = activeBottom
    ? Math.abs(numActiveInHashBottom - activeBottom)
    : 0;
  console.log();
  return topScore + bottomScore + (hashNumHalphemes - numActiveHalphemes) / 2;
}

export function hashWord(
  word: GlyphWord | Grapheme[],
  force?: boolean,
): string {
  if (!force && "hash" in word) return word.hash;
  let hash = "";
  for (const grapheme of Array.isArray(word) ? word : word.graphemes) {
    const graphemeHash = hashGrapheme(grapheme);
    hash += `${hash ? "|" : ""}${graphemeHash}`;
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
} satisfies Record<Monopheme, Paths<GraphemeHalfData>[]>;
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
} satisfies Record<Monopheme, Record<string, string>>;

export function applyGraphemeSideHalf(
  applyTo: Grapheme | undefined,
  applyToSide: Monopheme,
  applyFrom: Grapheme,
  applyFromSide: Monopheme,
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
): Grapheme {
  const grapheme = getInitialGrapheme();
  const otherSide: Monopheme = applyToSide === "left" ? "right" : "left";
  const otherHalf: GraphemeHalf = half === "top" ? "bottom" : "top";
  for (const key of sideProperties[applyToSide]) {
    const fromKey =
      applyFromSide === applyToSide
        ? key
        : sidePropertyMapping[applyToSide][
            key as keyof (typeof sidePropertyMapping)[typeof applyToSide]
          ];
    setDeep(grapheme[half], key, getDeep(applyFrom[half], fromKey));
  }
  if (half === "bottom" || keepOtherHalf) {
    if (circle === "keep") {
      grapheme.circle = applyTo?.circle ?? false;
    } else if (circle === "apply") {
      grapheme.circle = applyFrom.circle;
    } else {
      grapheme.circle = circle;
    }
  }
  if (applyTo && keepOtherSide) {
    for (const key of sideProperties[otherSide]) {
      setDeep(grapheme[half], key, getDeep(applyTo[half], key));
    }
  }
  if (applyTo && keepOtherHalf) {
    for (const keys of Object.values(sideProperties)) {
      for (const key of keys) {
        setDeep(grapheme[otherHalf], key, getDeep(applyTo[otherHalf], key));
      }
    }
  }
  grapheme.hash = hashGrapheme(grapheme);
  return grapheme;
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

function jaccardIndex(a: string, b: string): number {
  if (a.length === 0 || b.length === 0) {
    return 0;
  }

  const aCodePoints = new Set(
    Array.from(a.toLowerCase(), (c) => c.codePointAt(0)),
  );
  const bCodePoints = new Set();
  const intersection = new Set();

  for (let i = 0; i < b.length; i++) {
    const bc = b[i].toLowerCase().codePointAt(0);
    bCodePoints.add(bc);
    if (aCodePoints.has(bc)) {
      intersection.add(bc);
    }
  }

  return (
    intersection.size /
    (aCodePoints.size + bCodePoints.size - intersection.size)
  );
}
function levenshtein(searchTerm: string, sourceString: string): number {
  const stLength = searchTerm.length;
  const srcLength = sourceString.length;

  if (stLength === 0) {
    return srcLength;
  }

  if (srcLength === 0) {
    return stLength;
  }

  const st = searchTerm.toLowerCase();
  const ss = sourceString.toLowerCase();

  if (st === ss) {
    return 0;
  }

  const matrix = new Array<number>(stLength + 1);

  for (let i = 0; i <= stLength; i++) {
    matrix[i] = i;
  }

  for (let j = 1; j <= srcLength; j++) {
    let previous = matrix[0];
    matrix[0] = j;

    for (let i = 1; i <= stLength; i++) {
      const current = matrix[i];
      if (st[i - 1].codePointAt(0) === ss[j - 1].codePointAt(0)) {
        matrix[i] = previous;
      } else {
        matrix[i] = Math.min(previous, matrix[i], matrix[i - 1]) + 1;
      }
      previous = current;
    }
  }

  return matrix[stLength];
}
type PropertyOrIteratee<T extends object, RT> =
  | keyof ExtractValues<T, RT>
  | ((item: T) => RT);

// const maxJaccard = 0.5;
// const minLevenshtein = 5;
/**
 *
 * @param searchTerm
 * @param source
 * @param top
 * @returns
 * @author https://nadeem-jamali.dev/blogs/2023/12/sorting-by-search-ranking-score-part-2/
 */
export function hybridSearch<
  T extends string | object,
  K extends T extends object ? PropertyOrIteratee<T, string> : undefined,
>(searchTerm: string, source: T[], top: number, iteratee: K): T[] {
  const jaccardResult = filterMap(source, (item) => {
    const text =
      typeof item === "string" || !iteratee
        ? (item as string)
        : typeof iteratee === "function"
          ? iteratee(item)
          : item[iteratee];
    const score = jaccardIndex(searchTerm, text);
    // if (score < maxJaccard) return zIgnore;
    return {
      item,
      text,
      score,
    };
  });

  const sortedJaccardResult = jaccardResult.sort((a, b) => {
    return b.score - a.score;
  });

  const topJaccardResult = filterMap(
    sortedJaccardResult.slice(0, top),
    (item) => {
      const score = levenshtein(searchTerm, item.text);
      // if (score > minLevenshtein) return zIgnore;
      return {
        item: item.item,
        // levenshtein is descending order!
        score,
      };
    },
  ).sort((a, b) => {
    return a.score - b.score;
  });

  return topJaccardResult.map((item) => item.item);
}

// #endregion helper utils

export function downloadFile(blob: Blob, filename: string) {
  var link = document.createElement("a"); // Or maybe get it from the current document
  link.href = URL.createObjectURL(blob);
  link.download = filename;

  // document.body.appendChild(link); // Or append it whereever you want
  link.click(); //can add an id to be specific if multiple anchor tag, and use #id
}
