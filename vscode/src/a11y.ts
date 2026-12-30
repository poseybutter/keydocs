// 접근성 검사. 일반 린트(axe · jsx-a11y)가 잡는 항목 제외
import { mask, scanObjects, type Scope } from "./context";
import { scriptOnly, type Finding } from "./lint";
import { OPTION_SCOPES } from "./options";
import { tr } from "./messages";

export const A11Y_RULE_IDS = ["a11y-motion-stop"];

/** WCAG 2.2.2 = KWCAG "정지 기능 제공" */
const PAUSE_STOP_HIDE = "https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html";

function valueAfter(masked: string, end: number): string {
  const m = /^\s*:\s*(-?[\w$.]+|\{)/.exec(masked.slice(end));
  return m?.[1] ?? "";
}

const PAUSE_WORD = /정지|일시\s*정지|멈춤|재생|\bpause\b|\bstop\b|\bplay\b/i;
const STOP_CALL = /\.\s*(?:autoplay\s*\.\s*(?:stop|pause)|pause|stop|stopAuto)\s*\(|\bclearInterval\s*\(/g;
/** Slick 정지는 문자열 메서드라 문자열을 포함해 검색 */
const SLICK_PAUSE = /\.slick\([^;]{0,120}?["']slickPause["']/g;

/** 마우스 올림 · 포커스 · prefers-reduced-motion만으로 멈추는 경우는 불인정 */
export function hasPauseControl(text: string, masked: string, withStrings: string): boolean {
  // 공공 사이트에 흔한 이미지 버튼(alt="정지") 포함
  for (const m of text.matchAll(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
    const attr = (name: string) => new RegExp(`${name}\\s*=\\s*["']([^"']*)`, "i").exec(m[2])?.[1];
    const alts = [...m[3].matchAll(/<img\b[^>]*\balt\s*=\s*["']([^"']*)/gi)].map((x) => x[1]).join(" ");
    const label = `${attr("aria-label") ?? ""} ${attr("title") ?? ""} ${m[3].replace(/<[^>]+>/g, "")} ${alts}`;
    if (PAUSE_WORD.test(label)) return true;
    if (/\bonclick\s*=\s*["'][^"']*\.(?:pause|stop|stopAuto)\s*\(/i.test(m[2])) return true;
  }
  // JSX: aria-label={playing ? "정지" : "재생"}
  if (/aria-label=\{[^}]*(?:정지|일시정지|재생|pause|play)/i.test(text)) return true;
  const stops = [...masked.matchAll(STOP_CALL), ...withStrings.matchAll(SLICK_PAUSE)];
  if (!stops.length) return false;
  for (const m of stops) {
    const before = withStrings.slice(Math.max(0, m.index - 400), m.index);
    const events = [...before.matchAll(/\b(click|onclick|onClick|mouseenter|mouseover|mouseleave|focusin|focus|hover|matches|change)\b/g)];
    const last = events.at(-1)?.[1];
    if (last === "click" || last === "onclick" || last === "onClick") return true;
  }
  // 정지 버튼 click에서 별도 함수를 호출하는 구조
  return /(?:['"][^'"]*(?:play|stop|pause|toggle)[^'"]*['"]\s*\)|\b\w*(?:play|stop|pause|toggle)\w*)\s*\.\s*(?:on\(\s*['"]click|click\(|addEventListener\(\s*['"]click|onclick\s*=)/i.test(withStrings);
}

/** 다른 파일의 함수가 정지 버튼을 붙이는 구조라 판단 제외 */
const HANDS_OFF_SWIPER = /\binit\s*(?::\s*function\s*)?\([^)]*\)\s*\{[^}]*\b\w+\s*\([^)]*\bthis\b/;

type Motion = { start: number; end: number; what: string; extra?: string };

function closeOf(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

/** controller · scroll의 roll과 각도를 뜻하는 rotation 제외 */
const ROLLING = /(?<![a-zA-Z])[rR]oll|(?<=[a-z\d])Roll|slide(?!down|up|toggle|Down|Up|Toggle)|Slide(?!down|up|toggle|Down|Up|Toggle)|[tT]icker|[cC]arousel|[bB]anner|[aA]uto[rR]otat|[rR]otat(?:or|ing)|[mM]arquee|ROLL|SLIDE|TICKER|CAROUSEL|BANNER|MARQUEE/;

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
  for (const call of masked.matchAll(/\.(slick|bxSlider)\s*\(\s*\{/g)) {
    const open = call.index + call[0].length - 1;
    const close = closeOf(masked, open);
    const body = masked.slice(open, close < 0 ? masked.length : close);
    if (call[1] === "slick") {
      const key = /\bautoplay\s*:\s*true\b/.exec(body);
      if (key) out.push({ start: open + key.index, end: open + key.index + "autoplay".length, what: tr("자동재생 슬라이드(Slick)", "Autoplaying slider (Slick)"), extra: tr("pauseOnHover · pauseOnFocus는 마우스 · 포커스가 있을 때만 잠깐 멈춤", "pauseOnHover and pauseOnFocus only pause while hovered or focused") });
    } else {
      const key = /\bauto\s*:\s*true\b/.exec(body);
      // autoControls: 정지 버튼 자동 생성, autoStart: false: 처음부터 정지 상태
      if (key && !/\bautoControls\s*:\s*true\b/.test(body) && !/\bautoStart\s*:\s*false\b/.test(body))
        out.push({ start: open + key.index, end: open + key.index + "auto".length, what: tr("자동재생 슬라이드(bxSlider)", "Autoplaying slider (bxSlider)"), extra: tr("autoControls: true면 시작 · 정지 버튼이 생김", "autoControls: true adds start and stop buttons") });
    }
  }
  for (const m of masked.matchAll(/\bsetInterval\s*\(/g)) {
    // 단어가 잘려 오인되지 않도록 단어 경계까지 확장
    let from = Math.max(0, m.index - 300);
    let to = Math.min(masked.length, m.index + 200);
    while (from > 0 && /\w/.test(masked[from - 1])) from--;
    while (to < masked.length && /\w/.test(masked[to])) to++;
    const around = masked.slice(from, to);
    if (ROLLING.test(around)) out.push({ start: m.index, end: m.index + "setInterval".length, what: tr("자동으로 넘어가는 롤링(setInterval)", "Auto-rotating content (setInterval)") });
  }
  // 위치 유지를 위해 HTML 주석을 공백으로 치환
  const markup = text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));
  for (const m of markup.matchAll(/<video\b[^>]*\bautoplay\b[^>]*>/gi)) {
    if (/\bcontrols\b/i.test(m[0])) continue;
    const at = m.index + m[0].search(/autoplay/i);
    out.push({ start: at, end: at + "autoplay".length, what: tr("자동재생 동영상(controls 없음)", "Autoplaying video (no controls)") });
  }
  return out;
}

/** 정지 버튼이 다른 파일에 있을 수 있어 info */
function motionStop(text: string, masked: string, withStrings: string, included: string[]): Finding[] {
  const list = motions(text, masked);
  if (!list.length || hasPauseControl(text, masked, withStrings)) return [];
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

/** script는 마크업이면 scriptOnly() 결과 (위치 동일) */
export function a11yFindings(text: string, script: string = text, included: string[] = []): Finding[] {
  return motionStop(text, mask(script), mask(script, true), included);
}
