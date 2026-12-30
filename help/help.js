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

const DEMOS = {
  intro: { en: demoEn, ko: demoKo, ms: 23000 },
  jsp: { en: jspEn, ko: jspKo, ms: 10500 },
  fix: { en: fixEn, ko: fixKo, ms: 13000 },
  search: { en: searchEn, ko: searchKo, ms: 6500 },
  complete: { en: completeEn, ko: completeKo, ms: 7800 },
  sidebar: { en: sidebarEn, ko: sidebarKo, ms: 9500 },
  retro: { en: retroEn, ko: retroKo, ms: 9100 },
};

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
    // GIF를 처음부터 재생하기 위한 주소 변경
    show(`${demo[LANG]}?t=${Date.now()}`, TEXT.stop);
    timer = setTimeout(end, demo.ms);
  };

  button.addEventListener("click", () => (image.src === still ? start() : end()));
}

function setupToc() {
  const LINE = 140;
  const toc = document.querySelector(".toc");
  const items = [...toc.querySelectorAll("a")].map((link) => ({ link, section: document.querySelector(link.hash) }));
  let current;

  const find = () => {
    const passed = items.filter(({ section }) => section.getBoundingClientRect().top <= LINE);
    const { scrollHeight, scrollTop, clientHeight } = document.documentElement;
    if (scrollTop + clientHeight < scrollHeight - 2) return passed.at(-1) ?? items[0];
    // 짧은 마지막 섹션이 기준선에 못 닿는 경우 대응
    const clicked = items.find(({ link }) => link.hash === location.hash);
    return clicked && !passed.slice(0, -1).includes(clicked) ? clicked : items.at(-1);
  };

  const update = () => {
    const next = find();
    if (next === current) return;
    current?.link.removeAttribute("aria-current");
    next.link.setAttribute("aria-current", "location");
    current = next;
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
