# keydocs

타입 검사와 빌드는 통과했지만 화면에서 깨지는 프론트엔드 코드를 찾는 도구

```bash
npx keydocs check
```

```
app/page.jsx:1:55  경고  Next.js 16.0에서 삭제: params · searchParams는 Promise. await 없이 읽으면 undefined
```

React, Next.js, Tailwind CSS, jQuery, Swiper, GSAP, Lenis, Sass 지원. Node 18 이상

## 명령어

| 명령어 | 내용 |
|---|---|
| `keydocs check [경로]` | 코드 검사 |
| `keydocs upgrade next@16` | 버전을 올리면 깨지는 곳 확인 |
| `keydocs config` | 프로젝트에서 찾은 버전을 `keydocs.json`에 저장 (`--write`) |
| `keydocs init` | 프로젝트 버전을 `AGENTS.md`에 저장 |

## check 옵션

| 옵션 | 내용 |
|---|---|
| `--fix` | 안전하게 바꿀 수 있는 코드 수정 |
| `--changed` | git에서 바뀐 파일만 |
| `--base origin/main` | 기준 브랜치와 비교해 바뀐 파일만 |
| `--deprecated` | 아직 동작하는 옛 문법도 표시 |
| `--all` | 같은 문제를 묶지 않고 모두 표시 |
| `--format github` | GitHub PR에 표시 |
| `--json` | JSON 출력 |
| `--fail-on warning\|info\|none` | 실패 기준. 기본값 `warning` |

종료 코드는 문제가 있으면 1, 사용법이나 설정이 잘못되면 2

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
          fetch-depth: 0
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - run: npx keydocs check --base origin/${{ github.base_ref }} --format github
```

## 설정

프로젝트 폴더의 `keydocs.json`

```json
{
  "baseline": { "swiper": "11", "jquery": "1.12" },
  "rules": { "typo": "off" }
}
```

- `baseline`: 버전을 찾지 못한 파일에 사용할 버전. 이보다 낮은 버전을 불러오는 페이지도 표시
- `rules`: 규칙별 `off`, `info`, `warning`

버전은 `node_modules`, `package.json`, 페이지의 `<script src>` 순서로 확인

## 관련 도구

- [Claude Code 플러그인](https://github.com/poseybutter/keydocs/tree/main/claude-plugin)
- [VS Code 확장](https://marketplace.visualstudio.com/items?itemName=poseybutter.keydocs-vscode)
