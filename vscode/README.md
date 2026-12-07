# keydocs for VS Code

> 한국어로 검색해서 프론트엔드 라이브러리 옵션과 스니펫을 바로 넣기

`자동재생`, `간격`, `말줄임`처럼 한국어로 찾고 Enter 한 번으로 코드 입력. 옵션 이름을 외우거나 공식 문서를 뒤질 필요 없음

## 사용법

1. 파일을 열고 편집 영역에 커서 두기
2. **Ctrl+Alt+/** (Mac **⌘⌥/**) 또는 명령 팔레트(Ctrl+Shift+P)에서 `keydocs: 검색해서 넣기`
3. 한국어·영어로 검색 → 방향키로 고르고 Enter

띄어쓰기 무시(`자동 재생` = `자동재생`), 여러 단어는 모두 맞는 것만(`swiper 자동`)

## Enter를 누르면

| 고른 항목 | 동작 | 예 |
|---|---|---|
| 객체 옵션 | `이름: 기본값,` 입력, 기본값 선택 상태 | `loop: false,` |
| 중첩 옵션 | 바깥 객체까지 입력 | `autoplay: { delay: 3000, },` |
| 값이 정해진 옵션 | 선택 목록 (기본값이 맨 위) | `direction:` → `"horizontal"` / `"vertical"` |
| 메서드 · Hook | 괄호 안에 커서 | `gsap.to(│)`, `useState(│)` |
| 스니펫 | 코드 그대로 입력 (SCSS `$변수` 유지) | `@mixin ellipsis($lines: 1) { … }` |
| Emmet | 펼친 결과 입력 | `!` → HTML 기본 구조 |
| 문법 설명 · 묶음 항목 | 설명 알림 + 공식 문서 버튼 | `x · y · xPercent · yPercent` |
| 단축키 | 내 OS 키 알림 | `⌘⇧P` / `Ctrl+Shift+P` |

- 기본값을 모르는 옵션은 값을 지어내지 않고 빈칸
- 목록 아랫줄에 라이브러리 · 버전 · 값 형태 · 기본값 · 추가된 버전 표시

## 담긴 내용

| 구분 | 기준 버전 |
|---|---|
| Swiper | 14 |
| GSAP · ScrollTrigger | 3 |
| Lenis | 1 |
| jQuery | 3.7 |
| React | 19 |
| SCSS (Dart Sass) | 1 |
| Emmet | 에디터 내장 문법 |
| 단축키 | VS Code · Cursor, Figma, Chrome DevTools, Excel, PowerPoint, Word, 한글 |

## 지금 파일에 맞게 정렬

| 파일 | 먼저 보이는 것 |
|---|---|
| `.scss` · `.sass` · `.css` | SCSS |
| `.html` | Emmet |
| `.js` · `.ts` | Swiper · GSAP · Lenis · jQuery · React |
| `.jsx` · `.tsx` | React · GSAP · Swiper · Lenis |

- 이름이 정확히 맞는 결과는 라이브러리와 상관없이 맨 위
- 에디터 밖 프로그램(Figma · Excel 등) 단축키는 뒤쪽 (결과에서 빠지지는 않음)

## Cursor

- Cursor에서도 같은 단축키로 사용
- 단축키 항목은 Cursor 기준 키로 표시, Cursor 전용 단축키 포함

## 단축키 바꾸기

Ctrl+K Ctrl+S(바로 가기 키 설정) → `keydocs.search` 검색 → 원하는 키로 변경

기본 키 Ctrl+Alt+/는 Claude Code 확장의 Ctrl+Alt+K와 겹치지 않게 고른 키

## 알려진 한계

- 데이터 설명은 한국어만
- 라이브러리마다 위 기준 버전 하나만 담음 (예전 버전에서 이름이 바뀐 옵션은 반영 안 됨)
- 문법 설명형 항목(약 130개)은 입력 없이 설명만
