# keydocs

타입 검사와 빌드를 통과했지만 화면에서 깨지는 프론트엔드 코드 검사. 공식 문서 · 공식 타입 근거로만 알림

설치 전 상태에서도 `package.json`의 버전으로 검사하며, 결과마다 파일 · 줄 · 공식 문서 링크와 종료 코드 제공

대상: React · Next.js · Tailwind CSS · jQuery · Swiper · GSAP · Lenis · Sass. npm 없는 JSP · PHP · CDN 프로젝트도 `<script src>` 주소와 라이브러리 파일 맨 위 주석으로 버전을 찾음

## 사용

```bash
npx keydocs check            # 지금 폴더 검사
npx keydocs check src --json # JSON (에이전트 · CI용)
npx keydocs config           # 찾은 버전과 keydocs.json 비교 (--write로 반영)
npx keydocs init             # AGENTS.md에 프로젝트 버전 · 쓰지 말 문법 (Cursor · Copilot · Codex용)
```

Node 18 이상

## 검사 항목

| 규칙 | 예 |
|---|---|
| 삭제된 기능 | Tailwind 4 `bg-opacity-50` · React 19 `defaultProps` · Next.js 16 `params.id` · jQuery 3 `.removeAttr("checked")` · Swiper `loopedSlides` |
| 아직 동작하는 옛 문법 (`--deprecated`) | `.bind()` · GSAP `TweenMax` · Sass `@import` |
| 그 버전에 없는 옵션 (`version` · `unknown-option`) | Swiper 8 페이지에 `loopAddBlankSlides` (Swiper 11부터). Swiper 6~14 공식 타입 내장 |
| 오타 (`typo`) | `sslidesPerView` → `slidesPerView` |
| 기준보다 낮은 버전 (`version-behind`) | `keydocs.json`에 기준을 정했을 때 |
| 정지 버튼 없는 자동 움직임 (`a11y-motion-stop`) | Swiper · Slick · bxSlider 자동재생 · GSAP 무한 반복 · 롤링 · 배경 영상 (KWCAG 정지 기능 제공 · WCAG 2.2.2). JSP `include`한 파일의 버튼은 인정 |

- 페이지마다 그 페이지가 불러오는 버전으로 검사 (같은 프로젝트에 버전이 섞여 있어도)
- 복사해 넣은 외부 라이브러리(파일 이름 · 머리말 주석) · 라이브러리 예제 페이지는 건너뜀
- 메시지는 한국어

## 옵션

| 옵션 | 내용 |
|---|---|
| `--json` · `--format text\|json\|github` | 출력 형식. `github`는 PR 화면 해당 줄에 경고 표시 |
| `--all` | 터미널 출력에서 같은 내용 10곳 이상도 묶지 않고 전부 |
| `--changed` | git에서 바뀐 파일만 (커밋 안 한 것) |
| `--base origin/main` | 기준 브랜치와 갈라진 뒤 바뀐 파일만 (PR · CI) |
| `--deprecated` | 아직 동작하는 옛 문법 · 기준보다 낮은 버전도 표시 (기본은 개수만) |
| `--fail-on warning\|info\|none` | 실패 기준 (기본 warning) |

종료 코드: 0 통과 · 1 실패 기준에 걸림 · 2 사용법 · 설정 오류

## GitHub Actions

```yaml
name: keydocs
on: pull_request
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0 # --base 비교용
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - run: npx keydocs check --base origin/${{ github.base_ref }} --format github
```

## 설정 (`keydocs.json`)

프로젝트 폴더에 두면 검사하는 파일 폴더에서 위로 올라가며 가장 가까운 파일 하나를 읽음

```json
{
  "baseline": { "swiper": "11", "jquery": "1.12" },
  "rules": { "version-behind": "off", "typo": "warning" }
}
```

- `baseline`: 프로젝트 기준 버전. 이보다 낮은 버전을 불러오면 알림, 버전을 못 찾은 파일은 이 버전으로 검사
- `rules`: 규칙 끄기 `off` · 세기 `info` · `warning`. 규칙 이름은 결과 끝 `[규칙]`

## AI 에이전트

- **Claude Code**: 플러그인 `/plugin install keydocs --marketplace poseybutter/keydocs` → 세션 시작 때 프로젝트 버전을 알려 주고, 파일을 고칠 때마다 고친 줄만 검사
- **직접 훅으로**: `keydocs hook`(PostToolUse, stdin JSON) · `keydocs session`(SessionStart)
- **Cursor · Copilot · Codex**: `npx keydocs init` → `AGENTS.md`

웹 · VS Code 확장: https://keydocs.netlify.app
