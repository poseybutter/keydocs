# keydocs for Claude Code

타입 검사와 빌드를 통과했지만 화면에서 깨지는 코드를 찾아 에이전트에게 전달. 에이전트가 파일을 고칠 때마다 바뀐 줄만 검사

## 필요한 이유

AI 에이전트는 빌드가 통과하면 작업을 마침. 아래 코드는 오류 없이 통과하고 화면에서만 깨짐

| 코드 | 결과 |
|---|---|
| Tailwind CSS 4에서 `transition-[opacity,transform]`과 `translate-y-3` | 이동 전환 효과 미적용 |
| React 19에서 `Card.defaultProps = { size: 16 }` | `size`가 `undefined` |
| Next.js 16에서 `<Image quality={90}>` | 이미지 요청 400 |
| 자동 재생 슬라이더에 정지 버튼 없음 | KWCAG 정지 기능 제공 · WCAG 2.2.2 미준수 (AI 생성 코드 15건 중 10건) |

- **근거**: 공식 마이그레이션 가이드 · 공식 타입 정의 · 실제 패키지 실행 결과. 근거가 없으면 알리지 않음
- **적은 알림**: TypeScript가 이미 표시하는 오류와 아직 동작하는 옛 문법은 제외
- **품질 관리**: 커밋마다 AI 생성 코드 90파일의 정답표, 공개 저장소 16곳의 알림 수와 비교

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
| 삭제된 기능 | Tailwind 4 `bg-opacity-50` · Next.js 16 `params.id` · GSAP 3 `className` · Swiper `loopedSlides` |
| 프로젝트 버전에 없는 옵션 | Swiper 8 프로젝트에 `loopAddBlankSlides` (Swiper 11부터). Swiper 6~14 공식 타입 내장이라 `node_modules` 없어도 |
| 옵션 오타 | `sslidesPerView` |
| 자동으로 움직이는데 정지 버튼 없음 (접근성) | Swiper · Slick · bxSlider 자동재생 · GSAP 무한 반복 · 롤링 · 배경 영상에 정지 · 재생 버튼 없음 (마우스 올릴 때만 멈춤 포함). JSP `include`한 파일의 버튼은 인정 |
| 기준보다 낮은 라이브러리 | `keydocs.json`에 기준을 정했을 때 |

- 버전은 `node_modules` 또는 `package.json`, 없으면 `<script src>` 주소와 라이브러리 파일 맨 위 주석에서 (JSP · CDN 프로젝트도)
- 근거는 공식 마이그레이션 문서 · 라이브러리 자체 주석 · 설치된 타입뿐 (추측 없음)
- 복사해 넣은 외부 라이브러리(파일 이름 · 머리말 주석) · 라이브러리 예제 페이지는 건너뜀

대상: React · Next.js · Tailwind CSS · jQuery · Swiper · GSAP · Lenis · Sass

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
| `baseline` | 프로젝트 기준 버전 (react · next · tailwind · jquery · swiper · gsap · lenis · sass). 이보다 낮은 버전을 불러오면 알림, 버전을 못 찾은 파일은 이 버전으로 검사 |
| `rules` | 규칙 끄기 `off` · 세기 `info` · `warning`. 규칙 이름은 결과 끝 `[규칙]` |

- 직접 적지 않아도 저장소의 `node claude-plugin/scripts/keydocs.cjs config <프로젝트 폴더> --write`로 찾은 버전을 채움
- `"11"`처럼 메이저만 쓰면 11.x 마지막 기준 (11.1에 들어온 옵션도 있는 걸로)
- 페이지 `<script>` · `node_modules`에서 실제로 찾은 버전이 `baseline`보다 우선
- 잘못 쓴 부분은 빼고 적용, CLI는 종료 코드 2
