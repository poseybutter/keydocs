import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const DYNAMIC_FONT = "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";

export default defineConfig(({ mode }) => ({
  // 상대 경로로 빌드해야 어떤 하위 경로에 올려도 동작해요 (GitHub Pages, 사내 서버 등)
  base: "./",
  plugins: [react()],
  // VS Code 사이드바 빌드(--mode vscode)는 크롬 확장 파일(manifest · 아이콘)이 필요 없어요
  publicDir: mode === "vscode" ? false : "public",
  // 즐겨찾기는 localStorage(주소별 저장)라서 포트가 바뀌면 빈 목록이 돼요.
  // 5173이 이미 쓰이고 있으면 5174로 몰래 옮기지 말고 에러를 내게 해요. preview도 같은 주소로 맞춰서 즐겨찾기를 같이 써요
  // 웹 빌드는 도움말 페이지(help/ · ko/help/)도 같이. 확장 빌드(ext · vscode)는 앱만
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
    // 크롬 확장 빌드(--mode ext)는 zip 용량 때문에 폰트를 static subset 4개로 바꿔 끼워요.
    // VS Code 사이드바(--mode vscode)는 VS Code 글꼴을 써서 폰트를 아예 빼요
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
