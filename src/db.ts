import { Dexie, type DBCore, type EntityTable, type Middleware } from "dexie";
import { type DBWord, type Phrase, type Word } from "./types";
import { ensureArray, filterMap, zIgnore } from "./utils";
import { dexieSync } from "./queries/dexieMiddleware";

export const db = new Dexie("tunic_journal", {
  addons: [dexieSync],
}) as Dexie & {
  phrases: EntityTable<Phrase, "id">;
  words: EntityTable<Word, "id">;
};
// db.sync.configure({ hasPartner: true });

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
      context: word.context || null,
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
const wordReadWriteMiddleware: Middleware<DBCore> = {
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
                // if (myRequest.updates) {
                //   console.log(myRequest);
                //   throw "not implemented!";
                // }
                // the values are already post changeSpect being applied!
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
};
// export const dbOld = new Dexie("tunic-journal", {}) as Dexie & {
//   phrases: EntityTable<V3Phrase, "id">;
//   words: EntityTable<V3Word, "id">;
// };
// dbOld.version(3).stores({
//   words: `++id,type,text,color,&hash,*pages,*categories,context,*defs_def,*defs_uncertainty,*defs_category,*graphemes_hash,createdDate,updatedDate`,
//   phrases: `++id,*wordIds,*pages,context,*categories,*wordHashes,*translations,translation,createdDate,updatedDate`,
// });
// dbOld.use(wordReadWriteMiddleware);

db.use(wordReadWriteMiddleware);

db.version(1).stores({
  words: `@id,type,text,color,&hash,*pages,*categories,context,*defs_def,*defs_uncertainty,*defs_category,*graphemes_hash,createdDate,updatedDate`,
  phrases: `@id,*wordIds,*pages,context,*categories,*wordHashes,*translations,translation,createdDate,updatedDate`,
});
// console.log(db.sync.schema);

// const oldWords = await dbOld.words.toArray();
// const oldPhrases = await dbOld.phrases.toArray();
// await db.transaction("rw", [db.words, db.phrases], async (tx) => {
//   const wordIdMap = new Map<number, string>();
//   const wordTable = tx.table<V3Word, string, Word>("words");
//   const phrasesTable = tx.table<V3Phrase, string, Phrase>("phrases");
//   const wordsPrefix = tx.db.sync.schema?.[wordTable.name]?.idPrefix;
//   const phrasesPrefix = tx.db.sync.schema?.[phrasesTable.name]?.idPrefix;
//   console.log(db.sync.schema);
//   if (!wordsPrefix || !phrasesPrefix) {
//     console.log({ wordTable, phrasesTable });
//     return tx.abort();
//   }
//   await tx.words.bulkAdd(
//     oldWords.map((word): Word => {
//       const newId = wordTable.newId();
//       if (!newId) {
//         tx.abort();
//         throw new Error("Missing new id!");
//       }
//       wordIdMap.set(word.id, newId);
//       return {
//         ...word,
//         id: newId,
//       };
//     }),
//   );
//   await tx.phrases.bulkAdd(
//     oldPhrases.map((phrase): Phrase => {
//       const { wordIds } = phrase;
//       const missingIds = new Set<number>();
//       const newWordIds = filterMap(wordIds, (id) => {
//         const newId = wordIdMap.get(id);
//         if (!newId) {
//           missingIds.add(id);
//           return zIgnore;
//         }
//         return newId;
//       });
//       if (missingIds.size) {
//         tx.abort();
//         throw new Error(
//           `Missing generated ids for ${missingIds.size} words. ${Array.from(missingIds).join(",")}`,
//         );
//       }
//       const newId = phrasesTable.newId();
//       return {
//         ...phrase,
//         id: newId,
//         wordIds: newWordIds,
//       };
//     }),
//   );
// });

export interface FullPhrase extends Phrase {
  words: Word[];
}
export async function toFullPhrase<T extends Phrase | Phrase[]>(
  phraseOrPhrases: T,
): Promise<T extends Phrase[] ? FullPhrase[] : FullPhrase> {
  type RT = T extends Phrase[] ? FullPhrase[] : FullPhrase;
  const wordIds = new Set<string>();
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
