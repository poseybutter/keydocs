import type { OptionItem, SnippetItem } from "../types/item";

type Opt = { note?: string; tip?: string; kw?: string[] };
const S = "https://sass-lang.com/documentation/";
const MDN = "https://developer.mozilla.org/en-US/docs/Web/CSS/";
/** 항목 id → 공식 문서 위치(#앵커까지). sass-lang.com 페이지에서 앵커 확인 (2026-12-23, npm run check:links). CSS 기능은 MDN */
const DOCS: Record<string, string> = {
  use: `${S}at-rules/use/`,
  "use-as-star": `${S}at-rules/use/#choosing-a-namespace`,
  "use-as": `${S}at-rules/use/#choosing-a-namespace`,
  "use-with": `${S}at-rules/use/#configuration`,
  default: `${S}variables/#default-values`,
  forward: `${S}at-rules/forward/`,
  "forward-show": `${S}at-rules/forward/#controlling-visibility`,
  "forward-prefix": `${S}at-rules/forward/#adding-a-prefix`,
  partial: `${S}at-rules/use/#partials`,
  index: `${S}at-rules/use/#index-files`,
  private: `${S}at-rules/use/#private-members`,
  import: `${S}at-rules/import/`,
  amp: `${S}style-rules/parent-selector/`,
  bem: `${S}style-rules/parent-selector/#adding-suffixes`,
  sibling: `${S}style-rules/parent-selector/`,
  context: `${S}style-rules/parent-selector/`,
  "at-root": `${S}at-rules/at-root/`,
  placeholder: `${S}style-rules/placeholder-selectors/`,
  extend: `${S}at-rules/extend/`,
  mixin: `${S}at-rules/mixin/`,
  content: `${S}at-rules/mixin/#content-blocks`,
  "content-using": `${S}at-rules/mixin/#passing-arguments-to-content-blocks`,
  apply: `${S}modules/meta/#apply`,
  call: `${S}modules/meta/#call`,
  "arg-default": `${S}at-rules/mixin/#optional-arguments`,
  "keyword-arg": `${S}at-rules/mixin/#keyword-arguments`,
  "rest-arg": `${S}at-rules/mixin/#taking-arbitrary-arguments`,
  function: `${S}at-rules/function/`,
  debug: `${S}at-rules/debug/`,
  if: `${S}at-rules/control/if/`,
  each: `${S}at-rules/control/each/`,
  for: `${S}at-rules/control/for/`,
  while: `${S}at-rules/control/while/`,
  var: `${S}variables/#scope`,
  interp: `${S}interpolation/`,
  "math-div": `${S}modules/math/#div`,
  "map-get": `${S}modules/map/#get`,
  "map-merge": `${S}modules/map/#merge`,
  "map-deep": `${S}modules/map/#get`,
  "map-set": `${S}modules/map/#set`,
  "map-deep-merge": `${S}modules/map/#deep-merge`,
  "map-keys": `${S}modules/map/#keys`,
  "map-has": `${S}modules/map/#has-key`,
  "list-append": `${S}modules/list/#append`,
  "list-length": `${S}modules/list/#length`,
  nth: `${S}modules/list/#nth`,
  "math-etc": `${S}modules/math/#round`,
  string: `${S}modules/string/#index`,
  "load-css": `${S}modules/meta/#load-css`,
  "color-adjust": `${S}modules/color/#adjust`,
  "color-scale": `${S}modules/color/#scale`,
  "color-change": `${S}modules/color/#change`,
  "color-channel": `${S}modules/color/#channel`,
  "color-space": `${S}modules/color/#to-space`,
  oklch: `${S}values/colors/`,
  "color-mix": `${S}modules/color/#mix`,
  "mixed-decls": `${S}breaking-changes/mixed-decls/`,
  calc: `${S}values/calculations/`,
  container: `${MDN}@container`,
  layer: `${MDN}@layer`,
  has: `${MDN}:has`,
  property: `${MDN}@property`,
  migrator: `${S}cli/migrator/#module`,
  "additional-data": "https://vite.dev/config/shared-options.html#css-preprocessoroptions",
  embedded: "https://github.com/sass/embedded-host-node#usage",
  comment: `${S}syntax/comments/`,
};
/**
 * 처음 들어온 Dart Sass 버전. sass-lang.com 문서의 Compatibility 표 + dart-sass CHANGELOG 기준 (2026-12-07 확인).
 * sass:map 같은 내장 모듈 함수는 모듈 시스템이 들어온 1.23.0부터. 여러 개 묶은 건 전부 쓸 수 있는 버전.
 * 문서에 버전이 없는 오래된 문법(&, @mixin, @if …)과 도구 항목은 비움
 */
