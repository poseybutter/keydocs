# keydocs for Claude Code

Claude가 파일을 고치면 바뀐 줄을 바로 검사하고, 문제가 있으면 Claude에게 알려 줍니다. Claude는 그 자리에서 고칩니다.

빌드가 통과해도 화면에서 깨지는 코드를 찾습니다.

- Tailwind CSS 4에서 적용되지 않는 `bg-opacity-50`
- React 19가 무시하는 `defaultProps`
- Next.js 16에서 `await` 없이 읽는 `params`
- 보안 취약점이 있는 버전을 불러오는 `<script>`
- 정지 버튼이 없는 자동 재생 슬라이드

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
