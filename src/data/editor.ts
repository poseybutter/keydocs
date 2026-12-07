import type { ShortcutItem } from "../types/item";
import { keys } from "../lib/keys";

// IntelliJ 전용 항목은 기본 키맵 키로 적고, VS Code 키맵 키는 overrides.intellij로 덮어써요.
// VS Code 키맵 키는 JetBrains intellij-community의 VSCode.xml / VSCode OSX.xml 기준 (안 적은 건 기본 키맵과 같은 키)
const IJ_BOTH: ShortcutItem["tools"] = ["intellij", "intellij-default"];
const vsk = (k: ShortcutItem["keys"], note?: string): ShortcutItem["overrides"] => ({ intellij: { keys: k, note } });
const NO_KEY = vsk({ mac: [], win: [] }, "VS Code 키맵에는 키 없음. Find Action에서 이름으로 실행");

/**
 * IntelliJ 기본 키맵 키. 여기 없는 공통 단축키는 기본 키맵 탭에서 안 보여요 (VS Code 키가 안 맞아서).
 * 기본 키가 없거나(에디터 분할 등) 키로 못 나타내는 것(Ctrl 두 번 누르고 화살표 = 커서 추가)은 일부러 뺐어요
 */
const IJ: Record<string, { keys: ShortcutItem["keys"]; note?: string }> = {
  "quick-open": { keys: keys("mod+shift+O", "ctrl+shift+N"), note: "Go to File" },
  "find-all": { keys: keys("mod+shift+F") },
  "move-line": { keys: keys("alt+shift+↓"), note: "↑로 바꾸면 위로 이동" },
  "dup-line": { keys: keys("mod+D") },
  "del-line": { keys: keys("meta+Backspace", "ctrl+Y") },
  "next-match": { keys: keys("ctrl+G", "alt+J") },
  "all-match": { keys: keys("ctrl+meta+G", "ctrl+alt+shift+J") },
  comment: { keys: keys("mod+/") },
  "block-comment": { keys: keys("mod+alt+/", "ctrl+shift+/") },
  format: { keys: keys("mod+alt+L"), note: "Reformat Code" },
  definition: { keys: keys("mod+B"), note: "Go to Declaration" },
  rename: { keys: keys("shift+F6") },
  "goto-line": { keys: keys("meta+L", "ctrl+G") },
  symbol: { keys: keys("mod+F12"), note: "File Structure" },
  terminal: { keys: keys("alt+F12") },
  sidebar: { keys: keys("meta+1", "alt+1"), note: "Project 창 열기/닫기" },
  "close-tab": { keys: keys("meta+W", "ctrl+F4") },
  "reopen-tab": { keys: keys("mod+shift+T") },
  "expand-sel": { keys: keys("alt+↑", "ctrl+W"), note: "누를 때마다 넓어짐. 줄이기는 [[alt+↓|ctrl+shift+W]]" },
  "new-line-below": { keys: keys("shift+Enter"), note: "위에 새 줄은 [[mod+alt+Enter]]" },
  fold: { keys: keys("mod+-"), note: "[[mod+=]]는 펼치기" },
  "cursor-undo": { keys: keys("ctrl+shift+G", "alt+shift+J"), note: "다음 같은 단어 선택으로 너무 많이 골랐을 때 마지막 것만 빼기" },
  "alt-click": { keys: keys("alt+shift"), note: "누른 채로 클릭" },
  "box-select": { keys: keys("alt"), note: "누른 채로 드래그" },
  "del-word": { keys: keys("alt+Backspace", "ctrl+Backspace") },
  suggest: { keys: keys("ctrl+Space"), note: "Mac도 Control" },
  "param-hint": { keys: keys("mod+P") },
  find: { keys: keys("mod+F") },
  replace: { keys: keys("mod+R") },
  "replace-all-files": { keys: keys("mod+shift+R") },
  "workspace-symbol": { keys: keys("meta+alt+O", "ctrl+alt+shift+N"), note: "Go to Symbol" },
  references: { keys: keys("alt+F7"), note: "Find Usages" },
  peek: { keys: keys("alt+Space", "ctrl+shift+I"), note: "Quick Definition" },
  "nav-back": { keys: keys("meta+[", "ctrl+alt+←"), note: "앞으로는 [[meta+]|ctrl+alt+→]]" },
  "next-error": { keys: keys("F2"), note: "이전 오류는 [[shift+F2]]" },
  problems: { keys: keys("meta+6", "alt+6"), note: "Problems 창" },
  scm: { keys: keys("meta+0", "alt+0"), note: "Commit 창" },
  settings: { keys: keys("meta+,", "ctrl+alt+S") },
  "tab-switch": { keys: keys("ctrl+Tab"), note: "Switcher. Mac도 Control" },
};

