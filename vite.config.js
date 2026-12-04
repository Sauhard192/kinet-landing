import { defineConfig } from "vite";
import { resolve } from "node:path";

// Three pages: the version chooser at the root, and the two landing page
// versions at /a/ and /b/. Built for GitHub Pages at /kinet-landing/.
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/kinet-landing/" : "/",
  build: {
    target: "es2022",
    // three.js is ~500KB minified; it is already split into its own chunk.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, "index.html"),
        a: resolve(import.meta.dirname, "a/index.html"),
        b: resolve(import.meta.dirname, "b/index.html"),
      },
    },
  },
}));
