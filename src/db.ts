import { Dexie, type EntityTable } from "dexie";
import type { DBWord, Phrase, V2Word, Word } from "./types";
import { ensureArray, filterMap, zIgnore } from "./utils";
import type { SetOptionalExcept } from "type-fest";

export const db = new Dexie("tunic-journal") as Dexie & {
  phrases: EntityTable<Phrase, "id">;
  words: EntityTable<Word, "id">;
};

/**
 * Note! These *do* get run during the upgrades!
 * @param word
 * @returns
 */
function wordToDbWord(word: Word): DBWord {
  if (word.type === "glyph") {
    return {
      ...word,
      defs_def: word.defs.map((def) => def.def),
      defs_uncertainty: word.defs.map((def) => def.uncertainty),
      defs_category: filterMap(word.defs, (def) => def.category ?? zIgnore),
      graphemes_hash: word.graphemes.map((glyph) => glyph.hash),
      context: word.context || undefined,
    };
  }
  return word;
}
/**
 * Note! These *do* get run during the upgrades!
 * @param word
 * @returns
 */
function dbWordToWord(word: DBWord): Word {
  if (word.type === "glyph") {
    const {
      defs_def: _def,
      defs_uncertainty: _unc,
      defs_category: _dCat,
      graphemes_hash: _hashes,
      ...rest
    } = word;
    return rest;
  }
  return word;
}

db.use({
  stack: "dbcore",
  create(down) {
    return {
      ...down,
      table(name) {
        const downTable = down.table(name);
        if (name === "words") {
          return {
            ...downTable,
            async get(req) {
              const result: DBWord | undefined = await downTable.get(req);
              if (!result) return result;
              return dbWordToWord(result);
            },
            async getMany(req) {
              const result: DBWord[] = await downTable.getMany(req);
              return result.map(dbWordToWord);
            },
            async mutate(req) {
              if (req.type === "delete" || req.type === "deleteRange")
                return await downTable.mutate(req);
              const myRequest = { ...req };
              if (myRequest.type === "add") {
                myRequest.values = myRequest.values.map(
                  (value: Word): DBWord => {
                    if (value.type === "text") return value;
                    return wordToDbWord(value);
                  },
                );
              } else {
                if (myRequest.updates || myRequest.changeSpec) {
                  console.log(myRequest);
                  throw "not implemented!";
                }
                myRequest.values = myRequest.values.map(
                  (value: Word): DBWord => {
                    if (value.type === "text") return value;
                    return wordToDbWord(value);
                  },
                );
              }
              return downTable.mutate(myRequest);
            },
            async query(req) {
              const result = await downTable.query(req);
              const dbWords = result.result as DBWord[];
              return { ...result, result: dbWords.map(dbWordToWord) };
            },
          };
        }
        return downTable;
      },
    };
  },
});
db.version(2)
  .stores({
    phrases: `++id,*wordIds,*pages,context,*categories,*wordHashes,*translations,translation,createdDate,updatedDate`,
    words: `++id,type,text,color,&hash,*pages,*categories,context,*defs_def,*defs_uncertainty,*defs_category,*glyphs_hash,createdDate,updatedDate`,
  })
  .upgrade(async (tx) => {
    await tx
      .table("phrases")
      .toCollection()
      .modify((phrase: Phrase) => {
        phrase.createdDate ??= new Date().toISOString();
        phrase.updatedDate ??= new Date().toISOString();
      });
    await tx
      .table("words")
      .toCollection()
      .modify((word: Word) => {
        word.createdDate ??= new Date().toISOString();
        word.updatedDate ??= new Date().toISOString();
      });
  });

db.version(3)
  .stores({
    words: `++id,type,text,color,&hash,*pages,*categories,context,*defs_def,*defs_uncertainty,*defs_category,*graphemes_hash,createdDate,updatedDate`,
  })
  .upgrade(async (tx) => {
    function fixWord(word: V2Word): Word {
      if (word.type === "glyph") {
        const newWord = word as unknown as SetOptionalExcept<
          V2Word & { type: "glyph" } & Word,
          keyof (Word & { type: "glyph" })
        >;
        // newWord.defs_def = word.defs.map((def) => def.def);
        // newWord.defs_uncertainty = word.defs.map((def) => def.uncertainty);
        // newWord.defs_category = filterMap(
        //   word.defs,
        //   (def) => def.category ?? zIgnore,
        // );
        // newWord.context = word.context || undefined;
        newWord.graphemes = word.glyphs;
        // newWord.graphemes_hash = word.glyphs.map((glyph) => glyph.hash);
        // delete newWord.glyphs_hash
        delete newWord.glyphs;
        return newWord;
      }
      return word;
    }
    await tx
      .table("words")
      .toCollection()
      .modify((word: V2Word) => {
        fixWord(word);
      });
  });

export interface FullPhrase extends Phrase {
  words: Word[];
}
export async function toFullPhrase<T extends Phrase | Phrase[]>(
  phraseOrPhrases: T,
): Promise<T extends Phrase[] ? FullPhrase[] : FullPhrase> {
  type RT = T extends Phrase[] ? FullPhrase[] : FullPhrase;
  const wordIds = new Set<number>();
  const phrases = ensureArray(phraseOrPhrases);
  for (const phrase of phrases) {
    for (const wordId of phrase.wordIds) {
      wordIds.add(wordId);
    }
  }
  const words = await db.words.bulkGet(Array.from(wordIds));
  const wordsById = new Map(
    filterMap(words, (word) => (word ? [word.id, word] : zIgnore)),
  );

  const results = phrases.map((phrase) => {
    const words = phrase.wordIds.map((wordId) => wordsById.get(wordId));
    return {
      ...phrase,
      words,
    };
  });
  if (Array.isArray(phraseOrPhrases)) {
    return results as RT;
  } else {
    return results[0] as RT;
  }
}
