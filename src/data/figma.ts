import type { ShortcutItem } from "../types/item";
import { keys } from "../lib/keys";

const s = (id: string, title: string, k: ShortcutItem["keys"], keywords: string[], note?: string, tip?: string): ShortcutItem => ({
  kind: "shortcut",
  verified: true,
  category: "figma",
  id: `figma-${id}`,
  title,
  keys: k,
  keywords,
  note,
  tip,
});

export const figma: ShortcutItem[] = [
  s("measure", "요소 간 간격 보기", keys("alt"), ["measure", "간격", "거리", "spacing", "마진"], "누른 채로 다른 요소에 마우스 올리기"),
  s("dev-mode", "Dev Mode 전환", keys("shift+D"), ["dev mode", "개발 모드", "inspect", "코드 보기"]),
  s("copy-png", "PNG로 복사", keys("mod+shift+C"), ["copy as png", "이미지 복사", "캡처"]),
  s("fit-all", "전체 화면에 맞추기", keys("shift+1"), ["zoom to fit", "전체 보기"]),
  s("fit-sel", "선택한 것 확대", keys("shift+2"), ["zoom to selection", "확대"]),
  s("zoom-100", "100%로 보기", keys("shift+0"), ["actual size", "원본 크기"]),
  s("autolayout", "오토 레이아웃 추가", keys("shift+A"), ["auto layout", "flex", "오토레이아웃"]),
  s("autolayout-rm", "오토 레이아웃 제거", keys("alt+shift+A"), ["remove auto layout", "오토레이아웃 해제"]),
  s("frame-sel", "선택 요소 프레임으로 감싸기", keys("mod+alt+G"), ["frame selection", "감싸기", "wrap"]),
  s("group", "그룹", keys("mod+G"), ["group", "묶기"]),
  s("ungroup", "그룹 해제", keys("mod+shift+G"), ["ungroup", "그룹 풀기"]),
  s("component", "컴포넌트 만들기", keys("mod+alt+K"), ["create component", "컴포넌트"]),
  s("detach", "인스턴스 분리", keys("mod+alt+B"), ["detach instance", "디태치", "인스턴스 해제"]),
  s("copy-props", "속성 복사", keys("mod+alt+C"), ["copy properties", "스타일 복사"]),
  s("paste-props", "속성 붙여넣기", keys("mod+alt+V"), ["paste properties", "스타일 붙여넣기"]),
  s("align-h", "가로 가운데 정렬", keys("alt+H"), ["align horizontal center", "가운데 정렬"]),
  s("align-v", "세로 가운데 정렬", keys("alt+V"), ["align vertical center", "가운데 정렬"]),
  s("hide", "숨기기/보이기", keys("mod+shift+H"), ["hide", "show", "숨김"]),
  s("lock", "잠금/해제", keys("mod+shift+L"), ["lock", "잠금"]),
  s("frame", "프레임 도구", keys("F"), ["frame", "artboard", "대지"], "A도 같은 기능"),
  s("text", "텍스트 도구", keys("T"), ["text", "글자"]),

  // 도구
  s("move", "이동 도구", keys("V"), ["move", "선택", "화살표 도구"]),
  s("hand", "화면 끌어서 이동", keys("Space"), ["hand", "손", "패닝", "pan"], "누른 채로 드래그"),
  s("rect", "사각형 도구", keys("R"), ["rectangle", "네모", "박스"]),
  s("ellipse", "원 도구", keys("O"), ["ellipse", "동그라미", "원"]),
  s("line", "선 도구", keys("L"), ["line", "선"]),
  s("arrow-tool", "화살표 도구", keys("shift+L"), ["arrow", "화살표 선"]),
  s("pen", "펜 도구", keys("P"), ["pen", "벡터", "path"]),
  s("pencil", "연필 도구", keys("shift+P"), ["pencil", "자유 곡선"]),
  s("slice", "슬라이스 도구", keys("S"), ["slice", "내보내기 영역", "export"]),
  s("comment", "코멘트 남기기", keys("C"), ["comment", "댓글", "피드백"]),
  s("eyedropper", "스포이드 (색 뽑기)", keys("I"), ["eyedropper", "색 추출", "color picker"]),
  s("image", "이미지 넣기", keys("mod+shift+K"), ["place image", "이미지 삽입", "사진"]),

  // 선택 · 레이어
  s("deep-select", "그룹 안쪽 요소 바로 선택", keys("mod"), ["deep select", "안쪽 선택", "그룹 무시"], "누른 채로 클릭", "시안에서 텍스트 하나만 재고 싶을 때 그룹을 여러 번 더블클릭할 필요 없음"),
  s("select-child", "자식 레이어 선택", keys("Enter"), ["select children", "하위 선택", "안으로"]),
  s("select-parent", "부모 레이어 선택", keys("shift+Enter"), ["select parent", "상위 선택", "밖으로"]),
  s("next-layer", "다음 레이어 선택", keys("Tab"), ["next layer", "형제 선택"], "[[shift+Tab]]은 이전 레이어"),
  s("rename", "레이어 이름 바꾸기", keys("mod+R"), ["rename", "이름 변경"]),
  s("duplicate", "복제", keys("mod+D"), ["duplicate", "복사", "복제"]),
  s("forward", "한 칸 앞으로", keys("mod+]"), ["bring forward", "앞으로", "순서"]),
  s("backward", "한 칸 뒤로", keys("mod+["), ["send backward", "뒤로", "순서"]),
  s("mask", "마스크 만들기", keys("mod+alt+M"), ["mask", "마스크", "자르기"]),
  s("flip-h", "가로 뒤집기", keys("shift+H"), ["flip horizontal", "좌우 반전"]),
  s("flip-v", "세로 뒤집기", keys("shift+V"), ["flip vertical", "상하 반전"]),

  // 정렬
  s("align-left", "왼쪽 정렬", keys("alt+A"), ["align left", "정렬"]),
  s("align-right", "오른쪽 정렬", keys("alt+D"), ["align right", "정렬"]),
  s("align-top", "위쪽 정렬", keys("alt+W"), ["align top", "정렬"]),
  s("align-bottom", "아래쪽 정렬", keys("alt+S"), ["align bottom", "정렬"]),
  s("tidy", "간격 균등하게 (Tidy up)", keys("ctrl+alt+T"), ["tidy up", "균등 배치", "간격 맞추기", "distribute"]),

  // 텍스트
  s("bold", "굵게", keys("mod+B"), ["bold", "볼드"]),
  s("italic", "기울임", keys("mod+I"), ["italic", "이탤릭"]),
  s("underline", "밑줄", keys("mod+U"), ["underline", "밑줄"]),

  // 보기 · 탐색
  s("layers-panel", "레이어 패널 보기", keys("alt+1"), ["layers", "레이어 목록"]),
  s("assets-panel", "에셋 패널 보기", keys("alt+2"), ["assets", "컴포넌트 목록", "라이브러리"]),
  s("hide-ui", "UI 숨기기 (캔버스만 보기)", keys("mod+\\"), ["hide ui", "패널 숨기기", "전체 화면"]),
  s("rulers", "눈금자 보기", keys("shift+R"), ["rulers", "룰러", "자"]),
  s("outline", "아웃라인 모드", keys("mod+Y"), ["outline", "윤곽선", "와이어프레임"], undefined, "겹친 요소나 투명한 레이어 위치를 볼 때 유용"),
  s("find", "찾기 (레이어·텍스트)", keys("mod+F"), ["find", "검색", "텍스트 찾기"]),
  s("next-frame", "다음 프레임으로", keys("N"), ["next frame", "다음 화면"], "[[shift+N]]은 이전 프레임"),
  s("present", "프로토타입 보기", keys("mod+alt+Enter"), ["present", "prototype", "프레젠테이션", "재생"]),
];
