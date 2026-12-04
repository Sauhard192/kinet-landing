import { defineConfig } from "vite";

// base "./" keeps every asset path relative, so dist/ works at a domain root
// or in a sub-folder (for example GitHub Pages at /kinet-landing/).
export default defineConfig({
  base: "./",
  build: {
    target: "es2022",
    // three.js is ~500KB minified; it is already split into its own chunk.
    chunkSizeWarningLimit: 700,
  },
});
