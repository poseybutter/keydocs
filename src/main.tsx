import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./styles/main.scss";
import App from "./App";
import { isExtension, migrateStorage } from "./lib/storage";
import { getLang } from "./lib/i18n";

// 팝업일 때만 너비를 고정해요 (_base.scss의 [data-ctx="popup"]). 웹 레이아웃은 그대로
if (isExtension()) document.documentElement.dataset.ctx = "popup";
// App이 저장값을 읽기 전에 옛 이름(shortkit:) 키를 옮겨요
migrateStorage();
// 화면 문구 언어에 맞춰서 (스크린리더 발음 · 줄바꿈 규칙)
document.documentElement.lang = getLang();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
