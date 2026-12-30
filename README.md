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
