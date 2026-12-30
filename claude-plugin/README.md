# keydocs for Claude Code

Claude가 파일을 고칠 때마다 바뀐 줄을 검사하고, 문제가 있으면 Claude에게 알려 주는 플러그인

빌드가 통과해도 화면에서 깨지는 코드가 대상

- Tailwind CSS 4에서 적용되지 않는 `bg-opacity-50`
- React 19가 무시하는 `defaultProps`
- Next.js 16에서 `await` 없이 읽는 `params`
- 정지 버튼이 없는 자동 재생 슬라이드

## 설치

```
/plugin install keydocs --marketplace poseybutter/keydocs
```

Node 18 이상

## 사용

설치하면 바로 동작. 여러 파일을 한꺼번에 검사할 때는 아래 명령 사용

```
/keydocs:review          # git에서 바뀐 파일
/keydocs:review src/js   # 지정한 경로
```

새 세션을 시작하면 프로젝트의 라이브러리 버전도 Claude에게 전달

## 설정

프로젝트 폴더의 `keydocs.json`

```json
{
  "baseline": { "swiper": "11", "jquery": "1.12" },
  "rules": { "typo": "off" }
}
```

- `baseline`: 버전을 찾지 못한 파일에 사용할 버전. 이보다 낮은 버전을 불러오는 페이지도 표시
- `rules`: 규칙별 `off`, `info`, `warning`

## 지원 라이브러리

React, Next.js, Tailwind CSS, jQuery, Swiper, GSAP, Lenis, Sass

npm을 쓰지 않는 JSP, PHP, HTML 프로젝트는 `<script src>` 주소와 라이브러리 파일로 버전 확인
