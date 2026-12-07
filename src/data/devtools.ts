import type { ShortcutItem } from "../types/item";
import { keys } from "../lib/keys";

const s = (id: string, title: string, k: ShortcutItem["keys"], keywords: string[], note?: string, tip?: string): ShortcutItem => ({
  kind: "shortcut",
  verified: true,
  category: "devtools",
  id: `devtools-${id}`,
  title,
  keys: k,
  keywords,
  note,
  tip,
});

export const devtools: ShortcutItem[] = [
  s("open", "개발자 도구 열기", keys("meta+alt+I", "F12"), ["devtools", "inspect", "개발자도구", "검사"], "Windows는 [[win:ctrl+shift+I]]도 가능"),
  s("inspect", "요소 선택 모드", keys("mod+shift+C"), ["inspect element", "요소 검사", "선택"]),
  s("device", "디바이스(반응형) 모드", keys("mod+shift+M"), ["device mode", "모바일", "반응형", "responsive"], "개발자 도구가 열린 상태에서"),
  s("command", "명령 메뉴", keys("mod+shift+P"), ["command menu", "명령", "run command"], "개발자 도구가 열린 상태에서"),
  s("screenshot", "전체 페이지 스크린샷", keys("mod+shift+P"), ["screenshot", "캡처", "full size", "전체 캡처"], "명령 메뉴에서 'full size screenshot' 입력"),
  s("open-file", "소스 파일 열기", keys("mod+P"), ["open file", "소스", "sources"], "개발자 도구가 열린 상태에서"),
  s("console", "콘솔 바로 열기", keys("meta+alt+J", "ctrl+shift+J"), ["console", "콘솔"]),
  s("clear-console", "콘솔 지우기", keys("meta+K", "ctrl+L"), ["clear console", "로그 지우기"]),
  s("hard-reload", "캐시 무시하고 새로고침", keys("mod+shift+R"), ["hard reload", "강력 새로고침", "캐시 삭제"]),
  s("hide-el", "선택 요소 숨기기", keys("H"), ["hide element", "visibility"], "Elements 패널에서 요소를 고른 상태로"),
  s("edit-html", "HTML로 편집", keys("F2"), ["edit as html", "마크업 수정"], "Elements 패널에서 요소를 고른 상태로"),

  // Elements
  s("find-el", "Elements에서 찾기 (텍스트·선택자·XPath)", keys("mod+F"), ["find", "검색", "선택자 찾기", "selector"], "Elements 패널에서"),
  s("delete-el", "선택 요소 삭제", keys("Delete"), ["delete element", "요소 지우기", "팝업 지우기"], "Elements 패널에서 요소를 고른 상태로", "가리는 팝업·쿠키 배너를 잠깐 치우고 볼 때 유용"),
  s("value-10", "CSS 숫자 10씩 바꾸기", keys("shift+↑"), ["값 증가", "숫자 조절", "px 올리기"], "Styles에서 숫자 값을 고른 상태로. [[↑]] [[↓]]는 1씩, [[alt+↑]] [[alt+↓]]는 0.1씩"),
  s("console-el", "고른 요소를 콘솔에서 쓰기", keys("Esc"), ["$0", "콘솔", "drawer", "선택 요소"], "Esc로 아래에 콘솔을 열고 $0을 치면 방금 고른 요소"),

  // Sources · 디버깅
  s("search-all", "모든 파일에서 검색", keys("meta+alt+F", "ctrl+shift+F"), ["search all", "전체 검색", "소스 검색"]),
  s("goto-symbol", "함수로 바로 이동", keys("mod+shift+O"), ["go to symbol", "함수 찾기", "메서드"], "Sources에서 파일을 연 상태로"),
  s("goto-line", "줄 번호로 이동", keys("ctrl+G"), ["go to line", "줄 이동"], "Sources에서 파일을 연 상태로 (Mac도 Control)"),
  s("breakpoint", "중단점 켜기/끄기", keys("mod+B"), ["breakpoint", "브레이크포인트", "중단점"], "Sources에서 커서가 있는 줄에"),
  s("resume", "일시정지 · 계속 실행", keys("F8"), ["pause", "resume", "계속", "debugger"]),
  s("step-over", "다음 줄 실행 (Step over)", keys("F10"), ["step over", "한 줄씩", "디버깅"]),
  s("step-into", "함수 안으로 (Step into)", keys("F11"), ["step into", "안으로", "디버깅"]),
  s("step-out", "함수 밖으로 (Step out)", keys("shift+F11"), ["step out", "밖으로", "디버깅"]),

  // 콘솔 · 패널
  s("console-multi", "콘솔에서 줄바꿈", keys("shift+Enter"), ["multiline", "여러 줄", "줄바꿈"], "Enter는 바로 실행됨"),
  s("console-focus", "콘솔로 포커스", keys("ctrl+`"), ["focus console", "콘솔 이동"], "Mac도 Control"),
  s("record", "녹화 시작/정지 (Network·Performance)", keys("mod+E"), ["record", "녹화", "네트워크 기록", "performance"]),
  s("panel-next", "다음 패널로", keys("mod+]"), ["next panel", "탭 이동"], "[[mod+[]]는 이전 패널"),
  s("dock", "도킹 위치 바꾸기", keys("mod+shift+D"), ["dock", "위치", "아래로", "오른쪽으로"]),
  s("settings", "개발자 도구 설정", keys("F1"), ["settings", "설정", "preferences"]),
];
