import type { ShortcutItem } from "../types/item";
import { keys } from "../lib/keys";

const s = (id: string, title: string, k: ShortcutItem["keys"], keywords: string[], note?: string, tip?: string): ShortcutItem => ({
  kind: "shortcut",
  verified: true,
  category: "hangul",
  id: `hangul-${id}`,
  title,
  keys: k,
  keywords,
  note,
  tip,
});

// Windows는 한컴오피스 한글 기준, Mac은 한/글 2014 for Mac 공식 도움말 "자주 사용하는 단축키" 기준
// (help.hancom.com/hoffice_mac/ko_kr/hwp/view/toolbar/shortcut(table).htm). 최신 Mac판은 다를 수 있어요
// Mac 키를 공식 문서에서 못 찾은 건 Windows 키만
const win = (spec: string): ShortcutItem["keys"] => ({ mac: [], win: keys(spec).win });

export const hangul: ShortcutItem[] = [
  s("char-shape", "글자 모양", keys("mod+L", "alt+L"), ["character shape", "글꼴", "폰트", "자간", "장평"]),
  s("para-shape", "문단 모양", keys("mod+T", "alt+T"), ["paragraph", "줄 간격", "들여쓰기", "여백"]),
  s("style", "스타일", keys("F6"), ["style", "개요"], "Mac은 키보드 설정에 따라 fn 같이 누르기"),
  s("copy-shape", "모양 복사", keys("alt+C"), ["copy format", "서식 복사", "스타일 복사"], "글자·문단 모양을 다른 곳에 그대로 입히기"),
  s("bigger", "글자 크게", keys("mod+shift+E", "alt+shift+E"), ["font size", "크기 키우기", "글씨 크게"]),
  s("smaller", "글자 작게", keys("mod+shift+R", "alt+shift+R"), ["font size", "크기 줄이기", "글씨 작게"]),
  s("bold", "진하게", keys("mod+B", "ctrl+B"), ["bold", "굵게"]),
  s("page-break", "쪽 나누기", keys("ctrl+Enter"), ["page break", "페이지 나누기", "다음 쪽"]),
  s("block", "블록 설정", keys("F3"), ["select", "선택", "영역"], "[[win:F3]]을 누르고 방향키로 늘리기. Mac은 키보드 설정에 따라 fn 같이 누르기"),
  s("cell-block", "표에서 셀 블록", keys("F5"), ["table cell", "셀 선택", "표"], "[[win:F5]]를 한 번 더 누르면 방향키로 범위를 늘릴 수 있음. Mac은 키보드 설정에 따라 fn 같이 누르기"),
  s("merge", "셀 합치기", keys("M"), ["merge cells", "병합", "셀 병합", "표"], "[[F5]]로 셀 블록을 잡은 상태에서 누르기"),
  s("split", "셀 나누기", keys("S"), ["split cell", "분할", "표"], "[[F5]]로 셀 블록을 잡은 상태에서 누르기"),
  s("find", "찾기", keys("mod+F", "ctrl+F"), ["find", "검색"]),
  s("replace", "찾아 바꾸기", keys("mod+shift+H", "ctrl+H"), ["replace", "바꾸기", "치환"]),
  s("save", "저장", keys("mod+S", "alt+S"), ["save"], "[[win:ctrl+S]]도 가능"),
  s("save-as", "다른 이름으로 저장", keys("mod+shift+S", "alt+V"), ["save as", "pdf 저장"]),
  s("open", "불러오기", keys("mod+O", "alt+O"), ["open", "파일 열기"]),
  s("print", "인쇄", keys("mod+P", "alt+P"), ["print", "프린트", "출력"]),
  s("spell", "맞춤법 검사", keys("F8"), ["spelling", "오타"], "Mac은 키보드 설정에 따라 fn 같이 누르기"),
  s("hanja", "한자로 바꾸기", keys("mod+F9", "F9"), ["hanja", "한자 변환"], "키보드의 한자 키도 가능. Mac은 키보드 설정에 따라 fn 같이 누르기"),
  s("symbols", "문자표", keys("mod+F10", "ctrl+F10"), ["symbol", "특수문자", "기호"], "Mac은 키보드 설정에 따라 fn 같이 누르기"),
  s("new", "새 문서", keys("mod+N", "alt+N"), ["new document", "새 파일"]),
  s("page-setup", "편집 용지", keys("F7"), ["page setup", "용지 설정", "여백", "가로 세로"], "Mac은 키보드 설정에 따라 fn 같이 누르기"),
  s("italic", "기울임", keys("mod+I", "ctrl+I"), ["italic", "이탤릭"]),
  s("underline", "밑줄", keys("mod+U", "ctrl+U"), ["underline"]),
  s("align-center", "가운데 정렬", keys("ctrl+shift+C"), ["align center", "정렬"]),
  s("align-left", "왼쪽 정렬", keys("ctrl+shift+L"), ["align left", "정렬"]),
  s("align-right", "오른쪽 정렬", keys("ctrl+shift+R"), ["align right", "정렬"]),
  s("align-justify", "양쪽 정렬", keys("ctrl+shift+M"), ["justify", "정렬"]),
  s("line-wider", "줄 간격 넓게", keys("ctrl+shift+W", "alt+shift+Z"), ["line spacing", "줄 간격", "행간"], "누를 때마다 조금씩"),
  s("line-narrower", "줄 간격 좁게", keys("ctrl+shift+Q", "alt+shift+A"), ["line spacing", "줄 간격", "행간"], "누를 때마다 조금씩"),
  s("spacing-narrow", "자간 좁게", keys("mod+shift+N", "alt+shift+N"), ["letter spacing", "자간"], "블록을 잡고 누르기. 한 줄 넘치는 글자 넣을 때 유용"),
  s("spacing-wide", "자간 넓게", keys("mod+shift+W", "alt+shift+W"), ["letter spacing", "자간"]),
  s("width-narrow", "장평 좁게", keys("mod+shift+J", "alt+shift+J"), ["width", "장평", "글자 폭"]),
  s("width-wide", "장평 넓게", keys("mod+shift+K", "alt+shift+K"), ["width", "장평", "글자 폭"]),
  s("row-add", "표 줄·칸 추가", keys("ctrl+I", "alt+Insert"), ["insert row", "insert column", "행 추가", "열 추가", "표"], "표 안에서 누르기"),
  s("row-del", "표 줄·칸 지우기", keys("ctrl+D", "alt+Delete"), ["delete row", "delete column", "행 삭제", "열 삭제", "표"], "표 안에서 누르기"),
  // 차례로 누르는 키: [[win:ctrl+N]]을 누르고 손을 뗀 다음 [[T]]
  s("table", "표 만들기", keys("ctrl+N, T"), ["table", "표 넣기", "테이블"], "[[win:ctrl+N]]을 누르고 손을 뗀 다음 [[T]]"),
  s("image", "그림 넣기", keys("ctrl+N, I"), ["image", "picture", "사진", "이미지"]),
  s("page-num", "쪽 번호 매기기", keys("ctrl+N, P"), ["page number", "페이지 번호", "쪽번호"]),
  s("header", "머리말/꼬리말", keys("ctrl+N, H"), ["header", "footer", "머리글", "바닥글", "꼬리말"]),
  s("footnote", "각주", keys("ctrl+N, N"), ["footnote", "주석"]),
  { ...s("object", "개체 속성", win("ctrl+N, K"), ["object properties", "고치기", "표 속성", "그림 속성"], "표·그림을 고른 상태에서 누르기. Mac 키는 확인 필요"), verified: false },
  s("page-view", "쪽 윤곽 보기", keys("ctrl+G, L"), ["page view", "쪽 윤곽", "인쇄 모양", "여백 보기"], "켜면 용지 모양 그대로 보임"),
];
