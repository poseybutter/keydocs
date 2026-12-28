# keydocs

**Front-end code checks and a cheat sheet, inside your editor.**

[한국어 안내](#한국어-안내)

keydocs underlines outdated APIs, options your library version doesn't have, and auto-playing motion with no way to pause it. It also lets you search Swiper, GSAP, Lenis, jQuery, React and Sass options and insert them without leaving the file.

> **Language:** English and Korean. keydocs follows your VS Code display language; to choose one yourself, set `keydocs.language`. Pickers and reference item descriptions are currently in **Korean** only.

![Code check results in the editor and the Problems panel](media/screenshots/en-problems.png)

## Features

### Code check

```js
TweenMax.to(el, 1, { ease: Power2.easeOut }) // → gsap.to, "power2.out"
$(".a").bind("click", fn)                    // → .on()
```

| Finds | Examples |
|---|---|
| Outdated or removed APIs | jQuery `.bind()`, `$.isArray()`, GSAP `TweenMax`, Sass `@import`, React `ReactDOM.render` |
| Options missing from your version | Checked against installed type definitions; official Swiper 6–14 types are built in, so `node_modules` is not required |
| Likely typos | `sslidesPerView` |
| Motion without a pause control | Swiper, Slick, bxSlider autoplay, endless GSAP tweens, `<video autoplay>` ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)) |

Flagged code is tinted as well as underlined, so it stands out while you scroll. Findings are based on official migration guides, type definitions and documentation. Quick fixes are available with **Ctrl+.** (Mac **⌘.**) where a safe replacement exists.

| Accessibility check with a link to the rule | One-key quick fix |
|---|---|
| ![Hover explaining that an autoplaying slider has no pause control](media/screenshots/en-hover.png) | ![Quick fix replacing bind with on](media/screenshots/en-quickfix.png) |

### Search and insert

