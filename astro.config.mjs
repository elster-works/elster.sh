import { defineConfig } from "astro/config"

export default defineConfig({
  build: { inlineStylesheets: "always" },
  output: "static",
  site: "https://elster.sh",
  devToolbar: { enabled: false },
})
