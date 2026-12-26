import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import ViteFonts from "unplugin-fonts/vite";
import VueRouter from "vue-router/vite";
import vueJsx from "@vitejs/plugin-vue-jsx";
// https://vite.dev/config/
export default defineConfig({
  // devtools: {
  //   // Remove this `apply` property to enable devtools for build as well
  //   apply: "serve",
  // },
  base: "/Tunic-Journal",
  plugins: [
    VueRouter({ experimental: { paramParsers: true } }),
    vueJsx({}),
    vue(),
    ViteFonts({
      fontsource: {
        families: [
          {
            name: "Roboto",
            weights: [100, 300, 400, 500, 700, 900],
            styles: ["normal", "italic"],
          },
        ],
      },
    }),
  ],
});
