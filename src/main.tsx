import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./styles/main.scss";
import App from "./App";
import SidebarApp from "./sidebar/SidebarApp";
import { isExtension, migrateStorage } from "./lib/storage";
import { isVscode, syncVscodeTheme } from "./lib/host";
import { getLang } from "./lib/i18n";

if (isExtension()) document.documentElement.dataset.ctx = "popup";
if (isVscode()) {
  document.documentElement.dataset.ctx = "vscode";
  syncVscodeTheme();
}
// App이 저장값을 읽기 전에 실행 필수
migrateStorage();
// 스크린리더 발음 · 줄바꿈 규칙용
document.documentElement.lang = getLang();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isVscode() ? <SidebarApp /> : <App />}
  </StrictMode>
);
