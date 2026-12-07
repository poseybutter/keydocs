import { defineConfig } from "vite";

// VS Code 확장은 Node에서 도는 CommonJS 한 파일 (공식 문서의 esbuild 예시와 같은 조건).
// vscode 모듈은 VS Code가 실행할 때 넣어줘서 번들에서 뺌. 웹 앱 코드(../src)는 같이 묶음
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
