// npm 없이 라이브러리 버전 알아내기: 파일로 넣은 라이브러리(jquery-1.12.3.min.js) · 파일 맨 위 주석(/*! jQuery v1.12.3) ·
// <script src="…/swiper@11/…"> CDN 주소. JSP · eGov · 정적 HTML 프로젝트용 (node_modules가 없어서 최신 기준으로 보면 소음이 90%)
// 근거는 파일 이름 · 라이브러리 자체 주석 · 주소에 적힌 숫자뿐 (추측 금지). vscode · Node 없이 글자만 다뤄요 (vitest)
import type { Library } from "../../src/types/item";
import { compareVersions } from "../../src/lib/version";

/** 주석 · 이름으로 버전을 알 수 있는 라이브러리 (React · Sass는 파일로 넣어 쓰는 경우가 드물어서 제외) */
export type VendorLib = Extract<Library, "jquery" | "gsap" | "swiper" | "lenis">;

/** 메이저만 적힌 주소(swiper@11)는 그 메이저의 마지막으로 봐요 → 11.x 중간에 들어온 옵션을 "없음"으로 잘못 띄우지 않게 */
const MAJOR_ONLY = (major: string) => `${major}.999.999`;

const V = String.raw`v?(\d+(?:\.\d+){0,2})`;

/**
 * 파일 이름 · 주소 → 버전. 라이브러리 이름 바로 뒤에 숫자가 와야 해요
 * (jquery-ui-1.12.1 · jquery.form-4.3.0 같은 플러그인은 이름 뒤가 숫자가 아니라서 안 걸림)
 */
const NAME_PATTERNS: [VendorLib, RegExp][] = [
  // cdnjs: /ajax/libs/<이름>/<버전>/  (GSAP 2는 /libs/gsap/2.1.3/TweenMax.min.js)
  ["jquery", new RegExp(String.raw`/libs/jquery/${V}/`, "i")],
  ["gsap", new RegExp(String.raw`/libs/gsap/${V}/`, "i")],
  ["swiper", new RegExp(String.raw`/libs/swiper/${V}/`, "i")],
  // npm CDN: jquery@3.7.1 · swiper@11 · lenis@1.1.18 · @studio-freight/lenis@1.0.42
  ["jquery", new RegExp(String.raw`(?:^|[/@])jquery@${V}(?![\d.])`, "i")],
  ["gsap", new RegExp(String.raw`(?:^|[/@])gsap@${V}(?![\d.])`, "i")],
  ["swiper", new RegExp(String.raw`(?:^|[/@])swiper@${V}(?![\d.])`, "i")],
  ["lenis", new RegExp(String.raw`(?:^|[/@])lenis@${V}(?![\d.])`, "i")],
  // 파일 이름: jquery-1.12.3.min.js · jquery.3.7.1.js · swiper-8.4.7.min.js · gsap-3.12.5.min.js
  ["jquery", new RegExp(String.raw`(?:^|/)jquery[-.]${V}(?:\.min|\.slim)*\.js`, "i")],
  ["gsap", new RegExp(String.raw`(?:^|/)gsap[-.]${V}(?:\.min)?\.js`, "i")],
  ["swiper", new RegExp(String.raw`(?:^|/)swiper(?:-bundle)?[-.]${V}(?:\.min)?\.js`, "i")],
];

export type Found = { lib: VendorLib; version: string };