export const SINCE: Record<string, string> = {
  use: "1.23.0", "use-as-star": "1.23.0", "use-as": "1.23.0", "use-with": "1.23.0",
  forward: "1.23.0", "forward-show": "1.23.0", "forward-prefix": "1.23.0",
  "content-using": "1.15.0",
  apply: "1.69.0", // meta.get-mixin() · meta.apply()
  call: "1.23.0",
  "math-div": "1.33.0",
  "map-get": "1.23.0", "map-merge": "1.23.0", "map-keys": "1.23.0", "map-has": "1.23.0",
  "map-deep": "1.27.0", // map.get()에 키 여러 개
  "map-set": "1.27.0",
  "map-deep-merge": "1.27.0",
  "list-append": "1.23.0", "list-length": "1.23.0", nth: "1.23.0",
  "math-etc": "1.25.0", // math.clamp() · math.pow()가 1.25.0
  string: "1.23.0",
  "load-css": "1.23.0",
  "color-adjust": "1.23.0", "color-scale": "1.23.0", "color-change": "1.23.0", "color-mix": "1.23.0",
  "color-channel": "1.79.0", "color-space": "1.79.0",
  "mixed-decls": "1.92.0", // 1.77.7에 경고, 1.92.0부터 CSS 중첩과 같은 순서로 출력
  calc: "1.40.0", // calc() 안 Sass 변수를 계산식으로 읽기 시작
};

const make = (group: string) => (id: string, name: string, title: string, o: Opt = {}): OptionItem => ({
  kind: "option",
  verified: true,
  category: "scss",
  id: `scss-${id}`,
  name,
  title,
  since: SINCE[id],
  note: o.note,
  tip: o.tip,
  keywords: o.kw ?? [],
  group,
  library: { name: "sass", versionRange: ">=1 <2" },
  docsUrl: DOCS[id],
});

const mod = make("모듈");
const sel = make("선택자");
const mix = make("믹스인 · 함수");
const ctl = make("제어문");
const val = make("값 · 내장 모듈");
const clr = make("색 · CSS Color 4");
const css = make("최신 CSS랑 같이 쓰기");
const tool = make("도구 · 빌드");

