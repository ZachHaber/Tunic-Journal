import type {
  DBCore,
  DBCoreAddRequest,
  DBCorePutRequest,
  DBCoreTransaction,
  DbSchema,
  ExtendableVersion,
  Middleware,
  Subscription,
  Table,
  DBCoreDeleteRequest,
  DBCoreMutateResponse,
  DBCoreTable,
  DBCoreKeyRange,
} from "dexie";
import { Dexie, RangeSet } from "dexie";
import {
  generateKey,
  getEffectiveKeys,
  getOrGenerateTablePrefix,
} from "./dexieId";

// import { BehaviorSubject } from 'rxjs';
import {
  getMutationTable,
  randomString,
  guardedTable,
  isEagerSyncDisabled,
  triggerSync,
} from "./helpers";

export interface DexieSyncSchema {
  [tableName: string]: DBCoreSyncTable;
}
export interface DBCoreSyncTable {
  generatedGlobalId?: boolean;
  idPrefix?: string;
  primaryKey?: string;
  markedForSync?: boolean;
  deleted?: boolean;
  yProps?: string[]; // Available if y-dexie addon is used and schema defines Y.Doc properties.
}
export interface DexieSyncConfig {
  /**
   * Array of table names that should be considered local-only and
   * not be synced with Dexie Cloud
   */
  unsyncedTables?: string[];
  /**
   * Properties in indivual table names not to sync
   */
  unsyncedProperties?: {
    [tableName: string]: string[];
  };
  disableEagerSync?: boolean;
  hasPartner?: boolean;
}
export interface DexieSync {
  schema?: DexieSyncSchema;
  configure(opts: Partial<DexieSyncConfig>): void;
  options?: DexieSyncConfig;
  usingServiceWorker?: boolean;
  localSyncEvent(opts: {
    purpose: "push" | "pull";
    immediate: boolean;
  }): Promise<void>;
}
declare module "dexie" {
  export interface Dexie {
    sync: DexieSync;
  }
  export interface Table {
    idPrefix(): string;
    newId(): string;
  }
}
export interface TXExpanded {
  txid: string;
  disableChangeTracking?: boolean;
  opCount: number;
  mutationsAdded?: boolean;
}

export type DBOpPrimaryKey = string | (string | number)[];

// /** This interface must be identical to the interface with same name in dexie.
//  * If DBCore ever gets moved out from dexie we could let it be referenced.
//  * We could also be dependent on dexie but it would be a pitty just for this reason.
//  */
// interface DBCoreKeyRange {
//   readonly type: DBCoreRangeType | number;
//   readonly lower: any;
//   readonly lowerOpen?: boolean;
//   readonly upper: any;
//   readonly upperOpen?: boolean;
// }

export type DBOperation<PK = DBOpPrimaryKey> =
  | DBInsertOperation<PK>
  | DBUpsertOperation<PK>
  | DBUpdateOperation<PK>
  | DBModifyOperation<PK>
  | DBDeleteOperation<PK>;
export interface DBOperationCommon<PK = DBOpPrimaryKey> {
  rev?: number;
  ts?: number | null; // timestamp
  keys: PK[]; // Needed also in delete and update operations when criteria is specificied: for server->client rollback operation
  txid?: string | null;
  userId?: string | null;
  opNo?: number;
  isAdditionalChunk?: boolean;
}
export interface DBInsertOperation<
  PK = DBOpPrimaryKey,
> extends DBOperationCommon<PK> {
  type: "insert";
  values: readonly any[];
}
export interface DBUpsertOperation<
  PK = DBOpPrimaryKey,
> extends DBOperationCommon<PK> {
  type: "upsert";
  values: readonly any[];
  changeSpecs?: ({ [keyPath: string]: any } | null)[];
}

export interface DBUpdateOperation<
  PK = DBOpPrimaryKey,
> extends DBOperationCommon<PK> {
  type: "update";
  changeSpecs: { [keyPath: string]: any }[];
}

