import Dexie from "dexie";
import {
  computed,
  ref,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
} from "vue";

export interface InteropableObservable<T> {
  subscribe(
    onNext: (x: T) => any,
    onError?: (error: any) => any,
  ): AnySubscription;
  getValue?(): T; // For BehaviorSubject
  hasValue?(): boolean; // For liveQuery observable returning false until a value is available
}

export type AnySubscription = { unsubscribe(): any } | (() => any);

export type LiveQueryResult<T, TDefault extends T | undefined = undefined> = {
  data: Ref<T | (TDefault extends never[] ? never : TDefault)>;
  // data: Ref<TDefault extends never[] ? T : T | TDefault>;
  isLoading: Ref<boolean>;
  isError: Ref<boolean>;
  error: Ref<unknown>;
};
/**
 * If provided to `useLiveQuery`, then it will continue returning whatever value it had before.
 * If it never had a different value, then it will continue to return either the default or undefined.
 *
 * It can help if you have a complex type you are returning and you have to return early from the query
 * due to args not being initialized yet or something.
 */
export const skipTokenDexie = Symbol.for("dexie/skipToken");
export type SkipTokenDexie = typeof skipTokenDexie;

export function useObservable<T, TDefault extends T | undefined = undefined>(
  observableFactory: MaybeRefOrGetter<
    InteropableObservable<T | SkipTokenDexie>
  >,
  defaultResult?: TDefault,
  { enabled = true }: { enabled?: MaybeRefOrGetter<boolean> } = {},
): NoInfer<LiveQueryResult<T, TDefault>> {
  // Resolve vars from overloading variants of this function:
  // let deps: any[];
  // let defaultResult: TDefault;
  // if (typeof observableFactory === "function") {
  //   // deps = arg2 || [];
  //   defaultResult = arg2;
  // } else {
  //   // deps = [];
  //   defaultResult = arg2;
  // }
  let hasResult = false;
  const isLoading = ref(true);
  const result = shallowRef<T | TDefault>(
    defaultResult as T | TDefault,
  ) as ShallowRef<T | (TDefault extends never[] ? never : TDefault)>;
  const isError = ref<boolean>(false);
  const error = shallowRef<unknown>(null);

  // Make it remember previous subscription's default value when
  // resubscribing.
  const observable = computed(() => {
    // Reset loading when the observable changes form
    isLoading.value = true;
    const observable = toValue(observableFactory);
    if (!observable || typeof observable.subscribe !== "function") {
      if (observableFactory === observable) {
        throw new TypeError(
          `Given argument to useObservable() was neither a valid observable nor a function.`,
        );
      } else {
        throw new TypeError(
          `Observable factory given to useObservable() did not return a valid observable.`,
        );
      }
    }
    if (
      !hasResult &&
      typeof window !== "undefined" // Don't do this in SSR
    ) {
      // Optimize for BehaviorSubject and other observables implementing getValue():
      if (typeof observable.hasValue !== "function" || observable.hasValue()) {
        if (typeof observable.getValue === "function") {
          const value = observable.getValue();
          if (value !== skipTokenDexie) {
            result.value = value;
            hasResult = true;
            isLoading.value = false;
          }
        } else {
          // Find out if the observable has a current value: try get it by subscribing and
          // unsubscribing synchronously
          const subscription = observable.subscribe((val) => {
            if (val !== skipTokenDexie) {
              result.value = val;
              hasResult = true;
              isLoading.value = false;
            }
          });
          // Unsubscribe directly. We only needed any synchronous value if it was possible.
          if (typeof subscription === "function") {
            subscription();
          } else {
            subscription.unsubscribe();
          }
        }
      }
    }
    return observable;
  });

  watch(
    observable,
    (observable, _, onCleanup) => {
      if (!toValue(enabled)) {
        return;
      }
      const subscription = observable.subscribe(
        (val) => {
          if (val === skipTokenDexie) {
            // Keep whatever state the observable is in in this case!
            return;
          }
          if (error !== null || result.value !== val) {
            error.value = null;
            result.value = val;
            isLoading.value = false;
            hasResult = true;
          }
        },
        (err) => {
          if (error !== err) {
            error.value = err;
            isLoading.value = false;
          }
        },
      );
      onCleanup(
        typeof subscription === "function"
          ? subscription // Support observables that return unsubscribe directly
          : subscription.unsubscribe.bind(subscription),
      );
    },
    { immediate: true },
  );
  // Return the current result
  return { data: result, error, isLoading, isError };
}
// export const dexSkipToken = Symbol('skipToken');
// export type dexSkipToken = typeof dexSkipToken;
// export function useLiveQuery<T>(
//   querier: MaybeRef<() => Promise<T> | T>,
// ): T | undefined;
// export function useLiveQuery<T, TDefault extends T>(
//   querier: MaybeRef<() => Promise<T> | T>,
//   defaultResult: TDefault,
// ): T | TDefault;
/**
 * If you are using any non-static values, you will need to put those in the `args` property rather than directly
 * in the query function
 * @param querier
 * @param defaultResult
 * @returns
 */
export function useLiveQuery<
  T,
  TDefault extends T | undefined = undefined,
  V = never,
>({
  defaultValue,
  args,
  query: querier,
  enabled,
}: {
  query: (args: NoInfer<V>) => Promise<T | SkipTokenDexie> | T | SkipTokenDexie;
  defaultValue?: TDefault;
  args?: MaybeRefOrGetter<V>;
  enabled?: MaybeRefOrGetter<boolean>;
}): LiveQueryResult<T, TDefault> {
  return useObservable(
    computed(() => {
      const vars = toValue(args);
      return Dexie.liveQuery(() => querier(vars as V));
    }),
    defaultValue as TDefault,
    { enabled },
  );
}