/** Dart Sass 1.x 모듈 시스템 기준 문법·용어 */
const syntax: OptionItem[] = [
  mod("use", "@use", "다른 SCSS 파일을 모듈로 불러오기", { note: "불러온 변수·믹스인은 tokens.$bg처럼 파일 이름(네임스페이스)을 붙여서 사용. @forward 말고는 다른 규칙보다 위에 둬야 함", kw: ["import", "불러오기", "모듈"] }),
  mod("use-as-star", '@use "파일" as *', "네임스페이스 없이 바로 쓰기", { note: "토큰·믹스인 파일처럼 이름이 겹칠 일 없는 곳에만 사용", kw: ["as", "네임스페이스 생략", "전역처럼"] }),
  mod("use-as", '@use "파일" as 이름', "네임스페이스 이름 바꾸기", { kw: ["별칭", "alias", "as"] }),
  mod("use-with", '@use "파일" with (...)', "모듈의 !default 변수 값을 바꿔서 불러오기", { note: "처음 불러올 때 한 번만 설정 가능", kw: ["설정", "config", "with", "테마"] }),
  mod("default", "!default", "값이 아직 없을 때만 넣기", { note: "라이브러리에서 쓰면 바깥에서 with ()로 덮어쓰기 가능", kw: ["기본값", "덮어쓰기"] }),
  mod("forward", "@forward", "불러온 모듈을 다시 내보내기", { tip: "_index.scss에서 토큰·믹스인을 @forward로 모아 두면 다른 파일은 @use 한 줄로 끝", kw: ["내보내기", "export", "index"] }),
  mod("forward-show", "@forward ... show · hide", "일부만 골라서 내보내기 · 빼고 내보내기", { note: "show btn, $radius처럼 믹스인·변수 이름을 나열", kw: ["일부만", "공개", "숨기기"] }),
  mod("forward-prefix", '@forward "파일" as 접두사-*', "내보낼 때 이름 앞에 접두사 붙이기", { note: '@forward "button" as btn-*이면 btn-primary처럼 사용', kw: ["prefix", "접두사", "이름 충돌"] }),
  mod("partial", "_파일.scss", "파셜: 따로 CSS 파일로 만들지 않는 조각", { note: '불러올 때는 밑줄과 확장자를 빼고 @use "tokens"처럼 사용', kw: ["partial", "파셜", "밑줄", "언더스코어"] }),
  mod("index", "_index.scss", "폴더 이름만으로 불러오기", { note: '@use "styles"라고 쓰면 styles/_index.scss를 불러옴', kw: ["index", "폴더"] }),
  mod("private", "$-변수 · $_변수", "모듈 밖에서 못 쓰는 비공개 멤버", { note: "이름이 - 나 _ 로 시작하면 그 파일 안에서만 사용", kw: ["private", "비공개", "숨기기"] }),
  mod("import", "@import", "옛날 방식 불러오기 (deprecated)", { note: "Dart Sass 1.80부터 경고 발생. 전부 전역으로 섞여서 이름이 충돌하기 쉬워서 @use로 바꾸기", kw: ["import", "deprecated", "마이그레이션"] }),

  sel("amp", "&", "부모 선택자", { note: "&:hover, &::before, &.is-active처럼 붙여 쓰기", kw: ["부모", "ampersand", "중첩", "nesting"] }),
  sel("bem", "&__요소 · &--수식어", "BEM 클래스 이름 이어 붙이기", { tip: "완성된 클래스 이름(.snip__title)으로 검색하면 코드에서 안 나옴. 파일을 블록 단위로 나눠 두면 찾기 쉬움", kw: ["bem", "element", "modifier", "이어 붙이기"] }),
  sel("sibling", "& + &", "같은 요소가 연달아 올 때만", { note: "목록 사이 간격처럼 첫 번째만 빼고 줄 때 사용", kw: ["형제", "사이 간격", "인접"] }),
  sel("context", ".상위 &", "상위 조건이 붙었을 때 스타일", { note: ".is-dark &는 .is-dark .btn처럼 앞에 붙음", kw: ["상위", "조건", "다크모드", "부모 클래스"] }),
  sel("at-root", "@at-root", "중첩 밖(최상위)으로 빼서 출력", { kw: ["최상위", "중첩 해제"] }),
  sel("placeholder", "%이름", "@extend 전용 선택자 (혼자서는 CSS에 안 나옴)", { kw: ["placeholder", "플레이스홀더", "extend"] }),
  sel("extend", "@extend", "다른 선택자의 스타일 물려받기", { note: "@media 안에서는 바깥 선택자를 @extend할 수 없음", tip: "선택자가 예상 못 한 곳까지 묶여 나와서, 보통은 믹스인을 더 많이 씀", kw: ["상속", "extend", "물려받기"] }),

  mix("mixin", "@mixin · @include", "스타일 묶음 만들기 · 넣기", { kw: ["믹스인", "include", "재사용"] }),
  mix("content", "@content", "@include 할 때 넘긴 블록이 들어갈 자리", { note: "@include mq(tablet) { ... }처럼 미디어쿼리 믹스인에 많이 씀", kw: ["블록", "content", "미디어쿼리"] }),
  mix("content-using", "@content(값) · using ($인자)", "믹스인이 @content 블록에 값 넘겨주기", { note: "@include each-bp using ($bp) { ... }처럼 받기", kw: ["content 인자", "using", "콜백"] }),
  mix("apply", "meta.get-mixin() · meta.apply()", "믹스인을 값처럼 넘겨서 실행", { note: '@use "sass:meta" 필요. 최신 Dart Sass에서 들어온 기능', kw: ["믹스인 넘기기", "first-class mixin", "동적"] }),
  mix("call", "meta.get-function() · meta.call()", "함수를 값처럼 넘겨서 실행", { kw: ["함수 넘기기", "동적 호출", "콜백"] }),
  mix("arg-default", "$인자: 기본값", "인자 기본값", { kw: ["기본값", "default", "파라미터"] }),
  mix("keyword-arg", "이름($인자: 값)", "키워드 인자 (순서 상관없이 넘기기)", { kw: ["named", "이름 붙은 인자"] }),
  mix("rest-arg", "$인자...", "가변 인자 (개수 상관없이 받기)", { kw: ["rest", "가변", "여러 개"] }),
  mix("function", "@function · @return", "값을 계산해서 돌려주는 함수", { note: "스타일은 못 넣고 값만 돌려줌", kw: ["함수", "return", "계산"] }),
  mix("debug", "@debug · @warn · @error", "컴파일할 때 메시지 띄우기", { note: "@error는 컴파일을 멈춤. 믹스인 인자 검사할 때 유용", kw: ["디버그", "로그", "에러", "console"] }),

  ctl("if", "@if · @else if · @else", "조건 분기", { note: "붙여 쓴 @elseif는 deprecated. 띄어서 @else if", kw: ["조건", "if", "elseif"] }),
  ctl("each", "@each", "리스트·맵 하나씩 돌기", { note: "맵은 @each $key, $value in $map처럼 두 개로 받기", kw: ["반복", "for each", "루프", "맵"] }),
  ctl("for", "@for", "숫자 범위 반복", { note: "from 1 through 3은 3까지 포함, from 1 to 3은 3 빼고 2까지", kw: ["반복", "through", "to", "루프"] }),
  ctl("while", "@while", "조건이 참인 동안 반복", { kw: ["반복", "루프"] }),

  val("var", "$변수 · !global", "변수 · 전역 변수로 바꾸기", { note: "블록 안에서 선언하면 그 블록 안에서만 사용. 바깥 변수를 바꾸려면 !global", kw: ["변수", "variable", "스코프", "scope"] }),
  val("interp", "#{}", "보간: 선택자·속성 이름·문자열 안에 값 넣기", { tip: "CSS 변수 값에 Sass 변수를 넣을 때는 --gap: #{$gap}처럼 꼭 #{}로 감싸기. 안 그러면 $gap 글자 그대로 나감", kw: ["interpolation", "보간", "css 변수", "calc"] }),
  val("math-div", "math.div()", '나누기 (@use "sass:math")', { note: "$a / 2처럼 / 로 나누면 deprecated 경고 발생. 숫자끼리 쓴 10px / 2는 나누기가 아니라 10px/2 글자 그대로 나감", kw: ["나누기", "division", "slash"] }),
  val("map-get", "map.get()", '맵에서 값 꺼내기 (@use "sass:map")', { note: "전역 map-get()은 deprecated", kw: ["맵", "map-get", "꺼내기"] }),
  val("map-merge", "map.merge()", "맵 합치기 (새 맵을 돌려줌)", { kw: ["맵", "합치기", "추가"] }),
  val("map-deep", "map.get($맵, 키1, 키2)", "중첩 맵 바로 꺼내기", { note: "map.get($theme, brand, main)처럼 키를 이어서 넘기기", kw: ["중첩 맵", "nested", "깊이"] }),
  val("map-set", "map.set()", "중첩 맵 값 바꾸기 (새 맵을 돌려줌)", { note: "map.set($theme, brand, main, red)처럼 키를 이어서 넘기기", kw: ["맵", "바꾸기", "수정"] }),
  val("map-deep-merge", "map.deep-merge()", "중첩 맵까지 깊게 합치기", { note: "map.merge()는 안쪽 맵을 통째로 덮어씀", kw: ["맵", "합치기", "중첩"] }),
  val("map-keys", "map.keys() · map.values()", "맵의 키 목록 · 값 목록", { kw: ["맵", "목록", "키"] }),
  val("map-has", "map.has-key()", "맵에 키가 있는지 확인", { kw: ["맵", "확인", "있는지"] }),
  val("list-append", "list.append() · list.join()", "리스트에 하나 추가 · 두 리스트 합치기", { kw: ["리스트", "추가", "합치기"] }),
  val("list-length", "list.length()", "리스트 개수", { kw: ["리스트", "개수", "length"] }),
  val("nth", "list.nth()", '리스트 n번째 값 (@use "sass:list")', { tip: "인덱스가 0이 아니라 1부터 시작", kw: ["리스트", "번째", "index"] }),
  val("math-etc", "math.round() · math.clamp() · math.pow()", "반올림 · 범위 안으로 자르기 · 거듭제곱", { note: "math.clamp(최소, 값, 최대) 순서. math.$pi 같은 상수도 있음", kw: ["반올림", "clamp", "제곱", "수학"] }),
  val("string", "string.index() · string.slice()", '문자열 위치 찾기 · 자르기 (@use "sass:string")', { tip: "문자열 인덱스도 1부터", kw: ["문자열", "자르기", "찾기"] }),
  val("load-css", "meta.load-css()", "다른 파일 CSS를 그 자리에 넣기", { note: "믹스인 안에서도 사용 가능. 예전 @import를 중첩해서 쓰던 자리에 대신 사용", kw: ["불러오기", "중첩 import"] }),
  clr("color-adjust", "color.adjust()", '색 밝기·투명도를 정한 만큼 바꾸기 (@use "sass:color")', { note: "전역 lighten()·darken()은 deprecated. 대신 이걸 사용", kw: ["색", "밝게", "어둡게", "lighten", "darken", "투명도"] }),
  clr("color-scale", "color.scale()", "남은 범위 대비 %로 바꾸기", { tip: "$lightness: 20%면 지금 밝기에서 흰색까지 남은 거리의 20%만큼 밝아짐. 단계별 팔레트 만들 때 adjust보다 자연스러움", kw: ["색", "팔레트", "단계", "밝게"] }),
  clr("color-change", "color.change()", "채널 값을 딱 정해서 바꾸기", { note: "color.change($c, $alpha: 0.5)처럼 사용", kw: ["색", "투명도", "alpha"] }),
  clr("color-channel", "color.channel()", "색에서 채널 값 하나 꺼내기", { note: 'color.channel($c, "lightness", $space: oklch)처럼 색 공간을 같이 지정', kw: ["채널", "명도", "lightness", "hue"] }),
  clr("color-space", "color.to-space()", "다른 색 공간으로 바꾸기 (oklch, hsl, display-p3 …)", { kw: ["oklch", "색 공간", "p3", "변환"] }),
  clr("oklch", "oklch() · color-mix()", "CSS 최신 색 함수도 그대로 쓰기", { tip: "oklch는 명도가 눈에 보이는 대로 균일해서, 같은 L 값이면 다른 색끼리도 밝기가 비슷해 보임. 다크모드 토큰 만들 때 유용", kw: ["oklch", "color-mix", "최신 색"] }),
  clr("color-mix", "color.mix()", "두 색 섞기 (Sass 컴파일 때 계산)", { note: "CSS color-mix()는 브라우저에서 계산하고, color.mix()는 빌드할 때 값이 정해짐", kw: ["색", "섞기", "mix"] }),

  css("mixed-decls", "속성 → 중첩 규칙 순서", "중첩 규칙 뒤에 쓴 속성은 따로 떨어진 블록으로 나옴", { tip: "CSS 네이티브 중첩이랑 같은 동작. 속성을 먼저 다 쓰고 중첩은 아래에 두면 결과가 깔끔함", kw: ["mixed-decls", "순서", "중첩", "nesting"] }),
  css("calc", "calc(100% - $gap)", "calc 안에 Sass 변수 바로 쓰기", { note: "예전처럼 #{}로 안 감싸도 됨. min() · max() · clamp()도 CSS 그대로 나감", kw: ["calc", "min", "max", "clamp"] }),
  css("container", "@container", "컨테이너 쿼리 (부모 크기 기준 반응형)", { note: "부모에 container-type: inline-size 필요. Sass 안에서 중첩해도 됨", kw: ["container query", "컨테이너", "반응형", "카드"] }),
  css("layer", "@layer", "캐스케이드 레이어 (우선순위 그룹)", { tip: "@layer reset, base, components;처럼 순서를 먼저 선언하면 선택자 우선순위 싸움이 줄어듦", kw: ["layer", "우선순위", "cascade", "specificity"] }),
  css("has", ":has()", "자식·다음 형제 조건으로 부모 고르기", { note: "&:has(> img)처럼 Sass 중첩 안에서도 사용 가능", kw: ["has", "부모 선택자", "조건"] }),
  css("property", "@property", "CSS 변수에 타입 지정 (애니메이션 가능)", { note: 'syntax: "<angle>"처럼 타입을 주면 그라데이션 각도도 transition됨', kw: ["css 변수", "커스텀 속성", "애니메이션"] }),

  tool("migrator", "sass-migrator module", "@import를 @use로 자동 변환하는 공식 도구", { note: "npx sass-migrator module --migrate-deps main.scss처럼 사용", kw: ["마이그레이션", "import", "변환", "migrator"] }),
  tool("additional-data", "css.preprocessorOptions.scss.additionalData", "Vite에서 모든 SCSS 파일 맨 위에 코드 넣기", { tip: '@use "tokens" as *; 같은 걸 넣어 두면 파일마다 안 써도 됨. 대신 CSS를 출력하는 코드는 넣지 않기 (파일마다 중복됨)', kw: ["vite", "전역", "자동 import"] }),
  tool("embedded", "sass-embedded", "더 빠른 Sass 패키지 (Dart 네이티브 실행)", { note: "Vite는 sass 대신 sass-embedded를 설치해도 알아서 사용", kw: ["빌드 속도", "vite", "성능"] }),
  val("comment", "// · /* */", "한 줄 주석 · 여러 줄 주석", { note: "//는 CSS에 안 남고, /* */는 남음 (압축 출력이면 빠짐)", kw: ["주석", "comment"] }),
];

