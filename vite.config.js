import { defineConfig } from "vite";

// The Kinet landing page, built for GitHub Pages at /kinet-landing/.
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/kinet-landing/" : "/",
  build: {
    target: "es2022",
    // three.js is ~500KB minified; it is already split into its own chunk.
    chunkSizeWarningLimit: 700,
  },
}));
