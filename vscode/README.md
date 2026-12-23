# keydocs

한국어로 찾아서 바로 넣는 프론트엔드 옵션 · 스니펫

웹에서 보기: [keydocs.netlify.app](https://keydocs.netlify.app) · English: see **English** at the bottom

## 검색해서 넣기

**Ctrl+Alt+/** (Mac **⌘⌥/**) → 검색 → Enter

- `자동재생`, `간격`, `말줄임`처럼 한국어 검색
- 옵션은 `loop: false,`처럼 기본값까지, 메서드는 괄호 안에 커서
- 명령 팔레트 `keydocs: 검색해서 넣기`도 같음

![자동재생 검색 결과 목록](media/screenshots/editor-quickpick.png)

## 사이드바

왼쪽 Activity Bar의 keydocs 아이콘

- 지금 파일 · 커서 위치에 맞는 항목 먼저
- 줄 클릭: 편집기에 넣기 / 오른쪽 화살표: 설명 / 별: 즐겨찾기

| 커서 위치에 맞는 옵션 | 한국어 검색 |
|---|---|
| ![커서가 Swiper autoplay 객체 안일 때 사이드바](media/screenshots/sidebar-cursor.png) | ![자동재생 검색 결과](media/screenshots/sidebar-search.png) |
| **펼친 설명 · 팁** | **스니펫 코드** |
| ![centerInsufficientSlides 설명 · 팁](media/screenshots/sidebar-detail.png) | ![말줄임 믹스인 코드](media/screenshots/sidebar-snippet.png) |

## 뼈대 코드

`sw` · `gs` · `ln` · `mx` 입력 → 뼈대 목록. 넣으면 옵션 객체 안에서 바로 옵션 목록

`sw-init` `sw-nav` `sw-import` `sw-html` · `gs-to` `gs-from` `gs-fromto` `gs-tl` `gs-st` `gs-import` · `ln-init` `ln-gsap` `ln-import` · `mx-blind` `mx-ellipsis` `mx-hover` `mx-focus`

## 옵션 자동완성

Swiper · GSAP · Lenis 옵션 객체 안에서 그 자리 옵션만 한국어 설명과 같이 추천. 이름에 마우스를 올리면 설명 · 기본값 · 공식 문서

```js
new Swiper(".x", { autoplay: { │ } })     // delay, pauseOnMouseEnter …
gsap.to(".box", { scrollTrigger: { │ } }) // start, end, scrub …
```

![autoplay 객체 안 옵션 목록 · 설명](media/screenshots/editor-completion.png)

## AI 코드 검사

옛 문법 · 설치 버전에 없는 옵션 · 오타 · 정지 버튼 없는 자동재생(접근성)에 밑줄. **Ctrl+.** 으로 바로 고치기

```js
TweenMax.to(el, 1, { ease: Power2.easeOut }) // → gsap.to, "power2.out"
$(".a").bind("click", fn)                    // → .on()
```

끄기: 설정 `keydocs.lint.enable`

### 설정 (`keydocs.json`)

프로젝트 기준 버전 · 규칙 끄기를 프로젝트 폴더의 `keydocs.json`에 (편집기에서 자동완성). CLI · Claude Code 플러그인도 같은 파일을 읽음

```json
{
  "baseline": { "swiper": "11", "jquery": "1.12" },
  "rules": { "typo": "off" }
}
```

- `baseline`: 버전을 못 찾은 파일은 이 버전으로 검사 (`node_modules`에서 찾은 버전이 우선)
- `rules`: `off` · `info` · `warning`. 규칙 이름은 밑줄 설명 끝 `[규칙]`
- 개인 기본값은 설정 `keydocs.baseline` (라이브러리마다, Swiper는 드롭다운) · `keydocs.rules`. `keydocs.json`이 있으면 그쪽이 우선
- Swiper 6~14 공식 타입 내장: `node_modules`가 없어도 그 버전에 없는 옵션에 밑줄

![TweenMax 옛 문법 밑줄 · 설명](media/screenshots/editor-lint.png)

## AI 규칙 파일

명령 팔레트 `keydocs: AI 규칙 파일 만들기`

- `AGENTS.md`: 프로젝트 라이브러리 버전 · 쓰면 안 되는 옛 문법
- `CLAUDE.md`: 맨 위 `@AGENTS.md` 한 줄
- 직접 쓴 내용은 그대로

## 담긴 내용

Swiper 14 · GSAP 3 · Lenis 1 · jQuery 3.7 · React 19 · Sass · Emmet, 단축키(VS Code · Cursor · Figma · DevTools · Excel · PowerPoint · Word · 한글)

<img src="media/screenshots/sidebar-keys.png" alt="에디터 단축키 (Mac 키)" width="500">

숨은 모드 하나 있음. 검색창에서 찾아보기

---

<details>
<summary><b>English</b></summary>

Search front-end library options and snippets, then insert them in one step. Web version: [keydocs.netlify.app](https://keydocs.netlify.app)

#### Search and insert

**Ctrl+Alt+/** (Mac **⌘⌥/**) → search → Enter

- Options come with default values (`loop: false,`); methods put the cursor inside the parentheses
- Also in the Command Palette: `keydocs: 검색해서 넣기`

#### Sidebar

keydocs icon in the Activity Bar

- Items for the current file and cursor position first
- Click a row to insert / arrow to expand / star to save

#### Skeletons

Type `sw` · `gs` · `ln` · `mx` for starter code. The option list opens right inside the options object.

#### Option completion

Suggestions inside Swiper · GSAP · Lenis option objects, with hover docs.

#### AI code check

Underlines old syntax, options newer than your installed version, and typos. Quick fix with **Ctrl+.** Turn off with `keydocs.lint.enable`.

Set a project baseline version or turn rules off with `keydocs.json` in the project folder (autocompletes in the editor), or `keydocs.baseline` · `keydocs.rules` in settings. Official Swiper 6–14 option types are built in, so unknown options are caught without `node_modules`. `keydocs.json` wins.

```json
{ "baseline": { "swiper": "11" }, "rules": { "typo": "off" } }
```

#### AI rules file

Command Palette `keydocs: AI 규칙 파일 만들기` writes library versions and deprecated syntax to `AGENTS.md`, and adds `@AGENTS.md` to `CLAUDE.md`.

#### Included

Swiper 14 · GSAP 3 · Lenis 1 · jQuery 3.7 · React 19 · Sass · Emmet, plus shortcuts for VS Code · Cursor · Figma · DevTools · Office · Hangul.

Item descriptions are in Korean.

There is one hidden mode. Try finding it in the search box.

</details>
