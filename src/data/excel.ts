import type { ShortcutItem } from "../types/item";
import { keys } from "../lib/keys";

const s = (id: string, title: string, k: ShortcutItem["keys"], keywords: string[], note?: string, tip?: string): ShortcutItem => ({
  kind: "shortcut",
  verified: true,
  category: "excel",
  id: `excel-${id}`,
  title,
  keys: k,
  keywords,
  note,
  tip,
});

// Microsoft 365 기준. Mac은 Excel for Mac 기본 키
// Mac 키를 확실히 모르는 건 Windows 키만 (Mac 칸은 "—")
const winOnly = (spec: string): ShortcutItem["keys"] => ({ mac: [], win: keys(spec).win });

export const excel: ShortcutItem[] = [
  s("edit", "셀 편집", keys("ctrl+U", "F2"), ["edit cell", "셀 수정", "편집 모드"], "Mac도 [[mac:F2]] 가능 (키보드 설정에 따라 fn을 같이 눌러야 함)"),
  s("newline", "셀 안에서 줄바꿈", keys("ctrl+alt+Enter", "alt+Enter"), ["line break", "new line", "개행", "엔터", "셀 줄바꿈"], "Mac은 [[mac:alt+Return]]도 가능"),
  s("today", "오늘 날짜 넣기", keys("ctrl+;"), ["today", "date", "날짜", "현재 날짜"]),
  s("now", "지금 시각 넣기", keys("meta+;", "ctrl+shift+;"), ["time", "now", "시간", "현재 시간"]),
  s("format", "셀 서식", keys("mod+1"), ["format cells", "서식", "표시 형식"]),
  s("filter", "필터 켜기/끄기", keys("mod+shift+F", "ctrl+shift+L"), ["filter", "autofilter", "자동 필터", "거르기"], "Mac은 [[mac:ctrl+shift+L]]도 가능"),
  s("table", "표 만들기", keys("mod+T", "ctrl+T"), ["table", "표 서식", "테이블"], "Mac은 [[mac:ctrl+T]]도 가능"),
  s("autosum", "자동 합계", keys("meta+shift+T", "alt+="), ["autosum", "sum", "합계", "더하기"]),
  s("ref", "절대/상대 참조 바꾸기", keys("meta+T", "F4"), ["absolute reference", "$", "참조 고정", "달러"], "수식을 고치는 중에 누르기. Mac도 [[mac:F4]] 가능"),
  s("show-formula", "수식 보기 전환", keys("ctrl+`"), ["show formulas", "수식 표시"]),
  s("jump", "데이터 끝으로 이동", keys("mod+↓"), ["ctrl arrow", "끝으로", "마지막 행", "jump"], "방향키 4개 다 가능"),
  s("select-end", "데이터 끝까지 선택", keys("mod+shift+↓"), ["select to end", "범위 선택", "끝까지"], "방향키 4개 다 가능"),
  s("select-row", "행 전체 선택", keys("shift+Space"), ["select row", "줄 선택"]),
  s("select-col", "열 전체 선택", keys("ctrl+Space"), ["select column", "칸 선택"], "Mac은 입력 소스 전환 단축키랑 겹칠 수 있음"),
  s("insert", "행/열 삽입", keys("mod+shift+="), ["insert row", "insert column", "행 추가", "열 추가"], "행이나 열을 선택한 상태로 누르기"),
  s("delete", "행/열 삭제", keys("mod+-"), ["delete row", "delete column", "행 삭제", "열 삭제"]),
  s("fill-down", "위 셀로 아래 채우기", keys("mod+D"), ["fill down", "복사", "채우기"]),
  s("fill-right", "왼쪽 셀로 오른쪽 채우기", keys("mod+R"), ["fill right", "채우기"]),
  s("sheet-next", "다음 시트", keys("alt+→", "ctrl+PageDown"), ["next sheet", "시트 이동", "탭 이동"]),
  s("sheet-prev", "이전 시트", keys("alt+←", "ctrl+PageUp"), ["previous sheet", "시트 이동", "탭 이동"]),
  s("find", "찾기", keys("mod+F"), ["find", "검색"]),
  s("replace", "찾아 바꾸기", keys("ctrl+H"), ["replace", "바꾸기", "치환"]),
  s("link", "하이퍼링크", keys("mod+K"), ["hyperlink", "링크"]),
  s("fill-all", "선택한 셀에 한 번에 입력", keys("mod+Enter", "ctrl+Enter"), ["fill selection", "동시 입력", "여러 셀 입력", "일괄 입력"], "범위를 잡고 값을 친 뒤 누르기. Mac은 [[mac:ctrl+Enter]]도 가능"),
  { ...s("flash-fill", "빠른 채우기", winOnly("ctrl+E"), ["flash fill", "자동 채우기", "패턴 채우기"], "Mac 키는 확인 필요", "이름·전화번호 쪼개기처럼 옆 열에 예시 한두 개만 쓰고 누르면 나머지를 채움"), verified: false },
  s("paste-special", "선택하여 붙여넣기", keys("meta+ctrl+V", "ctrl+alt+V"), ["paste special", "값만 붙여넣기", "값 붙여넣기", "서식 없이"]),
  s("repeat", "마지막 작업 반복", keys("meta+Y", "F4"), ["repeat", "반복", "다시 실행"], "수식을 고치는 중에는 [[win:F4]]가 참조 바꾸기로 동작"),
  s("goto", "이동", keys("ctrl+G", "F5"), ["go to", "셀 이동", "이동 옵션"], "Windows는 [[win:ctrl+G]]도 가능"),
  s("visible", "화면에 보이는 셀만 선택", keys("meta+shift+Z", "alt+;"), ["visible cells", "숨긴 행 빼고", "필터 복사", "보이는 셀"], undefined, "필터·숨기기 한 표를 복사할 때 먼저 누르면 숨은 행이 같이 안 딸려옴"),
  s("dropdown", "드롭다운 목록 열기", keys("alt+↓"), ["dropdown", "목록", "필터 열기", "유효성 목록"], "필터 머리글이나 목록이 있는 셀에서"),
  s("hide-row", "행 숨기기", keys("ctrl+9"), ["hide row", "줄 숨기기"]),
  s("hide-col", "열 숨기기", keys("ctrl+0"), ["hide column", "칸 숨기기"]),
  s("group", "그룹(개요) 묶기", keys("meta+shift+K", "alt+shift+→"), ["group", "개요", "접기", "outline"]),
  s("ungroup", "그룹(개요) 풀기", keys("meta+shift+J", "alt+shift+←"), ["ungroup", "개요 해제"]),
  s("new-sheet", "새 시트", keys("shift+F11"), ["new sheet", "시트 추가", "insert sheet"]),
  s("fx", "함수 삽입", keys("shift+F3"), ["insert function", "fx", "함수 마법사"]),
  s("note", "메모 넣기/고치기", keys("shift+F2"), ["note", "comment", "메모", "주석"]),
  s("pct", "백분율 서식", keys("ctrl+shift+5"), ["percent", "%", "퍼센트"]),
  s("comma", "천 단위 쉼표 서식", keys("ctrl+shift+1"), ["number format", "comma", "쉼표", "콤마", "숫자 서식"], "소수점 둘째 자리까지 표시"),
  s("border", "바깥쪽 테두리", keys("meta+alt+0", "ctrl+shift+7"), ["border", "테두리", "외곽선"]),
];
