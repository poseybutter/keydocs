// 첫 화면 데모: 자동 재생 없이 버튼으로만 시작 · 정지 (keydocs가 지적하는 규칙을 우리도 지키기)
import en from "./img/demo-en.gif";
import ko from "./img/demo-ko.gif";

const DEMO = {
  en: { gif: en, play: "Play demo", stop: "Stop demo" },
  ko: { gif: ko, play: "데모 재생", stop: "데모 정지" },
};
/** GIF 한 번 길이 (ms) */
const DURATION = 14500;

const button = document.querySelector("[data-demo]");
const image = button?.parentElement.querySelector("img");

if (button && image) {
  const { gif, play, stop } = DEMO[document.documentElement.lang === "ko" ? "ko" : "en"];
  const still = image.src;
  let timer;

  const show = (src, label) => {
    clearTimeout(timer);
    image.src = src;
    button.textContent = label;
  };
  const end = () => show(still, play);
  const start = () => {
    // 주소가 같으면 GIF가 처음부터 다시 돌지 않아서 매번 다르게
    show(`${gif}?t=${Date.now()}`, stop);
    timer = setTimeout(end, DURATION);
  };

  button.addEventListener("click", () => (image.src === still ? start() : end()));
}
