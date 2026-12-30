import { defineConfig } from "vite";

// Node용 CommonJS 단일 파일. vscode 모듈은 실행 시 제공되어 제외
export default defineConfig({
  build: {
    ssr: "src/extension.ts",
    outDir: "dist",
    target: "node18",
    minify: false,
    sourcemap: true,
    rollupOptions: {
      external: ["vscode"],
      output: { format: "cjs", entryFileNames: "extension.js" },
    },
  },
  ssr: { noExternal: true },
});