// 믹스인은 @mixin · @if · @content만 써서 Dart Sass 1.x 어디서나 동작
const sc = (id: string, title: string, code: string, keywords: string[], note?: string, tags?: string[]): SnippetItem => ({
  kind: "snippet",
  verified: true,
  category: "scss",
  id: `scss-${id}`,
  title,
  lang: "scss",
  code,
  keywords,
  note,
  group: "자주 쓰는 믹스인",
  prefix: `mx-${id}`,
  tags,
  library: { name: "sass", versionRange: ">=1 <2" },
});

/** 값이 팀마다 다르지 않은 것만 남겼어요 */
const mixins: SnippetItem[] = [
  sc("blind", "숨김 텍스트 (blind / sr-only)", `@mixin blind {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

.blind { @include blind; }`, ["blind", "sr-only", "숨김", "스크린리더", "접근성", "ir"], "display:none은 스크린리더도 못 읽음", ["a11y"]),
  sc("ellipsis", "말줄임 (한 줄 / 여러 줄)", `@mixin ellipsis($lines: 1) {
  overflow: hidden;
  @if $lines == 1 {
    white-space: nowrap;
    text-overflow: ellipsis;
  } @else {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: $lines;
  }
}

.card-title { @include ellipsis(2); }`, ["ellipsis", "말줄임", "...", "line clamp", "두 줄"]),
  sc("hover", "마우스 있는 기기에서만 hover", `@mixin hover {
  @media (hover: hover) and (pointer: fine) {
    &:hover { @content; }
  }
}

.btn {
  @include hover { background: #f2f4f6; }
}`, ["hover", "모바일 hover", "터치", "sticky hover"], "모바일에서 탭한 뒤 hover가 남는 문제 방지"),
  sc("focus", "포커스 링", `@mixin focus-ring($color: #3182f6) {
  &:focus-visible {
    outline: 2px solid $color;
    outline-offset: 2px;
  }
}

a, button { @include focus-ring; }`, ["focus", "focus-visible", "포커스", "outline", "접근성", "키보드"], "outline: none만 주고 끝내면 접근성 위반", ["a11y"]),
];

export const scss: Array<OptionItem | SnippetItem> = [...syntax, ...mixins];
