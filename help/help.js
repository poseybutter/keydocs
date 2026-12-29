// 도움말 페이지 동작: 데모 재생 버튼 · 목차에서 지금 보는 곳 표시
import demoEn from "./img/demo-en.gif";
import demoKo from "./img/demo-ko.gif";
import jspEn from "./img/jsp-en.gif";
import jspKo from "./img/jsp-ko.gif";
import searchEn from "./img/search-en.gif";
import searchKo from "./img/search-ko.gif";
import completeEn from "./img/complete-en.gif";
import completeKo from "./img/complete-ko.gif";
import sidebarEn from "./img/sidebar-en.gif";
import sidebarKo from "./img/sidebar-ko.gif";
import retroEn from "./img/retro-en.gif";
import retroKo from "./img/retro-ko.gif";
import fixEn from "./img/fix-en.gif";
import fixKo from "./img/fix-ko.gif";

const LANG = document.documentElement.lang === "ko" ? "ko" : "en";
const TEXT = {
  en: { play: "Play demo", stop: "Stop demo" },
  ko: { play: "데모 재생", stop: "데모 정지" },
}[LANG];

/** data-demo 이름 → GIF · 한 번 길이(ms) */
const DEMOS = {
  intro: { en: demoEn, ko: demoKo, ms: 23000 },
  jsp: { en: jspEn, ko: jspKo, ms: 10500 },
  fix: { en: fixEn, ko: fixKo, ms: 13000 },
  search: { en: searchEn, ko: searchKo, ms: 6500 },
  complete: { en: completeEn, ko: completeKo, ms: 7800 },
  sidebar: { en: sidebarEn, ko: sidebarKo, ms: 9500 },
  retro: { en: retroEn, ko: retroKo, ms: 9100 },
};

/** 자동 재생 없이 버튼으로만 시작 · 정지 (keydocs가 지적하는 규칙을 우리도 지키기) */
function setupDemo(button) {
  const demo = DEMOS[button.dataset.demo];
  const image = button.parentElement.querySelector("img");
  const still = image.src;
  let timer;

  const show = (src, label) => {
    clearTimeout(timer);
    image.src = src;
    button.textContent = label;
  };
  const end = () => show(still, TEXT.play);
  const start = () => {
    // 주소가 같으면 GIF가 처음부터 다시 돌지 않아서 매번 다르게
    show(`${demo[LANG]}?t=${Date.now()}`, TEXT.stop);
    timer = setTimeout(end, demo.ms);
  };

  button.addEventListener("click", () => (image.src === still ? start() : end()));
}

/** 지금 읽는 섹션을 목차에 표시. 기준선(고정된 상단 바 아래)을 지난 마지막 섹션 */
function setupToc() {
  const LINE = 140;
  const toc = document.querySelector(".toc");
  const items = [...toc.querySelectorAll("a")].map((link) => ({ link, section: document.querySelector(link.hash) }));
  let current;

  const find = () => {
    const passed = items.filter(({ section }) => section.getBoundingClientRect().top <= LINE);
    const { scrollHeight, scrollTop, clientHeight } = document.documentElement;
    if (scrollTop + clientHeight < scrollHeight - 2) return passed.at(-1) ?? items[0];
    // 맨 아래에서는 짧은 섹션이 기준선까지 못 올라와요: 방금 누른 목차가 화면에 있으면 그것, 아니면 마지막
    const clicked = items.find(({ link }) => link.hash === location.hash);
    return clicked && !passed.slice(0, -1).includes(clicked) ? clicked : items.at(-1);
  };

  const update = () => {
    const next = find();
    if (next === current) return;
    current?.link.removeAttribute("aria-current");
    next.link.setAttribute("aria-current", "location");
    current = next;
    // 목차가 길어 따로 스크롤될 때 지금 항목이 보이게 (페이지는 안 움직이게 목차만)
    const { offsetTop, offsetHeight } = next.link;
    if (offsetTop < toc.scrollTop || offsetTop + offsetHeight > toc.scrollTop + toc.clientHeight) toc.scrollTop = offsetTop - toc.clientHeight / 2;
  };

  let waiting = false;
  const schedule = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      update();
    });
  };
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  addEventListener("hashchange", schedule);
  update();
}

document.querySelectorAll("[data-demo]").forEach(setupDemo);
setupToc();