/** 파일 경로 · <script src> 주소 → 라이브러리 버전 */
export function versionFromName(pathOrUrl: string): Found | undefined {
  const s = pathOrUrl.replace(/\\/g, "/").split(/[?#]/)[0];
  for (const [lib, re] of NAME_PATTERNS) {
    const v = re.exec(s)?.[1];
    if (v) return { lib, version: v.includes(".") ? v : MAJOR_ONLY(v) };
  }
  return undefined;
}

/** 파일 맨 위 주석 → 버전. 라이브러리가 직접 적어 둔 것만 (플러그인 주석 "requires jQuery v1.7+"는 x.y.z가 아니라서 안 걸림) */
const BANNERS: [VendorLib, RegExp][] = [
  ["jquery", /\bjQuery (?:JavaScript Library )?v(\d+\.\d+\.\d+)\b/],
  ["gsap", /\bGSAP (\d+\.\d+\.\d+)\b/],
  ["swiper", /\bSwiper (\d+\.\d+\.\d+)\b/],
];
/** GSAP 2 (TweenMax · TweenLite) 주석: VERSION: 2.1.3 */
const GSAP2 = /\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b[\s\S]*?\bVERSION:\s*(\d+\.\d+\.\d+)|\bVERSION:\s*(\d+\.\d+\.\d+)[\s\S]*?\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b/;

/** 첫 주석만 봐요 (본문 코드 속 글자에 안 걸리게) */
export function versionFromBanner(head: string): Found | undefined {
  const comment = /^\s*\/\*[\s\S]*?\*\//.exec(head.slice(0, 2000))?.[0];
  if (!comment) return undefined;
  for (const [lib, re] of BANNERS) {
    const v = re.exec(comment)?.[1];
    if (v) return { lib, version: v };
  }
  const m = GSAP2.exec(comment);
  if (m) return { lib: "gsap", version: m[1] ?? m[2] };
  return undefined;
}

/** 버전을 읽어 볼 만한 .js 파일 이름 (라이브러리 이름이 들어간 것만 열어요) */
export const isVendorCandidate = (name: string) => /\.js$/i.test(name) && /jquery|gsap|tween|swiper|lenis/i.test(name);

/** HTML · JSP 같은 마크업에서 <script src> 주소들 */
export function scriptSrcs(markup: string): string[] {
  return [...markup.matchAll(/<script\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
}

/** 주소 끝 경로 → 실제 파일 찾기용: ${contextPath}/resources/js/a.js · ../../resources/js/a.js → "resources/js/a.js" */
export function srcTail(src: string): string {
  return src
    .split(/[?#]/)[0]
    .replace(/\\/g, "/")
    .replace(/\$\{[^}]*\}|<%=[^%]*%>|\{\{[^}]*\}\}/g, "")
    .replace(/^[a-z]+:\/\/[^/]+/i, "")
    .split("/")
    .filter((p) => p && p !== "." && p !== "..")
    .join("/")
    .toLowerCase();
}

export type Evidence = Found & {
  /** script: 마크업에서 실제로 불러옴 · file: 폴더에 파일만 있음 */
  via: "script" | "file";
  /** 어디서 알았는지 (파일 경로 · 주소) */
  source: string;
};

export type Detected = Partial<Record<VendorLib, Evidence>>;

/**
 * 근거들 → 라이브러리마다 버전 하나.
 * 마크업에서 실제로 불러오는 것(script)이 있으면 그것만, 없으면 폴더의 파일(file).
 * 여러 개면 가장 낮은 버전 (높은 버전 기준으로 보면 옛 프로젝트에 "삭제됨"이 잘못 뜸 → 덜 띄우는 쪽)
 */
export function pickVersions(evidence: Evidence[]): Detected {
  const out: Detected = {};
  for (const lib of ["jquery", "gsap", "swiper", "lenis"] as VendorLib[]) {
    const mine = evidence.filter((e) => e.lib === lib);
    const pool = mine.some((e) => e.via === "script") ? mine.filter((e) => e.via === "script") : mine;
    const lowest = pool.reduce<Evidence | undefined>((a, e) => (!a || compareVersions(e.version, a.version) < 0 ? e : a), undefined);
    if (lowest) out[lib] = lowest;
  }
  return out;
}

/** 화면용: "11.999.999" → "11.x" */
export const shownVersion = (v: string) => v.replace(/\.999\.999$/, ".x");
