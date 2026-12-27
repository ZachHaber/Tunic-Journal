import type { SettingsConfig } from "../types";

const prefix = "tj/";
export const keySettings = `${prefix}settings`;
export const settingsDefaults = { leftHanded: false } satisfies SettingsConfig;
export const keyPhrasesGroupBy = `${prefix}phrases/groupBy`;
export const keyPhrasesOrderBy = `${prefix}phrases/orderBy`;
export const keyWordsGroupBy = `${prefix}words/groupBy`;
export const keyWordsOrderBy = `${prefix}words/orderBy`;
