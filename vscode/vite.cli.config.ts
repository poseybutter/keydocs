import { defineConfig } from "vite";

// keydocs check CLI: Node에서 도는 CommonJS 한 파일 (데이터 · 검사 로직 전부 묶음, 의존성 없음)
export default defineConfig({
  build: {
    ssr: "src/cli.ts",
    outDir: "dist-cli",
    target: "node18",
    minify: false,
    rollupOptions: {
      output: { format: "cjs", entryFileNames: "keydocs.cjs" },
    },
  },
  ssr: { noExternal: true },
});
