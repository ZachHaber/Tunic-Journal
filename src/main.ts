import { createApp } from "vue";
import "vuetify/styles";
import "unfonts.css";
import "./style.css";
import "vue-toastify/index.css";
import "vue-toastify/themes/dark.css";
import App from "./App.vue";
import plugin, { type Settings } from "vue-toastify";
import { vuetify } from "./plugins/vuetify.ts";
import { router } from "./plugins/router.ts";
import { RouterLink, RouterView } from "vue-router/experimental";
declare module "vue-router" {
  export interface TypesConfig {
    Router: typeof router;
  }
}
const app = createApp(App);
app.component("RouterLink", RouterLink);
app.component("RouterView", RouterView);
app
  .use(vuetify)
  .use(router)
  .use<Settings>(plugin, {
    iconEnabled: false,
    position: "center-center",
    enableHtmlInterpretation: false,
    withBackdrop: true,
  })
  .mount("#app");
