---
name: review
description: 빌드는 통과하지만 화면에서 깨지는 프론트엔드 코드를 찾고 고치기 (React, Next.js, Tailwind CSS, jQuery, Swiper, GSAP, Lenis, Sass). npm을 쓰지 않는 JSP, PHP 프로젝트도 지원. 커밋 전 점검이나 "코드 검사해줘", "옛 문법 있는지 봐줘" 같은 요청에 사용
argument-hint: "[경로...] (비우면 git에서 바뀐 파일)"
---

# keydocs 검수

여러 파일을 한 번에 검사할 때 사용. 고친 줄은 훅이 자동으로 검사

## 1. 검사

인자로 경로를 받았으면 그 경로, 없으면 git에서 바뀐 파일만:

```bash
# 바뀐 파일만 (버전은 프로젝트 전체에서 찾음)
node "${CLAUDE_PLUGIN_ROOT}/scripts/keydocs.cjs" check --changed --json
# 경로 지정
node "${CLAUDE_PLUGIN_ROOT}/scripts/keydocs.cjs" check <경로...> --json
```

- 프로젝트 루트(작업 폴더)에서 실행. `--changed`는 git 저장소에서만 동작 (아니면 종료 코드 2 → 경로를 물어보기)
- 종료 코드 1은 경고가 있다는 뜻 (오류 아님)
- 아직 동작하는 옛 문법은 개수(`summary.hidden`)만 나옴. 사용자가 옛 문법 정리를 원할 때만 `--deprecated` 추가
- 옛 프로젝트 전체(`check .`)는 쌓인 경고가 수백 개일 수 있음. 사용자가 원할 때만

## 2. 결과 읽기

JSON: `summary`(파일 수 · 경고 · 정보 · 건너뛴 외부 코드) · `configs`(적용된 keydocs.json, 있을 때만) · `versions`(찾은 기본 버전과 근거) · `results[]`(file · line · column · severity · code · message · fix · docsUrl)

| code | 뜻 | 처리 |
|---|---|---|
| 라이브러리 이름으로 시작 (`jquery-*` · `swiper-*` · `gsap-*` · `sass-*` · `react-*` · `lenis-*` · `tailwind-*` · `next-*`) | 공식 마이그레이션 문서에 있는 삭제 · deprecated · 옛 문법 | `fix`가 있으면 그대로 바꾸기, 없으면 message대로 |
| `version` | 프로젝트에서 쓰는 버전보다 나중에 들어온 옵션 | 라이브러리를 올릴지, 옵션을 뺄지 사용자에게 묻기 |
| `unknown-option` | 설치된 타입 정의에 없는 옵션 | 오타 · 지어낸 옵션일 가능성. 공식 문서(docsUrl)로 확인 |
| `typo` | 데이터 기준 오타 의심 (정보) | `fix` 이름이 맞는지 확인 후 고치기 |
| `a11y-motion-stop` | 자동으로 움직이는데 정지 · 재생 버튼 없음 (정보, KWCAG 정지 기능 제공 · WCAG 2.2.2) | 정지 · 재생 토글 버튼(`<button type="button">` + 상태에 맞는 글자 · aria-label) 추가를 제안. 디자인이 정해진 화면이면 사용자에게 먼저 묻기 |
| `version-behind` | `<script src>`로 기준보다 낮은 버전을 불러옴 (정보). 기준은 keydocs.json `baseline` | **버전을 마음대로 올리지 않기**. 같은 프로젝트의 다른 페이지가 쓰는 버전을 알려 주고 사용자에게 묻기. 프로젝트가 일부러 낮은 버전을 쓰면 keydocs.json `baseline`을 안내 |
| `vulnerable-version` | 불러오는 버전에 알려진 보안 취약점 있음 (심각 · 높음은 경고, 나머지는 정보) | **버전을 마음대로 올리지 않기**. 취약점(docsUrl)과 메시지의 안전한 버전을 알리고, 메이저가 바뀌면 `keydocs upgrade`로 깨지는 곳을 먼저 보여 준 뒤 사용자에게 묻기 |

## 3. 보고 · 고치기

1. 먼저 요약: 파일 수, 규칙별 개수, 적용된 설정(`configs`) · 찾은 버전(`versions`)과 근거
2. 고칠 목록을 파일별로 (줄 · 이유 · 바꿀 글자 · 공식 문서)
3. 사용자가 고치라고 했으면 **결과에 나온 줄만** 고치기. 같은 파일의 다른 옛 코드, 라이브러리 버전 올리기, 리팩터링은 하지 않기
4. 고친 뒤 같은 명령으로 다시 검사해서 0개인지 확인

## 4. 기준 버전 맞추기 (요청했을 때만)

"keydocs.json 만들어줘", "기준 버전 맞춰줘" 요청이면:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/keydocs.cjs" config
```

- 결과(추가 · 다름 · 근거 · 다른 버전)를 먼저 보여 주고, **사용자가 확인하면** 같은 명령에 `--write`
- 종료 코드 1은 다른 항목이 있다는 뜻 (오류 아님)

## 근거 원칙

- keydocs 규칙은 공식 문서 · 라이브러리 자체 주석 · 설치된 타입에서 확인한 것만. 결과에 없는 걸 추측으로 "옛 문법"이라고 하지 않기
- `summary.skipped`(라이선스 주석 · 라이브러리 예제 페이지)는 외부 코드라 고치지 않기
