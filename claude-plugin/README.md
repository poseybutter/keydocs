# keydocs for Claude Code

AI가 짠 프론트엔드 코드 검수. 짜기 전에 프로젝트 버전을 알려 주고, 고칠 때마다 **고친 줄만** 검사해서 문제를 에이전트에게 돌려줌

## 설치

```
/plugin install keydocs --marketplace poseybutter/keydocs
```

Node 18 이상 필요

## 하는 일

- **버전 미리 알리기 (세션 시작 훅)**: 세션 시작 · /clear · 압축 때 "이 프로젝트는 Swiper 14.2 · jQuery 3.7.1"과 그 버전에서 쓰지 말 문법을 에이전트에게 전달 → 학습 시점 옛 버전(Swiper 11 등)을 CDN으로 끌어오는 걸 미리 막음. 페이지마다 버전이 다르면 "페이지마다 다름"으로 알림. 라이브러리를 못 찾으면 아무것도 안 넣음
- **자동 검수 (훅)**: Edit · Write 직후 고친 줄 검사 → 문제 있으면 에이전트가 바로 고침, 없으면 조용히 통과
- **`/keydocs:review [경로]`**: 여러 파일 한 번에 점검 (경로 없으면 git에서 바뀐 파일)

Cursor · Copilot · Codex에는 `npx keydocs init`(또는 플러그인의 `node scripts/keydocs.cjs init`)으로 같은 내용을 `AGENTS.md`에

## 잡는 것

| 종류 | 예 |
|---|---|
| 옛 문법 · 삭제된 API | `$.isArray()` · `$.proxy()` · GSAP `className` · Swiper `loopedSlides` · Sass `@import` |
| 프로젝트 버전에 없는 옵션 | Swiper 8 프로젝트에 `loopAddBlankSlides` (Swiper 11부터). Swiper 6~14 공식 타입 내장이라 `node_modules` 없어도 |
| 옵션 오타 | `sslidesPerView` |
| 자동으로 움직이는데 정지 버튼 없음 (접근성) | Swiper 자동재생 · GSAP 무한 반복 · 롤링 · 배경 영상에 정지 · 재생 버튼 없음 (마우스 올릴 때만 멈춤 포함) |
| 기준보다 낮은 라이브러리 | CDN으로 Swiper 11을 새로 불러옴 (기준 v14 · `keydocs.json`으로 변경) |

- 버전은 `node_modules`, 없으면 `<script src>` 주소와 라이브러리 파일 맨 위 주석에서 (JSP · CDN 프로젝트도)
- 근거는 공식 마이그레이션 문서 · 라이브러리 자체 주석 · 설치된 타입뿐 (추측 없음)
- 복사해 넣은 외부 라이브러리(라이선스 주석) · 라이브러리 예제 페이지는 건너뜀

대상: jQuery · Swiper · GSAP · Lenis · React · Sass

## 설정 (`keydocs.json`)

프로젝트 폴더에 두면 훅 · `/keydocs:review` · CLI가 같이 읽음. 검사하는 파일 폴더에서 위로 올라가며 가장 가까운 파일 하나

```json
{
  "baseline": { "swiper": "11", "jquery": "1.12" },
  "rules": { "version-behind": "off", "typo": "warning" }
}
```

| 항목 | 내용 |
|---|---|
| `baseline` | 프로젝트 기준 버전 (swiper · gsap · lenis · jquery · react · sass). 이보다 낮은 버전을 불러오면 알림, 버전을 못 찾은 파일은 이 버전으로 검사. 없으면 keydocs 기준(Swiper 14 · jQuery 3.7 · GSAP 3 · Lenis 1) |
| `rules` | 규칙 끄기 `off` · 세기 `info` · `warning`. 규칙 이름은 결과 끝 `[규칙]` |

- `"11"`처럼 메이저만 쓰면 11.x 마지막 기준 (11.1에 들어온 옵션도 있는 걸로)
- 페이지 `<script>` · `node_modules`에서 실제로 찾은 버전이 `baseline`보다 우선
- 잘못 쓴 부분은 빼고 적용, CLI는 종료 코드 2