Press **Ctrl+Alt+/** (Mac **⌘⌥/**), type, press Enter. Options are inserted with their default values (`loop: false,`); methods leave the cursor inside the parentheses.

### Option completion and hover

Inside Swiper, GSAP, Lenis option objects, only the options valid at that position are suggested.

```js
new Swiper(".x", { autoplay: { │ } })     // delay, pauseOnMouseEnter …
gsap.to(".box", { scrollTrigger: { │ } }) // start, end, scrub …
```

### Sidebar

Open the keydocs icon in the Activity Bar. Items for the current file and cursor position come first. Click a row to insert it, use the arrow to expand it, and use the star to keep it.

### Starter snippets

Type a prefix to get a skeleton, then pick options right inside it.

| Library | Prefixes |
|---|---|
| Swiper | `sw-init` `sw-nav` `sw-import` `sw-html` |
| GSAP | `gs-to` `gs-from` `gs-fromto` `gs-tl` `gs-st` `gs-import` |
| Lenis | `ln-init` `ln-gsap` `ln-import` |

### AI rules file

**keydocs: Create AI Rules File** writes your project's library versions and the syntax to avoid into `AGENTS.md`, and adds `@AGENTS.md` to `CLAUDE.md`. Anything you wrote yourself is kept.

## Configuration

Add `keydocs.json` to the project folder (autocompleted in the editor). The keydocs CLI and Claude Code plugin read the same file.

```json
{
  "baseline": { "swiper": "11", "jquery": "1.12" },
  "rules": { "typo": "off" }
}
```

| Setting | Default | Description |
|---|---|---|
| `keydocs.language` | `auto` | `en` or `ko` for messages, hover and sidebar |
| `keydocs.lint.enable` | `true` | Turn the code check on or off |
| `keydocs.highlight` | `true` | Tint flagged code (yellow: warning, blue: info) |
| `keydocs.baseline.<library>` | auto | Version to check against when none is detected |
| `keydocs.rules` | `{}` | `off`, `info`, `warning` per rule |

A version found in `node_modules` takes precedence over `baseline`. `keydocs.json` takes precedence over editor settings.

## Supported

Swiper 14, GSAP 3, Lenis 1, jQuery 3.7, React 19, Sass, Emmet references, plus shortcuts for VS Code, Cursor, Figma, Chrome DevTools, Office, Hangul. Search accepts English keywords.

## Privacy

No telemetry and no network requests. Files are read, never executed, so the extension also works in Restricted Mode.

## Links

[Web app](https://keydocs.netlify.app), [Source](https://github.com/poseybutter/keydocs), [Report a false positive or wrong data](https://github.com/poseybutter/keydocs/issues), MIT License

---

## 한국어 안내

**에디터 안의 프론트엔드 코드 검사 + 치트시트**

삭제 · 사용 중단된 API, 지금 버전에 없는 옵션, 멈출 수 없는 자동 움직임에 밑줄을 표시. Swiper · GSAP · Lenis · jQuery · React · Sass 옵션은 파일을 벗어나지 않고 검색해서 바로 입력

![코드 검사 결과: 밑줄과 문제 목록](media/screenshots/ko-problems.png)

### 코드 검사

```js
TweenMax.to(el, 1, { ease: Power2.easeOut }) // → gsap.to, "power2.out"
$(".a").bind("click", fn)                    // → .on()
```

| 검사 항목 | 예 |
|---|---|
| 삭제 · 사용 중단 · 옛 문법 | jQuery `.bind()` · `$.isArray()`, GSAP `TweenMax`, Sass `@import`, React `ReactDOM.render` |
| 지금 버전에 없는 옵션 | 설치된 타입 정의 기준. Swiper 6~14 공식 타입을 내장해 `node_modules` 없이도 검사 |
| 오타 의심 | `slidesPerVeiw` |
| 정지 수단 없는 자동 움직임 | Swiper · Slick · bxSlider 자동재생, 무한 반복 GSAP, `<video autoplay>` (KWCAG 정지 기능 제공 · WCAG 2.2.2) |

- 지적한 글자는 밑줄 + 배경색 (노랑: 경고, 파랑: 정보)
- 근거는 공식 마이그레이션 가이드 · 타입 정의 · 문서. 근거가 없으면 표시하지 않음
- 바꿀 글자가 확실한 항목은 **Ctrl+.** (Mac **⌘.**)으로 수정
- 검사 대상: JavaScript · TypeScript · JSX · HTML · Vue · Svelte · SCSS. JSP · PHP 파일은 keydocs CLI · Claude Code 플러그인에서 검사

![자동재생 정지 버튼 누락 설명](media/screenshots/ko-hover.png)

### 검색해서 넣기

**Ctrl+Alt+/** (Mac **⌘⌥/**) → 검색 → Enter

- `자동재생`, `간격`, `말줄임`처럼 한국어로 검색
- 옵션은 `loop: false,`처럼 기본값까지 입력, 메서드는 괄호 안에 커서
- 명령 팔레트: `keydocs: 검색해서 넣기`

![자동재생 검색 결과 목록](media/screenshots/editor-quickpick.png)

### 옵션 자동완성 · Hover

Swiper · GSAP · Lenis 옵션 객체 안에서 그 위치에 쓸 수 있는 옵션만 추천. 이름에 마우스를 올리면 설명 · 기본값 · 공식 문서 링크

![autoplay 객체 안 옵션 목록과 설명](media/screenshots/editor-completion.png)

### 사이드바

Activity Bar의 keydocs 아이콘

- 지금 파일 · 커서 위치에 맞는 항목을 먼저 표시
- 줄 클릭: 편집기에 입력 / 화살표: 설명 펼치기 / 별: 즐겨찾기
- 에디터 단축키는 Mac · Windows 전환

![커서가 Swiper autoplay 객체 안일 때의 사이드바](media/screenshots/sidebar-cursor.png)

### 뼈대 코드

접두어를 입력하면 시작 코드를 넣고, 옵션 객체 안에서 바로 옵션 목록 표시

| 라이브러리 | 접두어 |
|---|---|
| Swiper | `sw-init` `sw-nav` `sw-import` `sw-html` |
| GSAP | `gs-to` `gs-from` `gs-fromto` `gs-tl` `gs-st` `gs-import` |
| Lenis | `ln-init` `ln-gsap` `ln-import` |

### AI 규칙 파일

명령 `keydocs: AI 규칙 파일 만들기`

- `AGENTS.md`: 프로젝트의 라이브러리 버전과 쓰지 말아야 할 옛 문법 (Cursor · Copilot · Codex용)
- `CLAUDE.md`: 맨 위에 `@AGENTS.md` 한 줄 추가
- 직접 작성한 내용은 유지

### 설정

프로젝트 폴더의 `keydocs.json`에 기준 버전과 규칙 지정 (편집기에서 자동완성). keydocs CLI · Claude Code 플러그인과 같은 파일

```json
{
  "baseline": { "swiper": "11", "jquery": "1.12" },
  "rules": { "typo": "off" }
}
```

| 설정 | 기본값 | 설명 |
|---|---|---|
| `keydocs.language` | `auto` | 진단 · Hover · 사이드바 언어 (`ko` · `en`). `auto`는 VS Code 표시 언어 |
| `keydocs.lint.enable` | `true` | 코드 검사 켜기 · 끄기 |
| `keydocs.highlight` | `true` | 지적한 글자 배경색 |
| `keydocs.baseline.<라이브러리>` | 자동 | 버전을 찾지 못했을 때의 기준 버전 |
| `keydocs.rules` | `{}` | 규칙별 `off` · `info` · `warning`. 규칙 이름은 메시지 끝에 표시 |

`node_modules`에서 찾은 버전은 `baseline`보다 우선, `keydocs.json`은 편집기 설정보다 우선

### 지원 범위

Swiper 14 · GSAP 3 · Lenis 1 · jQuery 3.7 · React 19 · Sass · Emmet, 단축키는 VS Code · Cursor · Figma · Chrome DevTools · Excel · PowerPoint · Word · 한글

### 개인정보

수집 · 전송하는 데이터 없음, 네트워크 요청 없음. 파일은 읽기만 하고 실행하지 않아 제한 모드에서도 동작

숨은 모드 하나 있음. 검색창에서 찾아보기
