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
export interface Candidate {
  def: string;
  /**
   * 0 is high, 1 is low, 2 is *very* low
   */
  uncertainty: number;
}

export interface Word {
  glyphs: GlyphData[];
  defs: Candidate[];
  hash: string;
  context: string;
  pages: number[];
  categories: string[];
}
