// 접근성 검사: AI 코드에서 실제로 반복해서 나온 것만 (docs/dev/fixtures로 검증한 뒤 추가).
// 일반 접근성 린트(axe · eslint-plugin-jsx-a11y)가 이미 잡는 기본 항목은 안 따라 해요. AI도 기본 ARIA는 잘 지켜서
import { mask, scanObjects, type Scope } from "./context";
import { scriptOnly, type Finding } from "./lint";
import { OPTION_SCOPES } from "./options";
import { tr } from "./messages";

export const A11Y_RULE_IDS = ["a11y-motion-stop"];

/** WCAG 2.2.2 Pause, Stop, Hide (KWCAG "정지 기능 제공"과 같은 내용) */
const PAUSE_STOP_HIDE = "https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html";

/** 객체 키 뒤 값의 첫 단어 (autoplay: false → "false", autoplay: { … } → "{", repeat: -1 → "-1") */
function valueAfter(masked: string, end: number): string {
  const m = /^\s*:\s*(-?[\w$.]+|\{)/.exec(masked.slice(end));
  return m?.[1] ?? "";
}

/** 정지 · 재생 버튼 글자 (버튼 안 글자 · aria-label · title) */
const PAUSE_WORD = /정지|일시\s*정지|멈춤|재생|\bpause\b|\bstop\b|\bplay\b/i;
/** 멈추는 호출 */
const STOP_CALL = /\.\s*(?:autoplay\s*\.\s*(?:stop|pause)|pause|stop|stopAuto)\s*\(|\bclearInterval\s*\(/g;
/** Slick 정지는 문자열 메서드 이름이라 문자열을 남긴 글자에서: $(el).slick('slickPause') (kenwheeler.github.io/slick Methods) */
const SLICK_PAUSE = /\.slick\([^;]{0,120}?["']slickPause["']/g;

/**
 * 사용자가 직접 멈출 수단이 있는지.
 * - 정지 · 재생 버튼(<button> 글자 · aria-label · title)
 * - click 처리 안에서 멈추는 호출
 * mouseenter · focusin · prefers-reduced-motion 안에서만 멈추는 건 아님 (마우스 · OS 설정 사용자만)
 */
export function hasPauseControl(text: string, masked: string, withStrings: string): boolean {
  // <button> · <a> 버튼: 글자 · aria-label · title · 안쪽 <img alt="정지"> (공공 사이트는 이미지 버튼이 흔함)
  for (const m of text.matchAll(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
    const attr = (name: string) => new RegExp(`${name}\\s*=\\s*["']([^"']*)`, "i").exec(m[2])?.[1];
    const alts = [...m[3].matchAll(/<img\b[^>]*\balt\s*=\s*["']([^"']*)/gi)].map((x) => x[1]).join(" ");
    const label = `${attr("aria-label") ?? ""} ${attr("title") ?? ""} ${m[3].replace(/<[^>]+>/g, "")} ${alts}`;
    if (PAUSE_WORD.test(label)) return true;
    // onclick="rollVisual.pause()" 같은 속성 처리
    if (/\bonclick\s*=\s*["'][^"']*\.(?:pause|stop|stopAuto)\s*\(/i.test(m[2])) return true;
  }
  // JSX aria-label={playing ? "정지" : "재생"} 같은 식
  if (/aria-label=\{[^}]*(?:정지|일시정지|재생|pause|play)/i.test(text)) return true;
  const stops = [...masked.matchAll(STOP_CALL), ...withStrings.matchAll(SLICK_PAUSE)];
  if (!stops.length) return false;
  for (const m of stops) {
    // 바로 앞 처리 함수가 click인지: 가장 가까운 이벤트 이름 ("click"은 문자열이라 문자열을 남긴 글자에서)
    const before = withStrings.slice(Math.max(0, m.index - 400), m.index);
    const events = [...before.matchAll(/\b(click|onclick|onClick|mouseenter|mouseover|mouseleave|focusin|focus|hover|matches|change)\b/g)];
    const last = events.at(-1)?.[1];
    if (last === "click" || last === "onclick" || last === "onClick") return true;
  }
  // 정지 · 재생 버튼에 click을 걸고 멈추는 함수를 따로 부르는 구조: $(".play, .stop").on("click", …) → swiperStop() → autoplay.stop()
  // 선택자 글자('.play, .stop' · '#btnPause') 또는 변수 이름(stopBtn) 바로 뒤에 click
  return /(?:['"][^'"]*(?:play|stop|pause|toggle)[^'"]*['"]\s*\)|\b\w*(?:play|stop|pause|toggle)\w*)\s*\.\s*(?:on\(\s*['"]click|click\(|addEventListener\(\s*['"]click|onclick\s*=)/i.test(withStrings);
}

/**
 * Swiper 인스턴스를 다른 함수에 넘기는지 (on: { init() { swiperOption(".sel", this) } }).
 * 다른 파일의 공통 함수가 정지 버튼을 붙이는 구조라 이 파일만 보고는 판단 못 함 → 안 띄움
 */
const HANDS_OFF_SWIPER = /\binit\s*(?::\s*function\s*)?\([^)]*\)\s*\{[^}]*\b\w+\s*\([^)]*\bthis\b/;

type Motion = { start: number; end: number; what: string; extra?: string };

/** 짝 맞는 } 위치 (masked 글자라 문자열 · 주석 속 괄호는 없음) */
function closeOf(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

/**
 * 롤링 · 슬라이드 타이머로 볼 이름. controller · scroll · enroll 속의 roll과, 각도를 뜻하는 rotate · rotation은 아님
 * (공개 저장소에서 AbortController 옆 시계 · 돌아가는 버튼을 롤링으로 잘못 본 것)
 */
const ROLLING = /(?<![a-zA-Z])[rR]oll|(?<=[a-z\d])Roll|slide(?!down|up|toggle|Down|Up|Toggle)|Slide(?!down|up|toggle|Down|Up|Toggle)|[tT]icker|[cC]arousel|[bB]anner|[aA]uto[rR]otat|[rR]otat(?:or|ing)|[mM]arquee|ROLL|SLIDE|TICKER|CAROUSEL|BANNER|MARQUEE/;

/** 자동으로 움직이는 것들의 위치 (Swiper autoplay · GSAP repeat: -1 · 롤링 setInterval · <video autoplay>) */
function motions(text: string, masked: string): Motion[] {
  const out: Motion[] = [];
  if (/swiper/i.test(text) || /gsap|TweenMax|TimelineMax/.test(text)) {
    const known = (scope: Scope) => OPTION_SCOPES.has(scope) || scope === "swiper" || scope === "swiper.autoplay";
    const objs = scanObjects(masked, known);
    for (const obj of objs) {
      if (obj.scope === "swiper" && !HANDS_OFF_SWIPER.test(masked)) {
        const key = obj.keys.find((k) => k.name === "autoplay");
        if (!key || valueAfter(masked, key.end) === "false") continue;
        const inner = objs.find((o) => o.scope === "swiper.autoplay" && o.keys.some((k) => k.start > key.end && k.start < key.end + 400));
        const noInteract = inner?.keys.some((k) => k.name === "disableOnInteraction" && valueAfter(masked, k.end) === "false");
        out.push({ start: key.start, end: key.end, what: tr("자동재생 슬라이드", "Autoplaying slider"), extra: noInteract ? tr("disableOnInteraction: false라 사용자가 조작해도 계속 넘어감", "disableOnInteraction: false keeps it moving after user interaction") : undefined });
      }
      if (obj.scope.startsWith("gsap")) {
        const key = obj.keys.find((k) => k.name === "repeat");
        if (key && valueAfter(masked, key.end) === "-1") out.push({ start: key.start, end: key.end, what: tr("끝없이 반복하는 애니메이션(repeat: -1)", "Endlessly repeating animation (repeat: -1)") });
      }
    }
  }
  // jQuery 슬라이더: $(el).slick({ autoplay: true }) · $(el).bxSlider({ auto: true })
  for (const call of masked.matchAll(/\.(slick|bxSlider)\s*\(\s*\{/g)) {
    const open = call.index + call[0].length - 1;
    const close = closeOf(masked, open);
    const body = masked.slice(open, close < 0 ? masked.length : close);
    if (call[1] === "slick") {
      const key = /\bautoplay\s*:\s*true\b/.exec(body);
      if (key) out.push({ start: open + key.index, end: open + key.index + "autoplay".length, what: tr("자동재생 슬라이드(Slick)", "Autoplaying slider (Slick)"), extra: tr("pauseOnHover · pauseOnFocus는 마우스 · 포커스가 있을 때만 잠깐 멈춤", "pauseOnHover and pauseOnFocus only pause while hovered or focused") });
    } else {
      const key = /\bauto\s*:\s*true\b/.exec(body);
      // autoControls: true면 bxSlider가 시작 · 정지 버튼을 만들어 줌. autoStart: false면 처음엔 안 움직임
      if (key && !/\bautoControls\s*:\s*true\b/.test(body) && !/\bautoStart\s*:\s*false\b/.test(body))
        out.push({ start: open + key.index, end: open + key.index + "auto".length, what: tr("자동재생 슬라이드(bxSlider)", "Autoplaying slider (bxSlider)"), extra: tr("autoControls: true면 시작 · 정지 버튼이 생김", "autoControls: true adds start and stop buttons") });
    }
  }
  // setInterval로 넘기는 롤링 · 슬라이드 (함수 이름 · 주변 글자에 roll · slide · ticker. next처럼 흔한 단어는 진행률 타이머에도 있어서 뺌)
  for (const m of masked.matchAll(/\bsetInterval\s*\(/g)) {
    // 앞뒤 글자 범위는 단어 경계까지 넓혀요 (slideDown이 slideDow로 잘려서 slide로 오인하던 문제)
    let from = Math.max(0, m.index - 300);
    let to = Math.min(masked.length, m.index + 200);
    while (from > 0 && /\w/.test(masked[from - 1])) from--;
    while (to < masked.length && /\w/.test(masked[to])) to++;
    const around = masked.slice(from, to);
    // slideDown · slideUp · slideToggle은 jQuery 펼치기 애니메이션 이름 (GNB 메뉴 타이머에 흔함)
    if (ROLLING.test(around)) out.push({ start: m.index, end: m.index + "setInterval".length, what: tr("자동으로 넘어가는 롤링(setInterval)", "Auto-rotating content (setInterval)") });
  }
  // <video autoplay> (controls가 없을 때: controls가 있으면 브라우저 정지 버튼)
  // 주석 처리한 <!-- <video autoplay> -->는 빼요 (위치는 그대로 두려고 공백으로)
  const markup = text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));
  for (const m of markup.matchAll(/<video\b[^>]*\bautoplay\b[^>]*>/gi)) {
    if (/\bcontrols\b/i.test(m[0])) continue;
    const at = m.index + m[0].search(/autoplay/i);
    out.push({ start: at, end: at + "autoplay".length, what: tr("자동재생 동영상(controls 없음)", "Autoplaying video (no controls)") });
  }
  return out;
}

/** 자동으로 움직이는데 사용자가 멈출 수단 없음 (AI 60파일 중 15건 · 10건 해당). 버튼이 다른 파일에 있을 수 있어서 info */
function motionStop(text: string, masked: string, withStrings: string, included: string[]): Finding[] {
  const list = motions(text, masked);
  if (!list.length || hasPauseControl(text, masked, withStrings)) return [];
  // 정지 버튼이 include한 파일에 있는 경우 (JSP 공통 조각)
  if (included.some((t) => hasPauseControl(t, mask(scriptOnly(t)), mask(scriptOnly(t), true)))) return [];
  return list.map((m) => ({
    start: m.start,
    end: m.end,
    severity: "info" as const,
    code: "a11y-motion-stop",
    message: tr(
      `${m.what}에 정지 · 재생 버튼 없음${m.extra ? `. ${m.extra}` : ""}. 마우스 올림 · OS 설정(reduced-motion)만으로는 부족, 키보드 · 스크린리더 사용자도 멈출 수 있어야 함 (KWCAG 정지 기능 제공 · WCAG 2.2.2)`,
      `${m.what} has no pause/play control${m.extra ? `. ${m.extra}` : ""}. Keyboard and screen reader users need a way to stop it (WCAG 2.2.2)`
    ),
    docsUrl: PAUSE_STOP_HIDE,
  }));
}

/**
 * 파일 전체 접근성 검사. text는 원래 글자(마크업의 <button> · <video>용), script는 코드 부분
 * (마크업이면 scriptOnly 결과, 위치는 같음). 코드 판단은 script를 mask한 글자로
 */
export function a11yFindings(text: string, script: string = text, included: string[] = []): Finding[] {
  return motionStop(text, mask(script), mask(script, true), included);
}
