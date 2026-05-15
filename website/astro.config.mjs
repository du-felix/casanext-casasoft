import { defineConfig } from "astro/config";

// Static marketing site. Per-locale routes are explicit page files
// (/, /de/, /fr/, /it/). Set `site` to the real domain before deploy so
// canonical + hreflang URLs are absolute.
export default defineConfig({
  site: "https://casanext.ch",
  trailingSlash: "always",
  build: { format: "directory" },
  i18n: {
    defaultLocale: "en",
    locales: ["en", "de", "fr", "it"],
    routing: { prefixDefaultLocale: false },
  },
});
