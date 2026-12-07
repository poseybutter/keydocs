import type { ShortcutItem } from "../types/item";
import { keys } from "../lib/keys";

const s = (id: string, title: string, k: ShortcutItem["keys"], keywords: string[], note?: string, tip?: string): ShortcutItem => ({
  kind: "shortcut",
  verified: true,
  category: "powerpoint",
  id: `powerpoint-${id}`,
  title,
  keys: k,
  keywords,
  note,
  tip,
});

// Microsoft 365 기준. Mac은 PowerPoint for Mac 기본 키
// Mac 키를 확실히 모르는 건 Windows 키만 (Mac 칸은 "—")
const winOnly = (spec: string): ShortcutItem["keys"] => ({ mac: [], win: keys(spec).win });

export const powerpoint: ShortcutItem[] = [
  s("new-slide", "새 슬라이드", keys("mod+shift+N", "ctrl+M"), ["new slide", "슬라이드 추가"]),
  s("dup", "복제", keys("mod+D"), ["duplicate", "복사", "슬라이드 복제"], "도형이나 슬라이드를 고른 상태로 누르기"),
  s("show", "처음부터 슬라이드 쇼", keys("mod+shift+Enter", "F5"), ["slide show", "발표", "쇼 시작", "프레젠테이션"]),
  s("show-here", "현재 슬라이드부터 쇼", keys("meta+Enter", "shift+F5"), ["from current slide", "발표", "이어서"]),
  s("show-end", "슬라이드 쇼 끝내기", keys("Esc"), ["end show", "발표 종료", "나가기"]),
  s("black", "쇼 중에 화면 검게", keys("B"), ["black screen", "검은 화면", "블랙"], "한 번 더 누르면 돌아옴"),
  s("white", "쇼 중에 화면 하얗게", keys("W"), ["white screen", "흰 화면"], "한 번 더 누르면 돌아옴"),
  s("group", "그룹", keys("mod+alt+G", "ctrl+G"), ["group", "묶기"]),
  s("ungroup", "그룹 해제", keys("mod+alt+shift+G", "ctrl+shift+G"), ["ungroup", "그룹 풀기"]),
  s("front", "맨 앞으로 가져오기", keys("mod+shift+]"), ["bring to front", "순서", "위로"]),
  s("back", "맨 뒤로 보내기", keys("mod+shift+["), ["send to back", "순서", "아래로"]),
  s("copy-fmt", "서식 복사", keys("mod+shift+C"), ["copy format", "서식 복사", "스타일 복사"]),
  s("paste-fmt", "서식 붙여넣기", keys("mod+shift+V"), ["paste format", "서식 붙여넣기"]),
  s("bigger", "글자 크게", keys("mod+shift+."), ["font size", "크기 키우기", "글씨 크게"]),
  s("smaller", "글자 작게", keys("mod+shift+,"), ["font size", "크기 줄이기", "글씨 작게"]),
  s("center", "가운데 정렬", keys("mod+E"), ["align center", "정렬"]),
  s("ratio", "비율 유지하며 크기 조절", keys("shift"), ["keep ratio", "비율 고정", "정비율"], "누른 채로 모서리 끌기"),
  s("drag-copy", "끌어서 복제", keys("alt", "ctrl"), ["drag copy", "복사", "드래그 복제"], "누른 채로 도형 끌기"),
  s("left", "왼쪽 정렬", keys("mod+L"), ["align left", "정렬"]),
  s("right", "오른쪽 정렬", keys("mod+R"), ["align right", "정렬"]),
  s("link", "하이퍼링크", keys("mod+K"), ["hyperlink", "링크"]),
  s("straight", "수평·수직으로만 이동", keys("shift"), ["straight", "일직선", "수평 이동", "수직 이동"], "누른 채로 도형 끌기"),
  s("rotate15", "15도씩 회전", keys("shift"), ["rotate", "회전", "각도"], "누른 채로 회전 핸들 끌기"),
  s("from-center", "가운데 기준으로 크기 조절", keys("alt", "ctrl"), ["resize from center", "중심", "가운데 기준"], "누른 채로 모서리 끌기. [[shift]]까지 누르면 비율도 유지"),
  { ...s("nudge", "조금씩 움직이기", winOnly("ctrl+→"), ["nudge", "미세 이동", "1픽셀"], "방향키 4개 다 가능. Mac 키는 확인 필요"), verified: false },
  s("guides", "안내선 보기", keys("meta+alt+ctrl+G", "alt+F9"), ["guides", "가이드", "안내선"]),
  s("goto-slide", "쇼 중에 원하는 슬라이드로", keys("Enter"), ["go to slide", "슬라이드 이동", "번호"], "슬라이드 번호를 누른 다음 [[Enter]]"),
  s("presenter", "발표자 보기로 쇼 시작", keys("alt+Enter", "alt+F5"), ["presenter view", "발표자 도구", "슬라이드 노트"]),
  s("pen", "쇼 중에 펜으로 그리기", keys("mod+P"), ["pen", "필기", "그리기"], "[[mod+A]]로 다시 화살표"),
  s("laser", "쇼 중에 레이저 포인터", keys("mod+L"), ["laser pointer", "포인터"]),
];
