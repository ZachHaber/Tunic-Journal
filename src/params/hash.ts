import { defineParamParser, miss } from "vue-router/experimental";
import { hashRegex } from "../utils";
export const parser = defineParamParser<string>({
  get: (value) => {
    if (!hashRegex.test(value)) {
      miss(`${value} is not a valid glyph hash`);
    }
    return value;
  },
  set(value) {
    return value;
  },
});
