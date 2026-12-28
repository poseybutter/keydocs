# 기여 안내

이슈 · PR 모두 환영. 기준은 하나: **공식 문서에 있는 것만** (추측 · 블로그 · 기억 금지)

## 지원 범위

- 데이터(설명 · 옵션 · 기본값): 각 라이브러리 **최신 메이저** 기준. jQuery만 3.7.1 기준 (4에서 삭제 · 변경된 것은 검사 규칙으로)
- 검사: 옛 버전도 대응 (Swiper 6~14 공식 타입 내장 · 공식 마이그레이션 가이드 규칙)
- 자주 쓰는 옵션 · 문법만. "데이터에 없음 = 오류"로 보지 않음
- 개인이 유지하는 MIT 프로젝트. 응답 · 반영 기한은 정하지 않음

## 이슈

템플릿 3가지: 오탐 · 못 잡음 / 새 버전 · 삭제된 문법 / 설명 · 단축키 · 링크 오류. 공식 문서 링크가 있으면 빨리 고침

## PR

```bash
npm install
npx vitest run     # 테스트
npm run build      # 웹 빌드
npm run check:links # 문서 링크 · #앵커 (링크를 바꿨을 때)
npm run bench      # AI가 짠 코드 90개를 검사해서 정답표(bench/expected.json)와 비교
```

### 데이터 (`src/data/*.ts`)

- `docsUrl`은 항목 위치(#앵커)까지, 실제 페이지에서 확인한 것만
- 기본값 · 처음 들어온 버전(`since`)은 확실할 때만. 모르면 비움
- 불확실하면 `note`에 "확인 필요" + `verified: false` (테스트가 검사)
- 설명 · 팁은 명사형 마무리, 짧게 ("복사 완료" · "SPA에서 필수")
- 키는 `keys("mod+shift+P")` 헬퍼로 (기호 직접 입력 금지)

### 검사 규칙 (`src/data/legacy.ts`)

- 공식 마이그레이션 가이드 · API 문서에 문장으로 있는 것만
- 잡을 것 + 잡으면 안 되는 것 테스트를 같이 (`vscode/src/lint.test.ts`)
- 규칙을 추가하면 `vscode/keydocs.schema.json`의 `rules`와 영어 문구 `src/data/legacy-en.ts`에도 (테스트가 검사)
- `npm run bench` 결과가 바뀌면 새로 잡힘(오탐인지) · 사라짐(놓친 건지) 확인 후 `npm run bench -- --update`, PR에 이유 한 줄

## 새 메이저가 나왔을 때 (메인테이너)

1. 매달 1일 자동 점검이 `docs-check` 이슈를 만듦 (Swiper는 사라진 옵션 · 새 옵션 목록 포함)
2. 공식 마이그레이션 가이드 · CHANGELOG에서 그 항목만 확인
3. 바뀐 항목만 수정 (`name` · `default` · `note`), 삭제 · 이름 변경은 `legacy.ts` 규칙으로
4. `library.versionRange` · 카테고리 설명 갱신, Swiper는 `scripts/build-types.mjs`에 메이저 추가 후 `npm run build:types`
5. `npm run check:links` → `npx vitest run` → `npm run build`

Claude Code로 진행하면 저장소의 작업 지침대로 위 순서를 따름. 공식 문서 확인 · 병합은 사람이
