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
import {
  RouterLink,
  RouterView,
  ScrollRestoration,
  SCROLL_RESTORATION_CAPTURE_DEFAULT,
  SCROLL_RESTORATION_RESTORE_DEFAULT,
} from "vue-router/experimental";
import calendar from "dayjs/plugin/calendar";
import dayjs from "dayjs";
declare module "vue-router" {
  export interface TypesConfig {
    Router: typeof router;
  }
}

dayjs.extend(calendar);

const app = createApp(App);
app.component("RouterLink", RouterLink);
app.component("RouterView", RouterView);
app
  .use(vuetify)
  .use(ScrollRestoration, {
    router,
    capture: SCROLL_RESTORATION_CAPTURE_DEFAULT,
    restore: SCROLL_RESTORATION_RESTORE_DEFAULT,
  })
  .use(router)
  .use<Settings>(plugin, {
    iconEnabled: false,
    position: "center-center",
    enableHtmlInterpretation: false,
    withBackdrop: true,
  })
  .mount("#app");
