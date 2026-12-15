import { defineConfig } from "vite";

export default defineConfig({
  // Relative base ensures assets & WASM load cleanly on GitHub Pages subpaths and Vercel
  base: "./",
});
