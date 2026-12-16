import { createApp } from "vue";
import "vuetify/styles";
import "unfonts.css";
import "./style.css";
import "vue-toastify/index.css";
import "vue-toastify/themes/dark.css";
import App from "./App.vue";
import plugin, { type Settings } from "vue-toastify";
import { vuetify } from "./plugins/vuetify.ts";

const app = createApp(App);
app.use(vuetify).use<Settings>(plugin, { iconEnabled: false }).mount("#app");
