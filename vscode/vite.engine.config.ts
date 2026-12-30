import { defineConfig } from "vite";

// IntelliJ용 검사 엔진 단일 파일
export default defineConfig({
  publicDir: false,
  build: {
    outDir: "dist-engine",
    target: "chrome120",
    lib: { entry: "src/engineMain.ts", formats: ["iife"], name: "keydocsEngine", fileName: () => "engine.js" },
  },
});
