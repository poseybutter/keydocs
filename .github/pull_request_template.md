## 바꾼 것

<!-- 한두 줄 -->

## 근거

<!-- 데이터 · 검사 규칙을 바꿨다면 공식 문서 링크 (#앵커까지). 추측으로는 추가하지 않음 -->

## 확인

- [ ] `npx vitest run` 통과
- [ ] `npm run build` 통과
- [ ] 문서 링크를 바꿨다면 `npm run check:links`
- [ ] 검사 규칙을 추가했다면 잡을 것 + 잡으면 안 되는 것 테스트를 같이, 영어 문구(`src/data/legacy-en.ts`)도
- [ ] 검사 규칙 · 데이터를 바꿨다면 `npm run bench` (AI 코드 90개 정답표). 결과가 바뀌면 새로 잡힘 · 사라짐이 맞는지 확인 후 `npm run bench -- --update`
