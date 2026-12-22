import { defineConfig } from "astro/config"

export default defineConfig({
  // Write alloy.html, so Cloudflare serves /alloy without a redirect.
  build: { inlineStylesheets: "always", format: "file" },
  output: "static",
  site: "https://elster.sh",
  devToolbar: { enabled: false },
})