export interface DBModifyOperation<
  PK = DBOpPrimaryKey,
> extends DBOperationCommon<PK> {
  type: "modify";
  criteria: {
    index: string | null;
    range: DBCoreKeyRange;
  };
  changeSpec: { [keyPath: string]: any };
}

export interface DBDeleteOperation<
  PK = DBOpPrimaryKey,
> extends DBOperationCommon<PK> {
  type: "delete";
  criteria?:
    | {
        index: string | null;
        range: DBCoreKeyRange;
      }
    | false;
}
/**
 *
 * @param db
 * @returns
 * @author https://github.com/dexie/Dexie.js/blob/master/addons/dexie-cloud/src/middlewares/createIdGenerationMiddleware.ts#L18
 */
export function createIdGenerationMiddleware(db: Dexie): Middleware<DBCore> {
  return {
    stack: "dbcore",
    name: "idGenMiddlware",
    level: 1,
    create(core) {
      return {
        ...core,
        table(tableName) {
          const table = core.table(tableName);
          function generateOrVerifyAtKeys(
            req: DBCoreAddRequest | DBCorePutRequest,
            idPrefix: string,
          ) {
            let valueClones: null | object[] = null;
            const keys = getEffectiveKeys(table.schema.primaryKey, req);
            keys.forEach((key, idx) => {
              if (key === undefined) {
                // Generate the key
                // const colocatedId =
                //   req.values[idx].realmId;
                // const shardKey = colocatedId.substr(colocatedId.length - 3);
                // keys[idx] = generateKey(idPrefix, shardKey);
                keys[idx] = generateKey(idPrefix);
                if (!table.schema.primaryKey.outbound) {
                  if (!valueClones) valueClones = req.values.slice();
                  valueClones[idx] = Dexie.deepClone(valueClones[idx]);
                  Dexie.setByKeyPath(
                    valueClones[idx],
                    table.schema.primaryKey.keyPath!,
                    keys[idx],
                  );
                }
              } else if (
                typeof key !== "string" ||
                (!key.startsWith(idPrefix) && !key.startsWith("#" + idPrefix))
              ) {
                // Key was specified by caller. Verify it complies with id prefix.
                throw new Dexie.ConstraintError(
                  `The ID "${key}" is not valid for table "${tableName}". ` +
                    `Primary '@' keys requires the key to be prefixed with "${idPrefix}" (or "#${idPrefix}).\n` +
                    `If you want to generate IDs programmatically, remove '@' from the schema to get rid of this constraint.`,
                );
              }
            });
            return table.mutate({
              ...req,
              keys,
              values: valueClones || req.values,
            });
          }
          return {
            ...table,
            mutate(req) {
              const idbtrans = req.trans as DBCoreTransaction &
                IDBTransaction &
                TXExpanded;
              if (idbtrans.mode === "versionchange") {
                // Tell all the other middlewares to skip bothering. We're in versionchange mode.
                // dexie-cloud is not initialized yet.
                // idbtrans.disableChangeTracking = true;
                // idbtrans.disableAccessControl = true;
              }
              if (idbtrans.disableChangeTracking) {
                // Disable ID policy checks and ID generation
                return table.mutate(req);
              }
              if (req.type === "add" || req.type === "put") {
                const schema = db.sync.schema?.[tableName];
                if (!schema?.generatedGlobalId) return table.mutate(req);
                return generateOrVerifyAtKeys(req, schema.idPrefix!);
              }
              return table.mutate(req);
            },
          };
        },
      };
    },
  };
}

