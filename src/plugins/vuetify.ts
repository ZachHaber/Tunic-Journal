import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";
// import colors from "vuetify/util/colors";

export const vuetify = createVuetify({
  components,
  directives,
  theme: {
    themes: {
      // dark: {
      //   dark: true,
      //   colors: {
      //     // primary: colors.purple.base,
      //     // secondary: colors.blue.darken4,
      //   },
      // },
      light: {
        dark: false,
        colors: {
          // surface: "rgb(233, 236, 239)",
          background: "rgb(241, 243, 245)",
        },
      },
    },
  },
});
