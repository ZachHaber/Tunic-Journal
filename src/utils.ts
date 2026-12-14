import type { DiagLine, GlyphData, Word } from "./types";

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
  return {
    ...glyphA,
    bottom: { ...glyphA.bottom, [sideA]: { ...glyphB.bottom[sideB] } },
    top: { ...glyphA.top, [sideA]: { ...glyphB.top[sideB] } },
  };
}

export function hashGlyph(
  glyph: GlyphData,
  ignoreSides?: ("left" | "right")[],
): string {
  let hash = "";
  const verts = ["left", "middle", "right"] as const;
  const diags = ["x", "tri"] as const;
  const halves = ["top", "bottom"] as const;
  const diagPieces = ["bl", "br", "tl", "tr"] satisfies (keyof DiagLine)[];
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
      if (ignoreSides?.includes(vert as "left" | "right")) continue;
      for (const key of halves) {
        if (glyph[half][vert][key]) {
          vertHash += key[0];
        }
      }
      if (vertHash) {
        halfHash += `${halfHash ? "|" : ""}${vert[0]}:${vertHash}`;
      }
    }
    if (halfHash) {
      hash += `${hash ? "/" : ""}${half[0]}:${halfHash}`;
    }
  }
  return hash;
}

export function hashWord(word: Word, force?: boolean): string {
  if (!force && word.hash) return word.hash;
  let hash = "";
  for (const [index, glyph] of word.glyphs.entries()) {
    const glyphHash = hashGlyph(glyph, index > 0 ? ["left"] : undefined);
    hash += `${hash ? "_" : ""}g:${glyphHash}`;
  }
  return hash;
}
