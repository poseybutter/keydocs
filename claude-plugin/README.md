# keydocs for Claude Code

AI가 짠 프론트엔드 코드 검수. 에이전트가 파일을 고칠 때마다 **고친 줄만** 검사해서 문제를 에이전트에게 돌려줌

## 설치

```
/plugin install keydocs --marketplace poseybutter/keydocs
```

Node 18 이상 필요

## 하는 일

- **자동 검수 (훅)**: Edit · Write 직후 고친 줄 검사 → 문제 있으면 에이전트가 바로 고침, 없으면 조용히 통과
- **`/keydocs:review [경로]`**: 여러 파일 한 번에 점검 (경로 없으면 git에서 바뀐 파일)

## 잡는 것

| 종류 | 예 |
|---|---|
| 옛 문법 · 삭제된 API | `$.isArray()` · `$.proxy()` · GSAP `className` · Swiper `loopedSlides` · Sass `@import` |
| 프로젝트 버전에 없는 옵션 | Swiper 8 프로젝트에 v9 이후 옵션 |
| 옵션 오타 | `sslidesPerView` |
| 팀 기준보다 낮은 라이브러리 | CDN으로 Swiper 11을 새로 불러옴 (기준 v14) |

- 버전은 `node_modules`, 없으면 `<script src>` 주소와 라이브러리 파일 맨 위 주석에서 (JSP · CDN 프로젝트도)
- 근거는 공식 마이그레이션 문서 · 라이브러리 자체 주석 · 설치된 타입뿐 (추측 없음)
- 복사해 넣은 외부 라이브러리(라이선스 주석) · 라이브러리 예제 페이지는 건너뜀

대상: jQuery · Swiper · GSAP · Lenis · React · Sass
