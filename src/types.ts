import type {
  ArrayElement,
  Except,
  ExcludeValues,
  Get,
  Join,
  ParsePath,
  Paths,
} from "type-fest";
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
export type Monopheme = "left" | "right";
export type GraphemeHalf = "top" | "bottom";
export interface GraphemeHalfData {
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
export interface Grapheme extends Record<GraphemeHalf, GraphemeHalfData> {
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

export interface NewGlyphWord extends Except<GlyphWord, "id"> {
  id: number;
}
export interface GlyphWord {
  graphemes: Grapheme[];
  defs: Candidate[];
  hash: string;
  context: string | null;
  pages: number[];
  categories: string[];
  type: "glyph";
  color?: Color;
  id: string;
  createdDate: string;
  updatedDate: string;
}
export interface NewTextWord extends Except<TextWord, "id"> {
  id: number;
}
export interface TextWord {
  type: "text";
  color?: Color;
  text: string;
  id: string;
  createdDate: string;
  updatedDate: string;
}
export type Word = GlyphWord | TextWord;
export type NewWord = NewGlyphWord | NewTextWord;

export type DBWord =
  | (GlyphWord & {
      defs_def: string[];
      defs_category: string[];
      defs_uncertainty: number[];
      graphemes_hash: string[];
    })
  | Exclude<Word, { type: "glyph" }>;
export type WordType = Word["type"];

export interface Phrase {
  context: string | null;
  centerline: boolean;
  pages: number[];
  wordIds: string[];
  /**
   * Deduplicated hashes of the words in the phrase
   * Not necessarily in the correct order!
   */
  wordHashes: string[];
  id: string;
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

export interface SettingsConfig {
  leftHanded: boolean;
}

// #region Old DB Types

// export type V2GlyphWord = {
//   glyphs: Grapheme[];
//   defs: Candidate[];
//   hash: string;
//   context?: string;
//   pages: number[];
//   categories: string[];
//   type: "glyph";
//   color?: Color;
//   id: number;
//   createdDate: string;
//   updatedDate: string;
// };
// export type V2Word = V2GlyphWord | V3TextWord;
// export interface V3GlyphWord {
//   graphemes: Grapheme[];
//   defs: Candidate[];
//   hash: string;
//   context?: string;
//   pages: number[];
//   categories: string[];
//   type: "glyph";
//   color?: Color;
//   id: number;
//   createdDate: string;
//   updatedDate: string;
// }
// export interface V3TextWord {
//   type: "text";
//   color?: Color;
//   text: string;
//   id: number;
//   createdDate: string;
//   updatedDate: string;
// }
// export type V3Word = V3GlyphWord | V3TextWord;
// export interface V3Phrase {
//   context?: string;
//   centerline: boolean;
//   pages: number[];
//   wordIds: number[];
//   /**
//    * old Deduplicated hashes of the words in the phrase
//    * Not necessarily in the correct order!
//    */
//   wordHashes: string[];
//   id: number;
//   /**
//    * Separate set of categories from the words
//    */
//   categories: string[];
//   /**
//    * The translation for the words in the phrase
//    */
//   translations: string[];
//   /**
//    * The colors for the words in the phrase
//    */
//   colors: (Color | undefined)[];
//   /**
//    * The full translation put together with "___" in place of any words without a translation at all
//    */
//   translation: string;
//   createdDate: string;
//   updatedDate: string;
// }
// #endregion Old DB Types
export interface ReplaceWordEvent {
  word: GlyphWord;
  def?: Candidate;
}

export type SortDir = "asc" | "desc";

export type RemoveNumbers<T extends string> = Join<
  ExcludeValues<ParsePath<T>, number>,
  "."
>;

// type T0 = Paths<GlyphWord, { bracketNotation: true }> & string;
// type T00 = RemoveNumbers<`test[${number}].hi`>;
// type T000 = Split<`test.${"a" | "b"}.hi`, ".">;
// type T = RemoveNumbers<Paths<GlyphWord, { bracketNotation: true }> & string>;
export type ToGroupByBase<T extends object> = {
  [P in Paths<T> & string as RemoveNumbers<P>]?: {
    value: RemoveNumbers<P>;
    title: string;
    isArray: Get<T, ParsePath<P>[0]> extends any[] ? true : false;
  };
};

export type GroupingsToSingle<T, GroupBy extends string> = {
  [P in Paths<T> & string as RemoveNumbers<P> extends GroupBy
    ? Get<T, ParsePath<P>[0]> extends any[]
      ? `${RemoveNumbers<P>}Single`
      : never
    : never]?: ArrayElement<Get<T, P>> extends never
    ? Get<T, P>
    : ArrayElement<Get<T, P>>;
};

// type GroupBy = "categories" | "defs.category" | "defs.uncertainty"
// type Separated = Simplify<
//   GroupingsToSingle<GlyphWord, GroupBy>
// >;
