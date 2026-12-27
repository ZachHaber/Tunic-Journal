import { useLocalStorage, useMediaQuery } from "@vueuse/core";
import { ref, type ComputedRef } from "vue";
import { computed, type Ref } from "vue";
import type { VAutocomplete, VTextField } from "vuetify/components";
import type { VMenuProps } from "vuetify/types";
import type { SettingsConfig } from "../types";
import { keySettings, settingsDefaults } from "./constants";

export interface UseAutocompleteClickOutsideOpts<T> {
  search: Ref<string>;
  inputRef: Ref<VAutocomplete | VTextField | null>;
  items: Ref<T[]>;
  addItem: (item: T) => void;
}
export function useAutocompleteClickOutside<T>({
  search,
  inputRef,
  items,
  addItem,
}: UseAutocompleteClickOutsideOpts<T>): ComputedRef<{
  menuProps: VMenuProps;
  "onUpdate:focused": (focused: boolean) => void;
}> {
  function parseSelectedMenuItem(item: HTMLElement | null) {
    const pos = item?.ariaPosInSet
      ? Number.parseInt(item.ariaPosInSet, 10)
      : undefined;
    if (pos == null) return;
    const itemToAdd = items.value[pos - 1];
    return itemToAdd;
  }
  function getMenuElem() {
    const controls = inputRef.value?.ariaControlsElements;
    if (!controls?.length) return;
    const [menu] = controls as [HTMLElement];
    return menu;
  }
  function getSelectedMenuItem() {
    if (!search.value) return;
    const menu = getMenuElem();
    if (!menu) return;
    const item = menu.querySelector<HTMLDivElement>(".v-list-item--active");
    const itemToAdd = parseSelectedMenuItem(item);
    if (!itemToAdd) return;
    return { itemToAdd, menu };
  }
  function addDefFromMenuItem(item: T | undefined) {
    if (!item) return;
    search.value = "";
    addItem(item);
  }
  const selectedMenuItem = ref<T>();
  const menuProps = computed(() => {
    return {
      ["onFocusout"]: (ev: FocusEvent) => {
        if (!(ev.target instanceof HTMLElement) || !selectedMenuItem.value)
          return;
        if (
          ev.relatedTarget &&
          ev.relatedTarget instanceof HTMLElement &&
          (inputRef.value?.contains(ev.relatedTarget) ||
            ev.target.parentElement?.contains(ev.relatedTarget))
        ) {
          // The use selected into the same input again!
          return;
        }

        addDefFromMenuItem(selectedMenuItem.value);
      },
      ["onFocusin"]: (ev: FocusEvent) => {
        // const menu = getMenuElem();
        if (
          ev.relatedTarget &&
          ev.relatedTarget instanceof HTMLElement &&
          inputRef.value?.contains(ev.relatedTarget)
        ) {
          // The use selected into the same input again!
          return;
        }

        if (!(ev.target instanceof HTMLElement)) {
          return;
        }
        const result = parseSelectedMenuItem(ev.target);
        selectedMenuItem.value = result;
      },
    } as VMenuProps;
  });
  function handleFocusChanged(focused: boolean) {
    if (focused || !search.value || !inputRef.value) return;
    const result = getSelectedMenuItem();
    if (!result) return;
    const { itemToAdd, menu } = result;
    setTimeout(() => {
      if (menu.contains(document.activeElement)) return;
      addDefFromMenuItem(itemToAdd);
    }, 0);
  }

  return computed(() => ({
    menuProps: menuProps.value,
    "onUpdate:focused": handleFocusChanged,
  }));
}
export const isMobile$ = useMediaQuery("(hover: none)");

export function useSettings() {
  const settings = useLocalStorage<SettingsConfig>(
    keySettings,
    settingsDefaults,
    { mergeDefaults: true },
  );
  return settings;
}
