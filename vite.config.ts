import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const DYNAMIC_FONT = "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";

export default defineConfig(({ mode }) => ({
  // 상대 경로로 빌드해야 어떤 하위 경로에 올려도 동작해요 (GitHub Pages, 사내 서버 등)
  base: "./",
  plugins: [react()],
  // 즐겨찾기는 localStorage(주소별 저장)라서 포트가 바뀌면 빈 목록이 돼요.
  // 5173이 이미 쓰이고 있으면 5174로 몰래 옮기지 말고 에러를 내게 해요. preview도 같은 주소로 맞춰서 즐겨찾기를 같이 써요
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  resolve: {
    // 확장 프로그램 빌드(--mode ext)는 zip 용량 때문에 폰트를 static subset 4개로 바꿔 끼워요
    alias:
      mode === "ext"
        ? [{ find: DYNAMIC_FONT, replacement: fileURLToPath(new URL("./src/styles/fonts-ext.css", import.meta.url)) }]
        : [],
  },
  test: {
    environment: "jsdom",
  },
}));
