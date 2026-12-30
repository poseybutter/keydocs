import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const DYNAMIC_FONT = "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";

export default defineConfig(({ mode }) => ({
  // 하위 경로 배포를 위한 상대 경로
  base: "./",
  plugins: [react()],
  publicDir: mode === "vscode" ? false : "public",
  // 즐겨찾기가 주소별로 저장되므로 포트 고정
  build:
    mode === "ext" || mode === "vscode"
      ? {}
      : {
          rolldownOptions: {
            input: ["index.html", "help/index.html", "ko/help/index.html"].map((p) => fileURLToPath(new URL(p, import.meta.url))),
          },
        },
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  resolve: {
    // ext: zip 용량을 줄인 static subset · vscode: 폰트 제외
    alias:
      mode === "ext"
        ? [{ find: DYNAMIC_FONT, replacement: fileURLToPath(new URL("./src/styles/fonts-ext.css", import.meta.url)) }]
        : mode === "vscode"
          ? [{ find: DYNAMIC_FONT, replacement: fileURLToPath(new URL("./src/styles/fonts-none.css", import.meta.url)) }]
          : [],
  },
  test: {
    environment: "jsdom",
  },
}));
