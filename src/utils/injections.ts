import { createInjectionState } from "@vueuse/core";
import { ref } from "vue";
import type { Grapheme } from "../types";

const [useProvidePalleteOpen, usePalleteOpenBase] = createInjectionState(() => {
  const open = ref(false);
  const graphemes = ref<Grapheme[]>([]);
  return { open, graphemes };
});
export { useProvidePalleteOpen };

export function usePalleteData() {
  const open = usePalleteOpenBase();
  if (open == null)
    throw new Error(
      "Please call `useProvidePalleteOpen` on the appropriate parent component",
    );
  return open;
}
export function usePalleteOpen() {
  const open = usePalleteOpenBase();
  if (open == null)
    throw new Error(
      "Please call `useProvidePalleteOpen` on the appropriate parent component",
    );
  return open.open;
}
