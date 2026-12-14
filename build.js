import { build } from "vite";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

process.env.NODE_ENV = "production";
await build({
  configFile: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "docs/js/react",
    emptyOutDir: true,
    lib: {
      entry: "frontend/main.jsx",
      formats: ["iife"],
      name: "Ottisk",
      fileName: () => "app.js",
    },
  },
});

// Один и тот же App создаёт HTML для GitHub Pages и подключается в браузере.
await build({
  configFile: false,
  build: {
    ssr: "frontend/render.jsx",
    outDir: "node_modules/.ottisk",
    emptyOutDir: true,
    rolldownOptions: { output: { entryFileNames: "render.mjs" } },
  },
});
const { renderPages } = await import("./node_modules/.ottisk/render.mjs");
const hash = createHash("sha256");
for (const asset of [
  "js/react/app.js",
  "css/style.css",
  "css/responsive.css",
  "css/features.css",
  "css/support-desk.css",
])
  hash.update(readFileSync("docs/" + asset, "utf8").replaceAll("\r\n", "\n"));
const pages = renderPages(hash.digest("hex").slice(0, 10));
for (const [page, html] of pages) writeFileSync("docs/" + page + ".html", html);
console.log("Страниц собрано:", pages.length);