type Opt = Partial<Pick<ShortcutItem, "note" | "tip" | "tools" | "overrides">>;
const s = (id: string, title: string, k: ShortcutItem["keys"], keywords: string[], opt: Opt = {}): ShortcutItem => {
  const ij = IJ[id];
  return {
    kind: "shortcut",
    verified: true,
    category: "editor",
    id: `editor-${id}`,
    title,
    keys: k,
    keywords,
    ...opt,
    ...(ij && { overrides: { ...opt.overrides, "intellij-default": ij } }),
  };
};


export const editor: ShortcutItem[] = [
  // ── 공통 (VS Code 키맵) ──────────────────────────
  s("palette", "명령 팔레트", keys("mod+shift+P"), ["command palette", "커맨드", "명령어"], {
    overrides: { intellij: { note: "IntelliJ에선 Find Action이 열림" } },
  }),
  s("quick-open", "파일 빠르게 열기", keys("mod+P"), ["quick open", "파일 찾기", "go to file"]),
  s("find-all", "전체 파일에서 검색", keys("mod+shift+F"), ["find in files", "전역 검색", "global search"]),
  s("move-line", "줄 위/아래로 이동", keys("alt+↓"), ["move line", "줄 옮기기", "라인 이동"], {
    note: "↑ 로 바꾸면 위로 이동",
  }),
  s("dup-line", "줄 복제", keys("shift+alt+↓"), ["duplicate", "copy line", "줄 복사", "라인 복사"]),
  s("del-line", "줄 삭제", keys("mod+shift+K"), ["delete line", "라인 삭제"]),
  s("next-match", "다음 같은 단어 선택", keys("mod+D"), ["multi cursor", "멀티 커서", "add selection", "다중 선택"]),
  s("all-match", "같은 단어 전부 선택", keys("mod+shift+L"), ["select all occurrences", "멀티 커서", "한번에 수정"]),
  s("cursor-below", "아래 줄에 커서 추가", keys("mod+alt+↓", "ctrl+alt+↓"), ["multi cursor", "멀티 커서", "column"]),
  s("comment", "주석 토글", keys("mod+/"), ["comment", "주석", "line comment"]),
  s("block-comment", "블록 주석", keys("shift+alt+A"), ["block comment", "여러 줄 주석"]),
  s("format", "문서 정렬", keys("shift+alt+F"), ["format", "prettier", "자동 정렬", "코드 정렬", "들여쓰기"]),
  s("definition", "정의로 이동", keys("F12"), ["go to definition", "선언으로 이동"]),
  s("rename", "이름 한번에 바꾸기", keys("F2"), ["rename symbol", "리네임", "변수명 변경"]),
  s("quick-fix", "빠른 수정", keys("mod+."), ["quick fix", "자동 수정", "import 추가"]),
  s("goto-line", "줄 번호로 이동", keys("ctrl+G"), ["go to line", "라인 이동"]),
  s("symbol", "파일 안 심볼로 이동", keys("mod+shift+O"), ["symbol", "함수 찾기", "outline"]),
  s("terminal", "터미널 열기/닫기", keys("ctrl+`"), ["terminal", "터미널", "콘솔"]),
  s("sidebar", "사이드바 숨기기", keys("mod+B"), ["sidebar", "탐색기", "explorer"]),
  s("split", "에디터 분할", keys("mod+\\"), ["split editor", "화면 분할"]),
  s("close-tab", "탭 닫기", keys("mod+W"), ["close", "탭 닫기"]),
  s("reopen-tab", "닫은 탭 다시 열기", keys("mod+shift+T"), ["reopen", "되살리기"]),
  s("word-wrap", "자동 줄바꿈 토글", keys("alt+Z"), ["word wrap", "줄바꿈", "긴 줄"]),
  s("expand-sel", "선택 영역 넓히기", keys("ctrl+shift+meta+→", "shift+alt+→"), ["expand selection", "태그 선택", "smart select"], {
    note: "태그 안쪽 → 태그 전체 → 부모 순으로 넓어짐",
  }),


  // 편집
  s("new-line-below", "아래에 새 줄 (커서 위치 상관없이)", keys("mod+Enter"), ["insert line below", "새 줄", "줄 추가"], {
    note: "[[mod+shift+Enter]]는 위에 새 줄",
  }),
  s("indent", "들여쓰기 · 내어쓰기", keys("mod+]"), ["indent", "outdent", "들여쓰기", "탭"], { note: "[[mod+[]]는 내어쓰기" }),
  s("bracket", "짝 괄호로 이동", keys("mod+shift+\\"), ["bracket", "괄호", "짝", "matching"]),
  s("fold", "코드 접기", keys("mod+alt+[", "ctrl+shift+["), ["fold", "접기", "collapse"], { note: "] 로 바꾸면 펼치기" }),
  s("select-line", "줄 선택", keys("mod+L"), ["select line", "줄 선택", "한 줄"], {
    tools: ["vscode", "intellij"],
    note: "누를 때마다 다음 줄까지 늘어남",
  }),
  s("cursor-undo", "커서 위치 되돌리기", keys("mod+U"), ["cursor undo", "멀티 커서 취소", "되돌리기"], {
    note: "[[mod+D]]로 너무 많이 골랐을 때 마지막 것만 빼기",
  }),
  s("alt-click", "원하는 곳에 커서 추가", keys("alt"), ["alt click", "멀티 커서", "여러 곳 수정"], { note: "누른 채로 클릭" }),
  s("box-select", "세로로 박스 선택", keys("shift+alt"), ["column selection", "박스 선택", "세로 선택", "블록 선택"], {
    note: "누른 채로 드래그",
    tip: "여러 줄 앞에 같은 클래스나 따옴표를 한 번에 붙일 때 유용",
  }),
  s("del-word", "단어 단위로 지우기", keys("alt+Backspace", "ctrl+Backspace"), ["delete word", "단어 삭제"]),
  s("suggest", "자동완성 목록 열기", keys("ctrl+Space"), ["trigger suggest", "자동완성", "intellisense"], { note: "Mac도 Control" }),
  s("param-hint", "매개변수 힌트 보기", keys("mod+shift+Space"), ["parameter hints", "인자", "파라미터"]),

  // 찾기 · 바꾸기
  s("find", "파일 안에서 찾기", keys("mod+F"), ["find", "찾기", "검색"]),
  s("replace", "파일 안에서 바꾸기", keys("mod+alt+F", "ctrl+H"), ["replace", "바꾸기", "치환"]),
  s("replace-all-files", "전체 파일에서 바꾸기", keys("mod+shift+H"), ["replace in files", "전체 치환", "일괄 변경"]),
  s("workspace-symbol", "프로젝트 전체 심볼로 이동", keys("mod+T"), ["workspace symbol", "함수 찾기", "클래스 찾기"]),

  // 코드 탐색
  s("references", "이 함수를 쓰는 곳 찾기", keys("shift+F12"), ["find references", "참조", "사용처", "usages"]),
  s("peek", "정의 미리보기 (이동 안 하고)", keys("alt+F12"), ["peek definition", "엿보기", "미리보기"]),
  s("nav-back", "이전 위치로 돌아가기", keys("ctrl+-", "alt+←"), ["go back", "뒤로", "이전 위치"], {
    note: "정의로 이동([[F12]])했다가 원래 자리로 돌아올 때. 앞으로는 [[ctrl+shift+-|alt+→]]",
  }),
  s("next-error", "다음 오류·경고로", keys("F8"), ["next problem", "다음 에러", "오류"]),
  s("problems", "문제(Problems) 패널", keys("mod+shift+M"), ["problems", "오류 목록", "에러 목록"]),

  // 화면 · 패널
  s("panel", "아래 패널 열기/닫기", keys("mod+J"), ["panel", "패널", "터미널 영역"]),
  s("new-terminal", "새 터미널", keys("ctrl+shift+`"), ["new terminal", "터미널 추가"], { note: "Mac도 Control" }),
  s("explorer", "탐색기로 포커스", keys("mod+shift+E"), ["explorer", "파일 트리", "탐색기"]),
  s("scm", "소스 제어(Git) 패널", keys("ctrl+shift+G"), ["source control", "git", "깃", "커밋"], { note: "Mac도 Control" }),
  s("extensions", "확장 프로그램 패널", keys("mod+shift+X"), ["extensions", "확장", "플러그인"]),
  s("settings", "설정 열기", keys("mod+,"), ["settings", "설정", "preferences"]),
  s("md-preview", "마크다운 미리보기", keys("mod+shift+V"), ["markdown preview", "md", "미리보기", "readme"]),
  s("tab-switch", "최근 탭 오가기", keys("ctrl+Tab"), ["switch tab", "탭 이동", "최근 파일"], { note: "Mac도 Control. 누른 채로 [[Tab]]을 여러 번" }),
  s("group-focus", "분할한 에디터로 포커스", keys("mod+1"), ["editor group", "분할 이동", "왼쪽 화면"], { note: "2, 3으로 바꾸면 두 번째·세 번째" }),
  s("zoom", "화면 확대", keys("mod+="), ["zoom in", "확대", "글자 크게"], { note: "[[mod+-]]는 축소" }),

  // ── Cursor 전용 ─────────────────────────────────
  s("cursor-inline", "AI 인라인 편집", keys("mod+K"), ["cursor", "ai", "inline edit", "코드 수정 요청"], {
    tools: ["cursor"],
    note: "VS Code에선 [[mod+K]]가 연속 단축키 시작 키라 동작이 다름",
  }),
  s("cursor-chat", "AI 채팅 열기", keys("mod+L"), ["cursor", "ai", "chat", "질문"], { tools: ["cursor"] }),
  s("cursor-agent", "에이전트 열기", keys("mod+I"), ["cursor", "ai", "agent", "composer"], { tools: ["cursor"] }),
  s("cursor-tab", "AI 자동완성 수락", keys("Tab"), ["cursor", "tab", "자동완성", "suggestion"], { tools: ["cursor"] }),

  s("cursor-terminal", "터미널에서 AI로 명령어 만들기", keys("mod+K"), ["cursor", "ai", "terminal", "명령어 생성"], {
    tools: ["cursor"],
    note: "터미널에 포커스가 있을 때 누르기",
  }),

  // ── IntelliJ 전용 ───────────────────────────────
  s("ij-everywhere", "어디서나 검색", keys("shift+shift"), ["search everywhere", "전체 검색", "쉬프트 두번"], {
    tools: IJ_BOTH,
    note: "[[shift]]를 빠르게 두 번",
  }),
  s("ij-action", "액션 찾기 (Find Action)", keys("mod+shift+A", "ctrl+shift+A"), ["find action", "명령 찾기"], {
    tools: IJ_BOTH,
    overrides: vsk(keys("mod+shift+P"), "Mac은 [[mac:meta+shift+A]]도 가능"),
  }),
  s("ij-generate", "코드 생성 (Getter/Setter/생성자)", keys("mod+N", "alt+Insert"), ["generate", "getter", "setter", "constructor", "롬복"], {
    tools: IJ_BOTH,
    overrides: vsk(keys("ctrl+Enter", "alt+Insert")),
  }),
  s("ij-refactor", "리팩터링 메뉴", keys("ctrl+T", "ctrl+alt+shift+T"), ["refactor this", "리팩토링"], {
    tools: IJ_BOTH,
    overrides: vsk(keys("ctrl+shift+R")),
  }),
  s("ij-recent", "최근 파일", keys("mod+E", "ctrl+E"), ["recent files", "최근 연 파일"], {
    tools: IJ_BOTH,
  }),
  s("ij-imports", "import 정리", keys("ctrl+alt+O"), ["optimize imports", "안 쓰는 import"], {
    tools: IJ_BOTH,
    overrides: vsk(keys("alt+shift+O")),
  }),
  s("ij-intention", "빠른 수정·제안 (Show Intention)", keys("alt+Enter"), ["intention", "quick fix", "import 추가", "알트 엔터"], {
    tools: IJ_BOTH,
    overrides: vsk(keys("mod+."), "Mac은 [[mac:alt+Enter]]도 가능"),
    tip: "빨간 줄이 보이면 일단 이것부터 누르기. import 추가, 타입 변환 같은 걸 대부분 제안해 줌",
  }),
  s("ij-recent-loc", "최근 수정한 위치", keys("mod+shift+E", "ctrl+shift+E"), ["recent locations", "최근 위치", "방금 고친 곳"], {
    tools: IJ_BOTH,
    overrides: NO_KEY,
  }),
  s("ij-class", "클래스로 이동", keys("mod+O", "ctrl+N"), ["go to class", "클래스 찾기"], { tools: IJ_BOTH, overrides: NO_KEY }),
  s("ij-extract-var", "변수로 추출", keys("mod+alt+V", "ctrl+alt+V"), ["extract variable", "변수 추출", "리팩토링"], { tools: IJ_BOTH }),
  s("ij-extract-method", "메서드로 추출", keys("mod+alt+M", "ctrl+alt+M"), ["extract method", "함수 추출", "리팩토링"], { tools: IJ_BOTH }),
  s("ij-surround", "감싸기 (if · try 등)", keys("mod+alt+T", "ctrl+alt+T"), ["surround with", "감싸기", "try catch"], {
    tools: IJ_BOTH,
    overrides: vsk(keys("mod+alt+T", "ctrl+alt+T"), "Mac VS Code 키맵은 [[mac:meta+alt+T]]가 '다른 탭 모두 닫기'와 겹침. 안 되면 Find Action에서 Surround With"),
  }),
  s("ij-live", "라이브 템플릿 넣기", keys("mod+J", "ctrl+J"), ["live template", "템플릿", "스니펫"], { tools: IJ_BOTH, overrides: NO_KEY }),
  s("ij-run", "실행", keys("ctrl+R", "shift+F10"), ["run", "실행"], { tools: IJ_BOTH, overrides: vsk(keys("ctrl+F5")) }),
  s("ij-debug", "디버그 실행", keys("ctrl+D", "shift+F9"), ["debug", "디버그"], { tools: IJ_BOTH, overrides: vsk(keys("F5")) }),
];
