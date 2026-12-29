# keydocs for Claude Code

AI 에이전트가 작성한 프론트엔드 코드를 공식 문서 기준으로 검수. 파일이 바뀔 때마다 변경된 줄을 검사하고, 문제를 근거 문서와 함께 에이전트에게 전달

## 필요한 이유

AI 에이전트는 프로젝트의 라이브러리 버전을 대체로 정확히 따름 (keydocs 검증: 버전 일치율 100%). 반면 아래 항목은 검증에서 반복해서 누락됨

| 항목 | 검증 결과 |
|---|---|
| 자동으로 움직이는 UI의 정지 수단 (KWCAG 정지 기능 제공 · WCAG 2.2.2) | 슬라이더 · 롤링 · 마퀴 · 배경 영상 15건 중 10건 누락 (마우스 올림에만 멈춤 포함) |
| deprecated API | jQuery `$.proxy()`(3.3부터) · `$.isArray()`(3.2부터) deprecated 사용 |
| 새 페이지의 CDN 버전 | 최신 메이저(14)보다 낮은 Swiper 11 사용 9건 |

검증 대상: Claude Haiku · Sonnet · Opus가 생성한 실무형 과제 코드 90파일. 결과는 사람이 직접 검토 (`bench/`)

- **검사 범위**: 라이브러리 버전별 옵션 · 옛 문법 · 자동 움직임 정지 수단. ESLint · axe 같은 일반 린트가 다루지 않는 영역으로, 기존 린트와 함께 사용
- **근거**: 공식 마이그레이션 가이드 · 라이브러리 자체 주석 · 공식 타입 정의만 사용. 근거가 없으면 알리지 않음
- **재현성**: 결과마다 파일 · 줄 · 공식 문서 링크와 종료 코드 제공. 같은 검사를 CI · PR에서 그대로 실행
- **품질 관리**: 사람이 검토한 정답표 26건과 커밋마다 자동 비교 (GitHub Actions)
- **기존 코드**: 사람이 작성한 레거시 코드에도 동일하게 적용. 운영 중인 JSP 프로젝트(1,253파일) 점검에서 실제 수정 대상 76건 확인

## 설치

```
/plugin install keydocs --marketplace poseybutter/keydocs
```

Node 18 이상 필요

## 하는 일

- **자동 검수 (훅)**: Edit · Write 직후 고친 줄 검사 → 문제가 있으면 에이전트가 근거 문서를 보고 수정, 없으면 출력 없이 통과
- **`/keydocs:review [경로]`**: 여러 파일 일괄 점검 (경로가 없으면 git에서 바뀐 파일). 커밋 전 · 레거시 프로젝트 점검용
- **프로젝트 버전 안내 (세션 시작 훅)**: 세션 시작 · /clear · 압축 때 프로젝트 버전과 해당 버전에서 쓰지 않을 문법을 에이전트에게 전달. 페이지마다 버전이 다르면 "페이지마다 다름"으로 알림. 라이브러리를 찾지 못하면 전달하지 않음

Cursor · Copilot · Codex에는 저장소의 `node claude-plugin/scripts/keydocs.cjs init <프로젝트 폴더>`로 같은 내용을 `AGENTS.md`에

## 검사 항목

| 종류 | 예 |
|---|---|
| 옛 문법 · 삭제된 API | `$.isArray()` · `$.proxy()` · GSAP `className` · Swiper `loopedSlides` · Sass `@import` |
| 프로젝트 버전에 없는 옵션 | Swiper 8 프로젝트에 `loopAddBlankSlides` (Swiper 11부터). Swiper 6~14 공식 타입 내장이라 `node_modules` 없어도 |
| 옵션 오타 | `sslidesPerView` |
| 자동으로 움직이는데 정지 버튼 없음 (접근성) | Swiper · Slick · bxSlider 자동재생 · GSAP 무한 반복 · 롤링 · 배경 영상에 정지 · 재생 버튼 없음 (마우스 올릴 때만 멈춤 포함). JSP `include`한 파일의 버튼은 인정 |
| 기준보다 낮은 라이브러리 | CDN으로 Swiper 11을 새로 불러옴 (기준 v14 · `keydocs.json`으로 변경) |

- 버전은 `node_modules`, 없으면 `<script src>` 주소와 라이브러리 파일 맨 위 주석에서 (JSP · CDN 프로젝트도)
- 근거는 공식 마이그레이션 문서 · 라이브러리 자체 주석 · 설치된 타입뿐 (추측 없음)
- 복사해 넣은 외부 라이브러리(파일 이름 · 머리말 주석) · 라이브러리 예제 페이지는 건너뜀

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

- 직접 적지 않아도 저장소의 `node claude-plugin/scripts/keydocs.cjs config <프로젝트 폴더> --write`로 찾은 버전을 채움
- `"11"`처럼 메이저만 쓰면 11.x 마지막 기준 (11.1에 들어온 옵션도 있는 걸로)
- 페이지 `<script>` · `node_modules`에서 실제로 찾은 버전이 `baseline`보다 우선
- 잘못 쓴 부분은 빼고 적용, CLI는 종료 코드 2
