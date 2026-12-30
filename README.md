# keydocs

타입 검사와 빌드는 통과했지만 화면에서 깨지는 프론트엔드 코드를 찾는 도구

```tsx
// Tailwind CSS 4: 투명도 적용 안 됨
<div className="bg-black bg-opacity-50" />

// React 19: size가 undefined
Card.defaultProps = { size: 16 };

// Next.js 16: 이미지 요청 400
<Image src="/hero.png" quality={90} />
```

## AI 도구와 함께 사용

AI가 작성한 코드에서는 옛 문법보다 라이브러리 버전과 관련된 문제가 더 많이 나옵니다.

Claude 모델 3종에게 슬라이더, 메뉴, 모달, 폼 같은 프론트엔드 파일 90개를 만들게 하고 keydocs로 검사했습니다. ([파일과 결과](https://github.com/poseybutter/keydocs/tree/main/bench/fixtures))

- Swiper를 불러온 파일 12개가 모두 **심각한 보안 취약점**이 있는 버전을 사용
- 저절로 움직이는 슬라이드, 배너, 동영상 10곳에 **정지 버튼이 없음**
- 옛 문법 5곳

| | AI | keydocs |
|---|---|---|
| 페이지가 불러오는 버전 | 매번 프로젝트를 뒤져야 알 수 있음 | 파일마다 `<script>`, include, `node_modules`를 따라가서 확인 |
| 보안 취약점 | 학습한 시점까지만 앎 | GitHub Advisory Database와 비교 |
| 그 버전에 있는 옵션 | 기억으로 답함 | 공식 타입 정의와 비교 |
| 같은 코드를 다시 검사 | 답이 달라질 수 있음 | 항상 같은 결과, 토큰을 쓰지 않음 |

## 정확도

- 지적마다 어떤 버전을 기준으로 봤는지, 그 버전을 어느 파일 몇 번째 줄에서 불러오는지 함께 표시합니다.
- 규칙은 공식 마이그레이션 가이드와 문서를 따르고, 지적마다 원문 링크가 있습니다.
- [공개 저장소 16곳](https://github.com/poseybutter/keydocs/blob/main/bench/repos.json)의 파일 11,601개에서 13건을 지적합니다. 13건을 모두 직접 확인했고 전부 실제 문제였습니다.
- 확실하지 않으면 지적하지 않습니다. 그래서 놓치는 문제가 있을 수 있고, 로직 오류는 찾지 않습니다.

## 지원 범위

- 지원 라이브러리: React, Next.js, Tailwind CSS, jQuery, Swiper, GSAP, Lenis, Sass
- npm을 쓰지 않는 JSP, PHP, HTML 프로젝트 지원
- TypeScript가 이미 알려 주는 오류는 제외

[도움말](https://keydocs.netlify.app/ko/help/) | [Help](https://keydocs.netlify.app/help/)

## 설치

### Claude Code

```
/plugin install keydocs --marketplace poseybutter/keydocs
```

Claude가 파일을 고칠 때마다 바뀐 줄을 검사. [자세히](claude-plugin/README.md)

### VS Code, Cursor

[VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=poseybutter.keydocs-vscode) 또는 [Open VSX](https://open-vsx.org/extension/poseybutter/keydocs-vscode)

### 터미널

아직 npm에 배포하지 않아 저장소에서 실행

```bash
npm install
npm run build:cli
npm run check -- <경로>
```

옵션과 CI 설정은 [npm/README.md](npm/README.md) 참고

## 단축키 검색

https://keydocs.netlify.app

- VS Code, Cursor, IntelliJ, Figma, Chrome DevTools, Excel, PowerPoint, Word, 한글 단축키
- Swiper, GSAP, Lenis, JavaScript, jQuery, React, SCSS 옵션과 문법
- 키를 직접 눌러서 찾기, 초성 검색
- Chrome 확장 프로그램으로도 사용 가능

## 개발

Node 22

```bash
npm install
npm run dev           # http://localhost:5173
npx vitest run
npm run build
npm run build:ext     # Chrome 확장 프로그램
npm run build:vscode  # VS Code 확장
npm run bench         # 검사 결과가 달라졌는지 확인
```

| 폴더 | 내용 |
|---|---|
| `src/data` | 단축키, 옵션, 검사 규칙 |
| `src` | 웹, 사이드바 화면 |
| `vscode` | VS Code 확장, CLI |
| `intellij` | IntelliJ 플러그인 |
| `claude-plugin` | Claude Code 플러그인 |

## 기여

[CONTRIBUTING.md](CONTRIBUTING.md)

## 라이선스

[MIT](LICENSE)
