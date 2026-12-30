import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  build: {
    outDir: "dist-engine",
    target: "chrome120",
    lib: { entry: "src/engineMain.ts", formats: ["iife"], name: "keydocsEngine", fileName: () => "engine.js" },
  },
});
