import type {
  DBCoreAddRequest,
  DBCoreDeleteRequest,
  DBCoreIndex,
  DBCorePutRequest,
} from "dexie";
import { b64LexEncode } from "./b64lex";

let time = 0;
/**
 * Generates unique ID where bytes 0-6 represents a timestampish value
 * instead of random, similary to UUID version 1 but with random istead of MAC address.
 *
 * With "timestampish" we mean milliseconds from 1970 approximately, as in bulk-creation
 * scenarios, milliseconds in future will be used (while creating more than 1 id per
 * millisecond)
 *
 * This is similary UUID version 1 but with random instead of Mac, and with
 * support for generating unique IDs the same millisecond.
 *
 * It's even more similar to the "version 6" proposal at
 * https://bradleypeabody.github.io/uuidv6/.
 *
 * Difference from "version 6" proposal is that we keep the clock-sequence within
 * the timestamp part to allow 9 more bits for randomness. This is at the cost of
 * knwoing how exact the time-stamp is. But since we anyway don't expect a perfect
 * time stamps as many clients may have wrong time settings, what we want is just
 * a sorted ID, still universially unique.
 *
 * Random part is totally 73 bits entropy, which basically means that a collisions would
 * be likely if 9 444 732 965 739 290 427 392 devices was generating ids during the exact same
 * millisecond.
 *
 * @author https://github.com/dexie/Dexie.js/blob/master/libs/dexie-cloud-common/src/newId.ts
 * @license Apache-2.0 license
 */
export function newId(): string {
  const a = new Uint8Array(18);
  const timePart = new Uint8Array(a.buffer, 0, 6);
  const now = Date.now(); // Will fit into 6 bytes until year 10 895.
  if (time >= now) {
    // User is bulk-creating objects the same millisecond.
    // Increment the time part by one millisecond for each item.
    // If bulk-creating 1,000,000 rows client-side in 0 seconds,
    // the last time-stamp will be 1,000 seconds in future, which is no biggie at all.
    // The point is to create a nice order of the generated IDs instead of
    // using random ids.
    ++time;
  } else {
    time = now;
  }
  timePart[0] = time / 0x10000000000;
  timePart[1] = time / 0x100000000;
  timePart[2] = time / 0x1000000;
  timePart[3] = time / 0x10000;
  timePart[4] = time / 0x100;
  timePart[5] = time;
  const randomPart = new Uint8Array(a.buffer, 6);
  crypto.getRandomValues(randomPart);
  return b64LexEncode(a);
}
export function generateKey(prefix: string): string {
  return `${prefix}${newId()}`;
}

export function generateTableId(tableName: string): string {
  return generateKey(getOrGenerateTablePrefix(tableName));
}

export function getEffectiveKeys(
  primaryKey: DBCoreIndex,
  req:
    | (Pick<DBCoreAddRequest | DBCorePutRequest, "type" | "values"> & {
        keys?: any[];
      })
    | Pick<DBCoreDeleteRequest, "keys" | "type">,
) {
  if (req.type === "delete") return req.keys;
  return req.keys?.slice() || req.values.map(primaryKey.extractKey!);
}

const prefixMap = new Map<string, string>();
const allPrefixes = new Set<string>();
const consonants = /[bcdfghj-np-tv-z]/i;
function isUpperCase(ch: string) {
  return ch >= "A" && ch <= "Z";
}
/**
 * Swap between upper and lower case for three characters based on the input bits
 * @param orig
 * @param bits
 * @returns
 */
function applyToUpperBitFix(orig: string, bits: number) {
  return (
    (bits & 1 ? orig[0].toUpperCase() : orig[0].toLowerCase()) +
    (bits & 2 ? orig[1].toUpperCase() : orig[1].toLowerCase()) +
    (bits & 4 ? orig[2].toUpperCase() : orig[2].toLowerCase())
  );
}
/**
 *
 * @param tableName
 * @returns
 * @author https://github.com/dexie/Dexie.js/blob/master/addons/dexie-cloud/src/middleware-helpers/idGenerationHelpers.ts#L37
 */
export function getOrGenerateTablePrefix(tableName: string): string {
  if (prefixMap.has(tableName)) return prefixMap.get(tableName)!;
  let rv = tableName[0].toLocaleLowerCase();
  for (let i = 1, l = tableName.length; i < l && rv.length < 3; ++i) {
    if (consonants.test(tableName[i]) || isUpperCase(tableName[i])) {
      rv += tableName[i].toLowerCase();
    }
  }
  while (allPrefixes.has(rv)) {
    if (/\d/g.test(rv)) {
      rv = rv.slice(0, rv.length - 1) + (rv[rv.length - 1] + 1);
      if (rv.length > 3) rv = rv.slice(0, 3);
      else continue;
    } else if (rv.length < 3) {
      rv = rv + "2";
      continue;
    }
    let bitFix = 1;
    let upperFixed = rv;
    while (allPrefixes.has(upperFixed) && bitFix < 8) {
      upperFixed = applyToUpperBitFix(rv, bitFix);
      ++bitFix;
    }
    if (bitFix < 8) rv = upperFixed;
    else {
      let nextChar = (rv.charCodeAt(2) + 1) & 127;
      rv = rv.slice(0, 2) + String.fromCharCode(nextChar);
      // Here, in theory we could get an infinite loop if having 127*8 table names with identical 3 first consonants.
    }
  }
  prefixMap.set(tableName, rv);
  allPrefixes.add(rv);
  return rv;
}