export function overrideParseStoresSpec(origFunc: Function, dexie: Dexie) {
  return function (
    this: ExtendableVersion,
    stores: { [tableName: string]: string },
    dbSchema: DbSchema,
  ) {
    const storesClone = {
      // ...DEXIE_CLOUD_SCHEMA,
      ...stores,
    };

    // Populate dexie.cloud.schema
    const cloudSchema = dexie.sync.schema || (dexie.sync.schema = {});
    Object.keys(storesClone).forEach((tableName) => {
      const schemaSrc = storesClone[tableName]?.trim();
      const cloudTableSchema =
        cloudSchema[tableName] || (cloudSchema[tableName] = {});
      if (schemaSrc != null) {
        if (/^\@/.test(schemaSrc)) {
          storesClone[tableName] = storesClone[tableName].substr(1);
          cloudTableSchema.generatedGlobalId = true;
          cloudTableSchema.idPrefix = getOrGenerateTablePrefix(tableName);
        }
        if (!/^\$/.test(tableName)) {
          storesClone[`$${tableName}_mutations`] = "++rev";
          cloudTableSchema.markedForSync = true;

          // Add sparse index for _hasBlobRefs (for BlobRef resolution tracking)
          // IndexedDB sparse indexes have zero overhead when the property doesn't exist
          if (!storesClone[tableName].includes("_hasBlobRefs")) {
            storesClone[tableName] += ",_hasBlobRefs";
          }
        }
        if (cloudTableSchema.deleted) {
          cloudTableSchema.deleted = false;
        }
      } else {
        cloudTableSchema.deleted = true;
        cloudTableSchema.markedForSync = false;
        delete storesClone[`$${tableName}_mutations`];
      }
    });
    const rv = origFunc.call(this, storesClone, dbSchema);
    for (const [tableName, spec] of Object.entries(dbSchema)) {
      if (spec.yProps?.length) {
        const cloudTableSchema = cloudSchema[tableName];
        if (cloudTableSchema) {
          cloudTableSchema.yProps = spec.yProps.map((yProp) => yProp.prop);
        }
      }
    }
    return rv;
  };
}
function updateSchemaFromOptions(
  schema?: DexieSyncSchema | null,
  options?: DexieSyncConfig | null,
) {
  if (schema && options) {
    if (options.unsyncedTables) {
      for (const tableName of options.unsyncedTables) {
        if (schema[tableName]) {
          schema[tableName].markedForSync = false;
        }
      }
    }
  }
}
export function dexieSync(dexie: Dexie) {
  // const origIdbName = dexie.name;
  const subscriptions: Subscription[] = [];
  let closed = false;
  function throwIfClosed() {
    if (closed) throw new Dexie.DatabaseClosedError();
  }

  dexie.on(
    "ready",
    async (dexie) => {
      try {
        await onDbReady(dexie);
      } catch (error) {
        console.error(error);
      }
    },
    true,
  );

  dexie.on("close", () => {
    subscriptions.forEach((subscription) => subscription.unsubscribe());
    subscriptions.splice(0, subscriptions.length);
    closed = true;
    // localSyncWorker && localSyncWorker.stop();
    // localSyncWorker = null;
    // currentUserEmitter.next(UNAUTHORIZED_USER);
  });
  dexie.sync = {
    configure(opts) {
      dexie.sync.options = { ...dexie.sync.options, ...opts };
      updateSchemaFromOptions(dexie.sync.schema, dexie.sync.options);
    },
    async localSyncEvent() {},
  };

  dexie.Version.prototype["_parseStoresSpec"] = Dexie.override(
    (dexie.Version.prototype as ExtendableVersion)["_parseStoresSpec"],
    (origFunc) => overrideParseStoresSpec(origFunc, dexie),
  );

  dexie.Table.prototype.newId = function (this: Table<any>) {
    return generateKey(dexie.sync.schema![this.name]?.idPrefix || "");
  };
  dexie.Table.prototype.idPrefix = function (this: Table) {
    return this.db.sync.schema?.[this.name]?.idPrefix || "";
  };
  dexie.use(createMutationTrackingMiddleware({ db: dexie }));
  dexie.use(createIdGenerationMiddleware(dexie));

  async function onDbReady(dexie: Dexie) {
    closed = false;
    dexie;
    throwIfClosed();
  }
}

