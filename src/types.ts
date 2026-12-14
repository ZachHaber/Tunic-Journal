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
export interface GlyphHalf {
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
export interface GlyphData {
  top: GlyphHalf;
  bottom: GlyphHalf;
  circle: boolean;
}
export interface Candidate {
  def: string;
  /**
   * 0 is high, 1 is low, 2 is *very* low
   */
  potential: number;
}

export interface Word {
  glyphs: GlyphData[];
  defs: Candidate[];
  hash: string;
  context: string;
}
