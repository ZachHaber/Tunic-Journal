import { defineParamParser, miss } from "vue-router/experimental";

export const parser = defineParamParser<"phrases" | "words">({
  get: (value) => {
    if (value === "phrases" || value === "words") return value;
    miss(`${value} is not either phrases or words`);
  },
  set(value) {
    return value;
  },
});
