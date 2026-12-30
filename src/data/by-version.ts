export type VersionEdit = {
  before: string;
  from?: string;
  name?: string;
  title?: string;
  type?: string;
  default?: string;
  note?: string;
  code?: string;
  docsUrl?: string;
  en?: { title?: string; note?: string };
};

const SWIPER_HTML_OLD = `<div class="swiper-container">
  <div class="swiper-wrapper">
    <div class="swiper-slide">Slide 1</div>
    <div class="swiper-slide">Slide 2</div>
    <div class="swiper-slide">Slide 3</div>
  </div>
  <div class="swiper-pagination"></div>
  <div class="swiper-button-prev"></div>
  <div class="swiper-button-next"></div>
</div>`;

const swiperNav = (selector: string) => `const swiper = new Swiper("${selector}", {
  pagination: {
    el: ".swiper-pagination",
  },
  navigation: {
    nextEl: ".swiper-button-next",
    prevEl: ".swiper-button-prev",
  },
  $0
});`;

const LENIS_RAF = `const lenis = new Lenis({
  $0
});

function raf(time) {
  lenis.raf(time);
  requestAnimationFrame(raf);
}

requestAnimationFrame(raf);`;

const CLUB = "Club GSAP 전용 (npm 패키지에 없음)";
const CLUB_EN = "Club GSAP members only (not in the npm package)";

/** before가 낮은 것부터 */
export const VERSION_EDITS: Record<string, VersionEdit[]> = {
  "swiper-container-class": [{ before: "7.0.0", name: ".swiper-container", note: "" }],
  "swiper-grid": [{ before: "7.0.0", name: "slidesPerColumn · slidesPerColumnFill", note: "" }],
  "swiper-free": [{ before: "7.0.0", type: "boolean" }],
  "swiper-effect": [{ before: "7.0.0", type: '"slide" | "fade" | "cube" | "coverflow" | "flip"' }],
  "swiper-watch-overflow": [{ before: "7.0.0", default: "false" }],
  "swiper-autoplay-interaction": [{ before: "11.0.0", default: "true", note: "" }],
  "swiper-modules": [{ before: "7.0.0", from: "6.0.0", name: "SwiperCore.use()", type: "method" }],
  "swiper-lazy": [
    {
      before: "9.0.0",
      name: "lazy",
      type: "boolean | object",
      default: "false",
      note: "이미지에 swiper-lazy 클래스와 data-src 필요",
      en: { note: "Images need the swiper-lazy class and data-src" },
    },
  ],
  "swiper-loop": [
    { before: "9.0.0", note: "" },
    { before: "11.0.0", note: "슬라이드가 slidesPerView의 2배 이상 필요", en: { note: "Requires at least twice as many slides as slidesPerView" } },
  ],
  "swiper-sk-init": [{ before: "7.0.0", code: `const swiper = new Swiper(".swiper-container", {\n  $0\n});` }],
  "swiper-sk-nav": [
    { before: "6.0.0", code: swiperNav(".swiper-container"), note: "" },
    { before: "7.0.0", code: swiperNav(".swiper-container"), note: "npm에서는 SwiperCore.use([Navigation, Pagination]) 필요", en: { note: "With npm, call SwiperCore.use([Navigation, Pagination]) first" } },
  ],
  "swiper-sk-html": [{ before: "7.0.0", code: SWIPER_HTML_OLD }],
  "swiper-sk-import": [
    { before: "5.0.0", code: `import Swiper from "swiper";\nimport "swiper/dist/css/swiper.css";` },
    { before: "6.0.0", code: `import Swiper from "swiper";\nimport "swiper/css/swiper.css";` },
    {
      before: "7.0.0",
      code: `import SwiperCore, { Navigation, Pagination } from "swiper/core";\nimport "swiper/swiper-bundle.css";\n\nSwiperCore.use([Navigation, Pagination]);`,
    },
    {
      before: "10.0.0",
      code: `import Swiper, { Navigation, Pagination } from "swiper";\nimport "swiper/css";\nimport "swiper/css/navigation";\nimport "swiper/css/pagination";`,
    },
  ],

  "gsap-split": [{ before: "3.13.0", name: "new SplitText()", note: CLUB, en: { note: CLUB_EN } }],
  "gsap-smoother": [{ before: "3.13.0", from: "3.10.0", note: CLUB, en: { note: CLUB_EN } }],
  "gsap-sk-import": [{ before: "3.3.0", code: `import gsap from "gsap";` }],

  "lenis-package": [{ before: "1.0.0", name: "npm i @studio-freight/lenis", note: "" }],
  "lenis-sk-init": [{ before: "1.1.0", code: LENIS_RAF }],
  "lenis-sk-import": [
    { before: "1.0.0", code: `import Lenis from "@studio-freight/lenis";` },
    { before: "1.1.0", code: `import Lenis from "lenis";`, note: "1.0.43 이하는 @studio-freight/lenis", en: { note: "Use @studio-freight/lenis for 1.0.43 or earlier" } },
  ],

  "react-ref-prop": [
    { before: "19.0.0", name: "forwardRef", title: "부모에게 ref 전달받기", type: "method", note: "", docsUrl: "https://react.dev/reference/react/forwardRef", en: { title: "Expose a DOM node to the parent component" } },
  ],
  "react-context-provider": [{ before: "19.0.0", name: "<Context.Provider value={…}>", note: "", docsUrl: "https://react.dev/reference/react/createContext#provider" }],
  "react-create-root": [{ before: "18.0.0", name: "ReactDOM.render()", docsUrl: "https://17.reactjs.org/docs/react-dom.html#render" }],
  "react-strict-mode": [{ before: "18.0.0", note: "" }],

  "scss-import": [{ before: "1.80.0", note: "" }],
  "scss-math-div": [
    { before: "1.33.0", name: "/", title: "나누기", note: "괄호로 감싸기: ($a / 2)", en: { title: "Division", note: "Wrap it in parentheses: ($a / 2)" } },
    { before: "2.0.0", note: "/로 나누는 방식은 사용 중단 예정", en: { note: "Using / for division is deprecated" } },
  ],
  "scss-color-adjust": [
    { before: "1.79.0", note: "" },
    { before: "2.0.0", note: "lighten(), darken()은 사용 중단 예정", en: { note: "lighten() and darken() are deprecated" } },
  ],
  "scss-color-channel": [{ before: "2.0.0", note: "red(), hue(), lightness()는 사용 중단 예정", en: { note: "red(), hue() and lightness() are deprecated" } }],
  "scss-if": [{ before: "2.0.0", note: "" }],
};
