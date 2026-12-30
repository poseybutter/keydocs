# 기여 안내

이슈와 PR 모두 환영. 개인이 관리하는 프로젝트라 답변이 늦을 수 있음

## 이슈

공식 문서 링크가 있으면 확인이 빠름

## PR

```bash
npm install
npx vitest run
npm run build
npm run bench
```

문서 링크를 바꿨다면 `npm run check:links`도 실행

### 데이터

`src/data`

- 공식 문서에서 확인한 내용만 추가
- 기본값이나 추가된 버전을 모르면 비워 두기
- 확실하지 않은 내용은 `note`에 "확인 필요"를 적고 `verified: false`
- 단축키는 `keys("mod+shift+P")`로 작성 (`mod`는 Mac ⌘, Windows Ctrl)

### 검사 규칙

`src/data/legacy.ts`

- 공식 마이그레이션 가이드나 API 문서에 있는 내용만 추가
- 찾아야 할 코드와 찾으면 안 되는 코드를 모두 테스트
- 영어 문구(`src/data/legacy-en.ts`)와 스키마(`vscode/keydocs.schema.json`)도 함께 추가
- `npm run bench` 결과가 달라지면 확인 후 `npm run bench -- --update`
