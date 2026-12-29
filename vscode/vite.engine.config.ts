import { defineConfig } from "vite";

// IntelliJ 플러그인용 검사 엔진: 웹 페이지에서 바로 도는 한 파일
export default defineConfig({
  publicDir: false,
  build: {
    outDir: "dist-engine",
    target: "chrome120",
    lib: { entry: "src/engineMain.ts", formats: ["iife"], name: "keydocsEngine", fileName: () => "engine.js" },
  },
});