export interface MutationTrackingMiddlewareArgs {
  // currentUserObservable: BehaviorSubject<UserLogin>;
  db: Dexie;
}

/** Tracks all mutations in the same transaction as the mutations -
 * so it is guaranteed that no mutation goes untracked - and if transaction
 * aborts, the mutations won't be tracked.
 *
 * The sync job will use the tracked mutations as the source of truth when pushing
 * changes to server and cleanup the tracked mutations once the server has
 * ackowledged that it got them.
 */
export function createMutationTrackingMiddleware({
  db,
}: MutationTrackingMiddlewareArgs): Middleware<DBCore> {
  return {
    stack: "dbcore",
    name: "MutationTrackingMiddleware",
    level: 1,
    create: (core) => {
      const allTableNames = new Set(core.schema.tables.map((t) => t.name));
      const ordinaryTables = core.schema.tables.filter(
        (t) => !/^\$/.test(t.name),
      );
      const mutTableMap = new Map<string, DBCoreTable>();
      for (const tbl of ordinaryTables) {
        const mutationTableName = `$${tbl.name}_mutations`;
        if (allTableNames.has(mutationTableName)) {
          mutTableMap.set(tbl.name, core.table(mutationTableName));
        }
      }

      return {
        ...core,
        transaction: (tables, mode) => {
          let tx: DBCoreTransaction & IDBTransaction & TXExpanded;
          if (mode === "readwrite") {
            const mutationTables = tables
              .filter((tbl) => db.sync.schema?.[tbl]?.markedForSync)
              .map((tbl) => getMutationTable(tbl));
            tx = core.transaction(
              [...tables, ...mutationTables],
              mode,
            ) as DBCoreTransaction & IDBTransaction & TXExpanded;
          } else {
            tx = core.transaction(tables, mode) as DBCoreTransaction &
              IDBTransaction &
              TXExpanded;
          }

          if (mode === "readwrite") {
            // Give each transaction a globally unique id.
            tx.txid = randomString(16);
            tx.opCount = 0;
            // Introduce the concept of current user that lasts through the entire transaction.
            // This is important because the tracked mutations must be connected to the user.
            // tx.currentUser = currentUserObservable.value;
            // outstandingTransactions.value.add(tx);
            // outstandingTransactions.next(outstandingTransactions.value);
            const removeTransaction = () => {
              tx.removeEventListener("complete", txComplete);
              tx.removeEventListener("error", removeTransaction);
              tx.removeEventListener("abort", removeTransaction);
              // outstandingTransactions.value.delete(tx);
              // outstandingTransactions.next(outstandingTransactions.value);
            };
            const txComplete = () => {
              if (tx.mutationsAdded && !isEagerSyncDisabled(db)) {
                triggerSync(db, "push");
              }
              removeTransaction();
            };
            tx.addEventListener("complete", txComplete);
            tx.addEventListener("error", removeTransaction);
            tx.addEventListener("abort", removeTransaction);
          }
          return tx;
        },
        table: (tableName) => {
          const table = core.table(tableName);
          if (/^\$/.test(tableName)) {
            if (tableName.endsWith("_mutations")) {
              // In case application code adds items to ..._mutations tables,
              // make sure to set the mutationsAdded flag on transaction.
              // This is also done in mutateAndLog() as that function talks to a
              // lower level DBCore and wouldn't be catched by this code.
              return {
                ...table,
                mutate: (req) => {
                  if (req.type === "add" || req.type === "put") {
                    (
                      req.trans as DBCoreTransaction & TXExpanded
                    ).mutationsAdded = true;
                  }
                  return table.mutate(req);
                },
              };
            } else {
              return table;
            }
          }
          const { schema } = table;
          const mutsTable = mutTableMap.get(tableName)!;
          if (!mutsTable) {
            // We cannot track mutations on this table because there is no mutations table for it.
            // This might happen in upgraders that executes before cloud schema is applied.
            return table;
          }
          return guardedTable({
            ...table,
            mutate: (req) => {
              const trans = req.trans as DBCoreTransaction & TXExpanded;
              if (!trans.txid) return table.mutate(req); // Upgrade transactions not guarded by us.
              if (trans.disableChangeTracking) return table.mutate(req);
              if (!db.sync.schema?.[tableName]?.markedForSync)
                return table.mutate(req);
              if (!db.sync.options?.hasPartner) {
                // There are no sync-partner(s) yet
                // Instead, after adding a partner, all local data should be logged at once.
                return table.mutate(req);
              }
              // if (!trans.currentUser?.isLoggedIn) {
              //   // Unauthorized user should not log mutations.
              //   // Instead, after login all local data should be logged at once.
              //   return table.mutate(req);
              // }

              return req.type === "deleteRange"
                ? table
                    // Query the actual keys (needed for server sending correct rollback to us)
                    .query({
                      query: { range: req.range, index: schema.primaryKey },
                      trans: req.trans,
                      values: false,
                    })
                    // Do a delete request instead, but keep the criteria info for the server to execute
                    .then((res) => {
                      return mutateAndLog({
                        type: "delete",
                        keys: res.result,
                        trans: req.trans,
                        criteria: { index: null, range: req.range },
                      });
                    })
                : mutateAndLog(req);
            },
          });

          async function mutateAndLog(
            req: DBCoreDeleteRequest | DBCoreAddRequest | DBCorePutRequest,
          ): Promise<DBCoreMutateResponse> {
            const trans = req.trans as DBCoreTransaction & TXExpanded;
            const unsyncedProps =
              db.sync.options?.unsyncedProperties?.[tableName];
            const { txid } = trans;
            const { type } = req;
            const opNo = ++trans.opCount;

            function stripChangeSpec(changeSpec: { [keyPath: string]: any }) {
              if (!unsyncedProps) return changeSpec;
              let rv = changeSpec;
              for (const keyPath of Object.keys(changeSpec)) {
                if (
                  unsyncedProps.some(
                    (p) => keyPath === p || keyPath.startsWith(p + "."),
                  )
                ) {
                  if (rv === changeSpec) rv = { ...changeSpec }; // clone on demand
                  delete rv[keyPath];
                }
              }
              return rv;
            }

            const res = await table.mutate(req);
            const { numFailures: hasFailures, failures } = res;
            let keys = type === "delete" ? req.keys! : res.results!;
            let values = "values" in req ? req.values : [];
            let changeSpec = "changeSpec" in req ? req.changeSpec : undefined;
            let updates = "updates" in req ? req.updates : undefined;
            let upsert = updates && "upsert" in req ? req.upsert : false;
            if (hasFailures) {
              keys = keys.filter((_, idx) => !failures[idx]);
              values = values.filter((__1, idx_1) => !failures[idx_1]);
            }
            if (unsyncedProps) {
              // Filter out unsynced properties
              values = values.map((value_1) => {
                const newValue = { ...value_1 };
                for (const prop of unsyncedProps) {
                  delete newValue[prop];
                }
                return newValue;
              });
              if (changeSpec) {
                // modify operation with criteria and changeSpec.
                // We must strip out unsynced properties from changeSpec.
                // We deal with criteria later.
                changeSpec = stripChangeSpec(changeSpec);
                if (Object.keys(changeSpec).length === 0) {
                  // Nothing to change on server
                  return res;
                }
              }
              if (updates) {
                let strippedChangeSpecs =
                  updates.changeSpecs.map(stripChangeSpec);
                let newUpdates: DBCorePutRequest["updates"] = {
                  keys: [],
                  changeSpecs: [],
                };
                const validKeys = new RangeSet();
                let anyChangeSpecBecameEmpty = false;
                if (!upsert) {
                  for (let i = 0, l = strippedChangeSpecs.length; i < l; ++i) {
                    if (Object.keys(strippedChangeSpecs[i]).length > 0) {
                      newUpdates.keys.push(updates.keys[i]);
                      newUpdates.changeSpecs.push(strippedChangeSpecs[i]);
                      validKeys.addKey(updates.keys[i]);
                    } else {
                      anyChangeSpecBecameEmpty = true;
                    }
                  }
                  updates = newUpdates;
                  if (anyChangeSpecBecameEmpty) {
                    // Some keys were stripped. We must also strip them from keys and values
                    // unless this is an upsert operation in which case we want to send them all.
                    let newKeys: any[] = [];
                    let newValues: any[] = [];
                    for (let i_1 = 0, l_1 = keys.length; i_1 < l_1; ++i_1) {
                      if (validKeys.hasKey(keys[i_1])) {
                        newKeys.push(keys[i_1]);
                        newValues.push(values[i_1]);
                      }
                    }
                    keys = newKeys;
                    values = newValues;
                  }
                }
              }
            }
            const ts = Date.now();
            // Canonicalize req.criteria.index to null if it's on the primary key.
            let criteria =
              "criteria" in req && req.criteria
                ? {
                    ...req.criteria,
                    index:
                      req.criteria.index === schema.primaryKey.keyPath // Use null to inform server that criteria is on primary key
                        ? null // This will disable the server from trying to log consistent operations where it shouldnt.
                        : req.criteria.index,
                  }
                : undefined;
            if (unsyncedProps && criteria?.index) {
              const keyPaths = schema.indexes.find(
                (idx_2) => idx_2.name === criteria!.index,
              )?.keyPath;
              const involvedProps = keyPaths
                ? typeof keyPaths === "string"
                  ? [keyPaths]
                  : keyPaths
                : [];
              if (involvedProps.some((p_1) => unsyncedProps?.includes(p_1))) {
                // Don't log criteria on unsynced properties as the server could not test them.
                criteria = undefined;
              }
            }
            const mut: DBOperation =
              req.type === "delete"
                ? {
                    type: "delete",
                    ts,
                    opNo,
                    keys,
                    criteria,
                    txid,
                  }
                : req.type === "add"
                  ? {
                      type: "insert",
                      ts,
                      opNo,
                      keys,
                      txid,
                      values,
                    }
                  : upsert && updates
                    ? {
                        type: "upsert",
                        ts,
                        opNo,
                        keys,
                        values,
                        changeSpecs: updates.changeSpecs.filter(
                          (__2, idx_3) => !failures[idx_3],
                        ),
                        txid,
                      }
                    : criteria && changeSpec
                      ? {
                          // Common changeSpec for all keys
                          type: "modify",
                          ts,
                          opNo,
                          keys,
                          criteria,
                          changeSpec,
                          txid,
                        }
                      : changeSpec
                        ? {
                            // In case criteria involved an unsynced property, we go for keys instead.
                            type: "update",
                            ts,
                            opNo,
                            keys,
                            changeSpecs: keys.map(() => changeSpec!),
                            txid,
                          }
                        : updates
                          ? {
                              // One changeSpec per key
                              type: "update",
                              ts,
                              opNo,
                              keys: updates.keys,
                              changeSpecs: updates.changeSpecs,
                              txid,
                            }
                          : {
                              type: "upsert",
                              ts,
                              opNo,
                              keys,
                              values,
                              txid,
                            };
            if ("isAdditionalChunk" in req && req.isAdditionalChunk) {
              mut.isAdditionalChunk = true;
            }
            return keys.length > 0 || criteria
              ? mutsTable
                  .mutate({ type: "add", trans, values: [mut] }) // Log entry
                  .then(() => {
                    trans.mutationsAdded = true; // Mark transaction as having added mutations to trigger eager sync
                    return res; // Return original response
                  })
              : res;
          }
        },
      };
    },
  };
}
