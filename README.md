# keydocs: Shortcut & Cheat Sheet Search

> 타입 검사와 빌드를 통과했지만 화면에서 깨지는 프론트엔드 코드를 찾는 검사 도구. 단축키 · 옵션 · 스니펫 검색 포함

## 개요

| 구분 | 내용 |
|---|---|
| 코드 검사 | 삭제된 기능 · 버전에 없는 옵션 · 정지 수단 없는 자동 움직임 (Claude Code · CLI · VS Code · IntelliJ) |
| 단축키 | VS Code · Cursor · IntelliJ(VS Code 키맵 / 기본 키맵), Figma, Chrome DevTools, Excel, PowerPoint, Word, 한글 |
| 옵션 · 문법 | Swiper, GSAP, Lenis, JavaScript, jQuery, React, SCSS |
| 스니펫 | Emmet, Swiper · GSAP · Lenis 뼈대 코드 |
| 배포 | 웹(Netlify) + Chrome 확장 프로그램 팝업(MV3) + VS Code · Cursor 확장 + Claude Code 플러그인 |

## 주요 기능

- **통합 검색**: 띄어쓰기 무시, 한글·영어·줄임말 검색, 자동완성
- **키로 찾기**: 단축키를 직접 눌러서 검색 (차례로 누르는 키는 첫 키만 눌러도 검색)
- **Mac · Windows 같이 보기**: 한 줄에 두 OS 키를 나란히 표시
- **즐겨찾기**: 줄 앞 별 버튼. 브라우저(localStorage)에 저장
- **한국어 · 영어**: 웹은 브라우저 언어, VS Code는 표시 언어 또는 `keydocs.language` 설정 (업무 툴 단축키는 한국어만)
- **공식 문서 바로가기**: Swiper · GSAP · jQuery · React는 항목 페이지·위치(#앵커)까지 연결

## 코드 검사

| 코드 | 결과 |
|---|---|
| Tailwind CSS 4에서 `bg-black bg-opacity-50` | 투명도 미적용 |
| React 19에서 `Card.defaultProps = { size: 16 }` | `size`가 `undefined` |
| Next.js 16에서 `<Image quality={90}>` | 이미지 요청 400 |
| jQuery 3에서 `.removeAttr("checked")` | 체크가 풀리지 않음 |

- TypeScript가 이미 표시하는 오류와 아직 동작하는 옛 문법은 기본으로 제외
- npm 없는 JSP · PHP · CDN 프로젝트는 `<script src>`와 라이브러리 파일로 버전 확인
- 공개 저장소 16곳(파일 1만여 개)의 알림 수를 커밋마다 비교해 불필요한 알림 방지 (`npm run bench:repos`)

## Claude Code 플러그인 (AI 코드 검수)

```
/plugin install keydocs --marketplace poseybutter/keydocs
```

- 에이전트가 파일을 고칠 때마다 고친 줄만 검사하고, 깨지는 코드를 공식 문서 링크와 함께 에이전트에게 전달
- `/keydocs:review`: git에서 바뀐 파일 일괄 점검 (레거시 프로젝트 점검 포함)
- 세션 시작 때 프로젝트 라이브러리 버전을 에이전트에게 전달
- 프로젝트 기준 버전 · 규칙은 `keydocs.json`으로 변경
- 사용법: [`claude-plugin/README.md`](claude-plugin/README.md)

## CLI (터미널 · CI)

npm 배포 전이라 지금은 저장소를 받아서 실행

```bash
npm install
npm run build:cli
npm run check -- <검사할 경로>
```

- 같은 검사를 VS Code 없이. 옵션 · CI 설정: [`npm/README.md`](npm/README.md) (배포 후에는 `npx keydocs check`)

## VS Code · Cursor 확장

- 코드 검사: 밑줄 + 배경색, 빠른 수정(Ctrl+.)
- 에디터에서 **Ctrl+Alt+/** (Mac ⌘⌥/) → 검색 → Enter로 옵션·스니펫 입력
- 웹과 같은 데이터·검색 사용 (`vscode/`가 `src/`를 그대로 번들)
- 사용법: [`vscode/README.md`](vscode/README.md)

## 기술 스택

| 항목 | 내용 |
|---|---|
| UI | React 19, TypeScript 7 (strict) |
| 빌드 | Vite 8 (`base: "./"`, 상대 경로) |
| 스타일 | SCSS 모듈 시스템(`@use`), 디자인 토큰 |
| 폰트 | Pretendard (웹: dynamic subset / 확장 프로그램: static subset) |
| 테스트 | Vitest + jsdom |
| 런타임 | Node 22 |

## 실행

```bash
npm install
npm run dev        # http://localhost:5173 (포트 고정, 사용 중이면 에러)
npx vitest run     # 테스트 1회 (npm test는 watch 모드)
npm run build      # dist/ 생성
npm run build:ext  # 확장 프로그램 zip → release/keydocs-<버전>.zip
npm run build:data # 데이터 JSON → generated/keydocs.json
npm run check:links # 공식 문서 링크·#앵커 검사 (버전 올린 뒤)
npm run check:versions # 라이브러리 새 메이저 버전 확인
npm run build:vscode   # VS Code 확장 빌드 → vscode/dist/
npm run package:vscode # VS Code 확장 패키지 → vscode/keydocs-vscode-<버전>.vsix
npm run bench      # AI 코드 90개 검사 결과를 정답표와 비교
```

## 폴더 구조

```
src/
├── types/item.ts        Item = ShortcutItem | SnippetItem | OptionItem
├── data/                카테고리별 파일 하나
│   ├── categories.ts    카테고리 목록 (type: shortcut | option | snippet)
│   └── index.ts         새 파일 등록 위치
├── lib/
│   ├── keys.ts          keys() 헬퍼, 키 캡처, 비교, 화면용 라벨
│   ├── resolve.ts       툴 · IntelliJ 키맵별 키 선택
│   ├── i18n.ts          화면 문구 ko/en
│   ├── search.ts        점수 기반 검색 + 자동완성
│   ├── richtext.ts      메모 속 코드 이름 · [[키]] 구분
│   ├── snippet.ts       스니펫 자리 표시자 빼기 (화면 · 복사용)
│   ├── version.ts       버전 범위 · 비교
│   └── storage.ts       localStorage 래퍼
├── components/
├── sidebar/             VS Code 사이드바 화면
└── styles/              _tokens / _mixins / 컴포넌트별 파셜
vscode/                  VS Code · Cursor 확장 (npm workspace)
├── src/extension.ts     검색창(QuickPick) · 입력 · 자동완성 · Hover 등록
├── src/pick.ts          검색 결과 → 목록 한 줄, 파일 종류별 정렬
├── src/insert.ts        옵션 → 입력할 코드 규칙
├── src/context.ts       커서가 어느 옵션 객체 안인지
├── src/options.ts       옵션 표 · 커서 위치 옵션 (공용)
├── src/complete.ts      옵션 → 넣을 코드 · 자동완성 · Hover 글
├── src/lint.ts          코드 검사 (옛 문법 · 버전 · 타입 · 오타)
├── src/a11y.ts          정지 수단 없는 자동 움직임
├── src/diagnostics.ts   밑줄 · 배경색 · 빠른 수정
└── src/cli.ts           keydocs check · hook · session · init
```

## 데이터 추가

### 단축키

```ts
s("dup-line", "줄 복제", keys("shift+alt+↓"), ["duplicate", "줄 복사"]);
s("ij-generate", "코드 생성", keys("mod+N", "alt+Insert"), ["generate"]); // OS별 키
s("table", "표 만들기", win("ctrl+N, T"), ["table"]);                    // 차례로 누르는 키
```

| 표기 | 의미 |
|---|---|
| `mod` | Mac ⌘ / Windows Ctrl |
| 두 번째 인자 | Windows 키 (OS마다 다를 때) |
| `, ` (쉼표 + 공백) | 차례로 누르는 키 (화면: Ctrl N 다음 T) |
| `mac: []` | 키 없음 (화면: —) |
| `overrides` | 툴마다 다른 키 |

### 메모(note) · 팁(tip)

| 표기 | 화면 |
|---|---|
| `[[shift+F2]]` | 키캡 (Mac · Windows 같은 키) |
| `[[mod+alt+Enter]]` | Mac ⌘⌥Enter / Windows Ctrl+Alt+Enter |
| `[[alt+↓\|ctrl+shift+W]]` | OS별로 다른 키 |
| `[[mac:fn+→]]` `[[win:F5]]` | 한쪽 OS만 |
| `` `lerp` `` | 코드 서체 (자동으로 안 잡히는 이름만) |

### 작성 원칙

- 문구는 명사형 마무리: "복사 완료", "Mac도 F2 가능"
- `keywords`는 한글 검색어를 넉넉하게 (검색 품질에 가장 큰 영향)
- 불확실한 키·옵션은 `note`에 "확인 필요" 표시 + `verified: false`

## 확인 필요 데이터

- `hangul.ts`: Mac 키는 한/글 2014 for Mac 도움말 기준 (최신 Mac판과 다를 수 있음). 개체 속성 Mac 키 없음
- `excel.ts`: 빠른 채우기 Mac 키 (공식 문서에 없음)
- `powerpoint.ts`: 조금씩 움직이기 (Windows 키도 공식 문서에 없음)

## 배포

- **웹**: GitHub `main` push → Netlify 자동 배포 (`netlify.toml`)
- **확장 프로그램**: `npm run build:ext` → `release/*.zip`을 Chrome 웹스토어에 업로드
- **VS Code · Cursor 확장**: `npm run package:vscode` → `.vsix`를 VS Code Marketplace · Open VSX에 업로드
- **CLI**: `npm run build:npm` → `npm/`에서 `npm publish` (아직 배포 전)
- **Claude Code 플러그인**: `npm run build:plugin` → 커밋 · push (`plugin.json` 버전을 올려야 사용자에게 반영)

## 지원 범위

- 데이터(설명 · 옵션 · 기본값)는 각 라이브러리 최신 메이저 기준. jQuery만 3.7.1 기준, jQuery 4에서 삭제 · 변경된 것은 검사 규칙으로
- 검사는 옛 버전도 대응 (Swiper 6~14 공식 타입 내장 · 공식 마이그레이션 가이드 규칙)
- 매달 1일 자동 점검: 새 메이저 버전 · 공식 타입 옵션 비교 · 문서 링크 → 문제가 있으면 이슈
- 벤치마크: Haiku · Sonnet · Opus가 짠 코드 90개(`bench/fixtures`)를 사람이 검토한 정답표와 비교, push · PR마다 자동 (`npm run bench`)

## 기여 · 라이선스

- 이슈 · PR 환영, 공식 문서 근거 필수: [`CONTRIBUTING.md`](CONTRIBUTING.md)
- [MIT](LICENSE)
