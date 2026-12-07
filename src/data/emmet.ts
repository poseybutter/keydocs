import type { SnippetItem } from "../types/item";

const e = (id: string, title: string, code: string, preview: string, keywords: string[], note?: string, lang: SnippetItem["lang"] = "emmet"): SnippetItem => ({
  kind: "snippet",
  verified: true,
  category: "emmet",
  id: `emmet-${id}`,
  title,
  lang,
  code,
  preview,
  keywords,
  note,
});

export const emmet: SnippetItem[] = [
  e("boilerplate", "HTML 기본 구조", "!", `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
</head>
<body>

</body>
</html>`, ["boilerplate", "doctype", "html5", "기본 틀"], "lang은 ko로 바꾸기"),
  e("wrap", "래퍼 + 이너", ".wrap>.inner", `<div class="wrap">
  <div class="inner"></div>
</div>`, ["div", "class", "자식", "중첩"]),
  e("numbered", "번호 붙은 리스트", "ul>li.item$*3", `<ul>
  <li class="item1"></li>
  <li class="item2"></li>
  <li class="item3"></li>
</ul>`, ["반복", "번호", "numbering", "$"]),
  e("menu", "링크 메뉴", 'ul>li*3>a[href="#"]', `<ul>
  <li><a href="#"></a></li>
  <li><a href="#"></a></li>
  <li><a href="#"></a></li>
</ul>`, ["nav", "gnb", "메뉴", "링크"]),
  e("layout", "페이지 레이아웃", "(header>nav)+main+footer", `<header>
  <nav></nav>
</header>
<main></main>
<footer></footer>`, ["그룹", "괄호", "layout", "레이아웃"]),
  e("text", "텍스트 넣기", 'a[href="#"]{더보기}', `<a href="#">더보기</a>`, ["텍스트", "중괄호", "내용"]),
  e("table", "표 (caption 포함)", "table>caption+thead>tr>th*3^^tbody>tr*2>td*3", `<table>
  <caption></caption>
  <thead>
    <tr>
      <th></th>
      <th></th>
      <th></th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td></td><td></td><td></td>
    </tr>
    <tr>
      <td></td><td></td><td></td>
    </tr>
  </tbody>
</table>`, ["table", "표", "테이블", "climb", "^"], "^는 한 단계 위로 올라감. caption은 웹 접근성 필수"),
  e("img", "이미지", "img", `<img src="" alt="">`, ["image", "이미지", "alt"]),
  e("input", "텍스트 입력", "input:t", `<input type="text" name="" id="">`, ["input", "form", "폼"]),
  e("lorem", "더미 텍스트", "lorem10", `Lorem ipsum dolor sit amet consectetur adipisicing elit. ...`, ["lorem", "더미", "placeholder"], "숫자가 단어 개수"),
  e("css-margin", "CSS: margin 두 값", "m10-20", `margin: 10px 20px;`, ["css", "margin", "여백"], undefined, "emmet"),
  e("css-width", "CSS: width 100%", "w100p", `width: 100%;`, ["css", "width", "퍼센트"]),
  e("css-flex", "CSS: display flex", "d:f", `display: flex;`, ["css", "flex", "플렉스"]),
  e("css-abs", "CSS: position absolute", "pos:a", `position: absolute;`, ["css", "position", "절대"]),
  e("css-radius", "CSS: border-radius", "bdrs8", `border-radius: 8px;`, ["css", "radius", "라운드"]),
];
