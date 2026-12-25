import Dexie, { type DBCoreTable, type DBCoreTransaction } from "dexie";

export function getMutationTable(tableName: string) {
  return `$${tableName}_mutations`;
}
export function randomString(bytes: number) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  if (typeof btoa !== "undefined") {
    return btoa(String.fromCharCode.apply(null, buf as unknown as number[]));
  } else {
    throw new Error("No btoa or Buffer available");
  }
}
export function throwVersionIncrementNeeded() {
  throw new Dexie.SchemaError(
    `Version increment needed to allow dexie-cloud change tracking`,
  );
}
let counter = 0;
export function guardedTable(table: DBCoreTable) {
  const prop = "$lock" + ++counter;
  return {
    ...table,
    count: readLock(table.count, prop),
    get: readLock(table.get, prop),
    getMany: readLock(table.getMany, prop),
    openCursor: readLock(table.openCursor, prop),
    query: readLock(table.query, prop),
    mutate: writeLock(table.mutate, prop),
  };
}
function readLock<TReq extends { trans: DBCoreTransaction }, TRes>(
  fn: (req: TReq) => Promise<TRes>,
  prop: string,
): (req: TReq) => Promise<TRes> {
  return function readLocker(req): Promise<TRes> {
    const trans = req.trans as any;
    const {
      readers,
      writers,
    }: { writers: Promise<any>[]; readers: Promise<any>[] } =
      trans[prop] || (trans[prop] = { writers: [], readers: [] });
    const numWriters = writers.length;
    const promise = (
      numWriters > 0
        ? writers[numWriters - 1].then(
            () => fn(req),
            () => fn(req),
          )
        : fn(req)
    ).finally(() => {
      readers.splice(readers.indexOf(promise));
    });
    readers.push(promise);
    return promise;
  };
}

function writeLock<TReq extends { trans: DBCoreTransaction }, TRes>(
  fn: (req: TReq) => Promise<TRes>,
  prop: string,
): (req: TReq) => Promise<TRes> {
  return function writeLocker(req): Promise<TRes> {
    const trans = req.trans as any;
    const {
      readers,
      writers,
    }: { writers: Promise<any>[]; readers: Promise<any>[] } =
      trans[prop] || (trans[prop] = { writers: [], readers: [] });
    let promise = (
      writers.length > 0
        ? writers[writers.length - 1].then(
            () => fn(req),
            () => fn(req),
          )
        : readers.length > 0
          ? Promise.allSettled(readers).then(() => fn(req))
          : fn(req)
    ).finally(() => {
      writers.shift();
    });
    writers.push(promise);
    return promise;
  };
}

export function isEagerSyncDisabled(db: Dexie) {
  return db.sync.options?.disableEagerSync || !db.sync.options?.hasPartner;
}
function registerSyncEvent(db: Dexie, purpose: "push" | "pull") {
  db.sync.localSyncEvent({ purpose, immediate: false });
}

export function triggerSync(
  db: Dexie,
  purpose: "push" | "pull",
  immediate = false,
) {
  if (db.sync.usingServiceWorker) {
    console.debug("registering sync event");
    registerSyncEvent(db, purpose);
  } else {
    db.sync.localSyncEvent({ purpose, immediate });
    // db.localSyncEvent.next({ purpose, immediate });
  }
}
