import type { Color } from "./utils";

export interface VertLine {
  top: boolean;
  bottom: boolean;
}
export interface DiagLine {
  tl: boolean;
  tr: boolean;
  bl: boolean;
  br: boolean;
}
export type GlyphSide = "left" | "right";
export type GlyphHalf = "top" | "bottom";
export interface GlyphHalfData {
  left: VertLine;
  middle: VertLine;
  right: VertLine;
  /**
   * \/
   * /\
   */
  x: DiagLine;
  /**
   * /\
   * \/
   */
  tri: DiagLine;
}
export interface GlyphData extends Record<GlyphHalf, GlyphHalfData> {
  circle: boolean;
  hash: string;
}
export interface DefBase {
  def: string;
  /**
   * 0 is high, 1 is low, 2 is *very* low
   */
  uncertainty: number;
}
export interface Candidate extends DefBase {
  category?: string;
}

export interface GlyphWord {
  glyphs: GlyphData[];
  defs: Candidate[];
  hash: string;
  context?: string;
  pages: number[];
  categories: string[];
  type: "glyph";
  color?: Color;
  id: number;
  createdDate: string;
  updatedDate: string;
}
export interface TextWord {
  type: "text";
  color?: Color;
  text: string;
  id: number;
  createdDate: string;
  updatedDate: string;
}
export type Word = GlyphWord | TextWord;

export type DBWord =
  | (GlyphWord & {
      defs_def: string[];
      defs_category: string[];
      defs_uncertainty: number[];
      glyphs_hash: string[];
    })
  | Exclude<Word, { type: "glyph" }>;
export type WordType = Word["type"];

export interface Phrase {
  context?: string;
  centerline: boolean;
  pages: number[];
  wordIds: number[];
  /**
   * Deduplicated hashes of the words in the phrase
   * Not necessarily in the correct order!
   */
  wordHashes: string[];
  id: number;
  /**
   * Separate set of categories from the words
   */
  categories: string[];
  /**
   * The translation for the words in the phrase
   */
  translations: string[];
  /**
   * The colors for the words in the phrase
   */
  colors: (Color | undefined)[];
  /**
   * The full translation put together with "___" in place of any words without a translation at all
   */
  translation: string;
  createdDate: string;
  updatedDate: string;
}
export type SortDir = "asc" | "desc";
