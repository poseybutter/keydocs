// npm 없이 라이브러리 버전 알아내기: 파일로 넣은 라이브러리(jquery-1.12.3.min.js) · 파일 맨 위 주석(/*! jQuery v1.12.3) ·
// <script src="…/swiper@11/…"> CDN 주소. JSP · eGov · 정적 HTML 프로젝트용 (node_modules가 없어서 최신 기준으로 보면 소음이 90%)
// 근거는 파일 이름 · 라이브러리 자체 주석 · 주소에 적힌 숫자뿐 (추측 금지). vscode · Node 없이 글자만 다뤄요 (vitest)
import type { Library } from "../../src/types/item";
import { compareVersions, shownVersion } from "../../src/lib/version";
import { includePaths } from "./include";
import type { Mixed, Use } from "./mixed";

/** 주석 · 이름으로 버전을 알 수 있는 라이브러리 (React · Sass는 파일로 넣어 쓰는 경우가 드물어서 제외) */
export { shownVersion };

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

/** HTML · JSP 같은 마크업에서 <script src> 주소 + 그 주소 글자 위치 (기준보다 낮은 버전 밑줄용) */
export function scriptSrcsAt(markup: string): { src: string; start: number; end: number }[] {
  // 큰따옴표 안에 작은따옴표가 올 수 있어요: src="<c:out value='${contextPath}' />/resources/js/a.js" (JSP · JSTL)
  return [...markup.matchAll(/<script\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/dgi)].map((m) => {
    const g = m[1] !== undefined ? 1 : 2;
    const [start, end] = m.indices![g]!;
    return { src: m[g]!, start, end };
  });
}

export const scriptSrcs = (markup: string): string[] => scriptSrcsAt(markup).map((s) => s.src);

/**
 * 압축 · 번들 결과: 줄 평균이 아주 긴 스크립트 (머리말 없는 뷰어 · 에디터 플러그인).
 * "<"로 시작하는 마크업은 제외: 본문을 한 줄로 붙여 넣은 팀 JSP가 흔해요
 */
const isMinified = (text: string) => !/^﻿?\s*</.test(text) && text.length > 5000 && text.length / text.split("\n").length > 500;

/**
 * 복사해 넣은 외부 라이브러리 · SDK인지 (맨 위 주석의 라이선스 문구). 팀 코드로 검사하지 않아요.
 * "Copyright 회사명"만 있는 팀 파일은 안 걸리게 라이선스 이름 · SDK 표기만 봐요
 */
export function isExternalCode(text: string): boolean {
  if (isMinified(text)) return true;
  // Apache 전문처럼 긴 머리말도 있어서 넉넉히 (Kakao SDK는 3,000자를 넘어요)
  const comment = /^﻿?\s*\/\*[\s\S]*?\*\//.exec(text.slice(0, 8000))?.[0];
  if (!comment) return false;
  // 압축해도 남기는 /*! 배너 + 버전 + 저작권 · 주소 (FullCalendar)
  if (/^﻿?\s*\/\*!/.test(comment) && /\bv?\d+\.\d+\.\d+/.test(comment) && /https?:\/\/|\(c\)|Copyright/i.test(comment)) return true;
  if (/@license|Licensed under|MIT License|Apache License|BSD License|SPDX-License-Identifier|opensource\.org\/licenses|sheetjs\.com|\bSDK\b/i.test(comment)) return true;
  // 라이선스 문구 없이 이름 · 버전만 적힌 라이브러리 머리말 (Slick 1.8.1은 아스키아트 + Author: Ken Wheeler)
  return /Ken Wheeler|bxSlider v\d|jQuery UI - v\d|Owl Carousel v\d|jQuery JavaScript Library v\d/i.test(comment);
}

/**
 * 라이브러리 원본으로만 쓰는 파일 이름 (jquery-3.7.1.js · jquery-ui.js · jquery.bxslider.min.js · swiper-bundle.js). 팀 코드로 검사 안 함.
 * swiper.js · gsap.js · slick.js · aos.js 같은 이름은 팀 초기화 코드에도 흔해서 이름으로 안 빼요 (원본이면 머리말 주석으로 isExternalCode가 뺌)
 */
export const isLibraryFile = (path: string): boolean =>
  /(?:^|[\\/])(?:jquery(?:-\d[\d.]*)?|jquery-ui|jquery\.bxslider|owl\.carousel|swiper-bundle)(?:\.min)?\.js$/i.test(path);

/** 팀 코드 검사 · 버전 근거에서 뺄 파일: 외부 코드 · 라이브러리 원본 · 라이브러리 예제 페이지 */
export const isThirdParty = (path: string, text: string, markup: boolean, vendorDirs: Set<string>): boolean =>
  isExternalCode(text) || isLibraryFile(path) || (markup && isLibraryPage(path, vendorDirs));

/** 주소 끝 경로 → 실제 파일 찾기용: ${contextPath}/resources/js/a.js · ../../resources/js/a.js → "resources/js/a.js" */
export function srcTail(src: string): string {
  return src
    .split(/[?#]/)[0]
    .replace(/\\/g, "/")
    .replace(/<%[\s\S]*?%>|<[^>]*>|\$\{[^}]*\}|\{\{[^}]*\}\}/g, "")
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
 * 라이브러리에 딸려 온 예제 · 데모 페이지인지 (amcharts/examples/index.html · jquery-ui-1.13.2/index.html).
 * 예제 · 데모 · 샘플 · 문서 폴더 안이거나, 같은 폴더에 라이브러리 파일(jquery-ui.js 등)이 있으면. 팀 코드 검사 · 버전 근거에서 빼요
 */
export function isLibraryPage(path: string, vendorDirs: Set<string>): boolean {
  const p = path.replace(/\\/g, "/").toLowerCase();
  const dir = p.slice(0, p.lastIndexOf("/"));
  if (vendorDirs.has(dir)) return true;
  // 예제 · 문서 폴더는 라이브러리 폴더 아래일 때만 (프로젝트 자체 docs/ · GitHub Pages 사이트는 검사)
  const m = /\/(?:examples?|demos?|samples?|docs?)\//.exec(p);
  if (!m) return false;
  const above = p.slice(0, m.index);
  return LIB_DIR.test(above + "/") || [...vendorDirs].some((v) => above.startsWith(v));
}

/** 라이브러리를 넣어 두는 폴더 이름 (resources/js/amcharts · plugins · component …) */
const LIB_DIR = /\/(?:js|scripts?|libs?|vendors?|plugins?|components?|third[-_]?party|external|assets\/js)\//;

/** isLibraryPage용: 라이브러리 파일이 있는 폴더들 (소문자 · / 구분) */
export const vendorDirsOf = (vendors: Iterable<string>) =>
  new Set([...vendors].map((v) => v.replace(/\\/g, "/").toLowerCase()).map((v) => v.slice(0, v.lastIndexOf("/"))));

export const VENDOR_LIBS: VendorLib[] = ["jquery", "gsap", "swiper", "lenis"];

const lower = <T extends { version: string }>(a: T | undefined, b: T) => (!a || compareVersions(b.version, a.version) < 0 ? b : a);

/** 같은 라이브러리 여러 개 → 가장 낮은 버전 (한 페이지 · 한 파일 안에서는 낮은 쪽 기준이 안전) */
export function lowestPerLib<T extends Found>(found: T[]): Partial<Record<VendorLib, T>> {
  const out: Partial<Record<VendorLib, T>> = {};
  for (const f of found) out[f.lib] = lower(out[f.lib], f);
  return out;
}

/**
 * 프로젝트 전체 기본 버전 (자기 페이지에서 버전을 못 알아낸 파일용).
 * 실제로 불러오는 것(script)이 있으면 가장 많이 불러오는 버전(같으면 낮은 쪽), 없으면 폴더의 파일 중 가장 낮은 버전.
 * "가장 낮은 버전"으로 하면 외부 라이브러리 예제 페이지 하나(jQuery 1.4)가 프로젝트 전체 검사를 꺼 버려서 많이 쓰는 쪽
 */
export function pickVersions(evidence: Evidence[]): Detected {
  const out: Detected = {};
  for (const lib of VENDOR_LIBS) {
    const scripts = evidence.filter((e) => e.lib === lib && e.via === "script");
    if (scripts.length) {
      const count = new Map<string, { n: number; e: Evidence }>();
      for (const e of scripts) {
        const c = count.get(e.version);
        count.set(e.version, { n: (c?.n ?? 0) + 1, e: c?.e ?? e });
      }
      out[lib] = [...count.values()].reduce((a, c) => (c.n > a.n || (c.n === a.n && compareVersions(c.e.version, a.e.version) < 0) ? c : a)).e;
      continue;
    }
    const files = evidence.filter((e) => e.lib === lib);
    const lowest = files.reduce<Evidence | undefined>(lower, undefined);
    if (lowest) out[lib] = lowest;
  }
  return out;
}

export type VersionInput = {
  /** 검사하는 파일 경로 → 글자 (마크업 · 스크립트) */
  texts: Map<string, string>;
  isMarkup: (path: string) => boolean;
  /** 라이브러리 파일 경로 → 이름 · 맨 위 주석으로 알아낸 버전 */
  vendors: Map<string, Found | undefined>;
  /** 검사 시작 폴더들. 가까운 라이브러리 찾기는 이 폴더 바로 아래까지만 올라가요 (프로젝트 전체가 섞이지 않게) */
  roots?: string[];
};

export type ProjectVersions = {
  /** 자기 페이지에서 못 알아낸 파일용 기본값 (pickVersions) */
  fallback: Detected;
  /** <script src> 주소 → 버전 (주소 · 가리키는 파일 주석) */
  resolveSrc(src: string): Found | undefined;
  /**
   * 파일 하나의 기준 버전. 앞에서 찾으면 그걸로:
   * 마크업은 자기 <script> → 끼워 넣은 파일의 <script> → 자기를 끼워 넣는 페이지(liveSrcs: 저장 전 편집 중인 글자의 주소) / 스크립트는 그 파일을 불러오는 페이지들(가장 낮은 쪽) → 가장 가까운 상위 폴더(페이지들이 많이 쓰는 버전 → 라이브러리 파일) → 프로젝트 기본값
   */
  versionsOf(path: string, liveSrcs?: string[]): Partial<Record<VendorLib, string>>;
  /** 버전이 다른 페이지들이 같이 쓰는 파일이면 라이브러리마다 그 버전들 (공통 JS · 끼워 넣는 조각). 하나로 같으면 빠짐 */
  mixedOf(path: string): Mixed;
  /** 이 파일을 쓰는 완성된 페이지마다 실제로 불러오는 버전 (아무도 안 쓰면 빈 배열) */
  pagesOf(path: string): { page: string; versions: Partial<Record<VendorLib, string>> }[];
};

const keyOf = (path: string) => "/" + path.replace(/\\/g, "/").toLowerCase();

/**
 * 버전 계산에 필요한 것만 뽑은 프로젝트 색인 (JSON으로 저장 가능 → 에이전트 훅이 파일 고칠 때마다 프로젝트 전체를 다시 안 읽게).
 * pages: 마크업 경로 → <script src> 주소들 · includes: 마크업 경로 → 끼워 넣는 파일들 · scripts: 스크립트 파일 경로 · vendors: 라이브러리 파일 → 버전
 */
export type ProjectIndex = { pages: [string, string[]][]; scripts: string[]; vendors: [string, Found | null][]; roots: string[]; includes?: [string, string[]][] };

export function indexOf(input: VersionInput): ProjectIndex {
  const pages: [string, string[]][] = [];
  const includes: [string, string[]][] = [];
  const scripts: string[] = [];
  for (const [path, text] of input.texts) {
    if (!input.isMarkup(path)) {
      scripts.push(path);
      continue;
    }
    pages.push([path, scriptSrcs(text)]);
    const paths = includePaths(text);
    if (paths.length) includes.push([path, paths]);
  }
  return { pages, includes, scripts, vendors: [...input.vendors].map(([p, f]) => [p, f ?? null]), roots: input.roots ?? [] };
}

/**
 * 프로젝트의 페이지별 라이브러리 버전.
 * 한 버전으로 프로젝트 전체를 보면 외부 예제 페이지 하나(jQuery 1.4)나 옛 페이지 때문에 새 페이지 검사가 꺼져서, 페이지마다 따로 봐요
 */
export const projectVersions = (input: VersionInput): ProjectVersions => versionsFromIndex(indexOf(input));

export function versionsFromIndex(ix: ProjectIndex): ProjectVersions {
  const vendors = new Map(ix.vendors.map(([p, f]) => [p, f ?? undefined] as const));
  const pages = new Map(ix.pages);
  const vendorKeys = [...vendors.keys()].map((path) => ({ path, key: keyOf(path) }));
  const fileKeys = ix.scripts.map((path) => ({ path, key: keyOf(path) }));

  /** 주소 끝 경로가 맞는 파일들 (앞의 컨텍스트 경로 /app 같은 건 한 칸씩 떼며 다시, 최소 2칸) */
  const hitsByTail = (src: string, keys: { path: string; key: string }[]) => {
    const parts = srcTail(src).split("/");
    for (let i = 0; i <= parts.length - 2; i++) {
      const tail = "/" + parts.slice(i).join("/");
      const hits = keys.filter((k) => k.key.endsWith(tail));
      if (hits.length) return hits.map((h) => h.path);
    }
    return [];
  };

  const resolved = new Map<string, Found | undefined>();
  const resolveSrc = (src: string): Found | undefined => {
    if (!resolved.has(src)) {
      const found =
        versionFromName(src) ??
        Object.values(lowestPerLib(hitsByTail(src, vendorKeys).flatMap((p) => vendors.get(p) ?? [])))[0];
      resolved.set(src, found);
    }
    return resolved.get(src);
  };

  /** 주소 → 가리키는 스크립트 파일. 페이지마다 같은 주소가 반복돼서 한 번만 찾아요 */
  const targets = new Map<string, string[]>();
  const targetsOf = (src: string) => {
    let hits = targets.get(src);
    if (!hits) targets.set(src, (hits = hitsByTail(src, fileKeys)));
    return hits;
  };

  const evidence: Evidence[] = [];
  const pageOwn = new Map<string, Found[]>();
  const consumers = new Map<string, string[]>();
  for (const [path, srcs] of pages) {
    const own: Found[] = [];
    for (const src of srcs) {
      const found = resolveSrc(src);
      if (found) {
        own.push(found);
        evidence.push({ ...found, via: "script", source: src });
      }
      for (const hit of targetsOf(src)) {
        const pagesOf = consumers.get(hit);
        if (pagesOf) pagesOf.push(path);
        else consumers.set(hit, [path]);
      }
    }
    pageOwn.set(path, own);
  }
  for (const [path, found] of vendors) if (found) evidence.push({ ...found, via: "file", source: path });

  const fallback = pickVersions(evidence);
  const base = Object.fromEntries(Object.values(fallback).map((e) => [e.lib, e.version])) as Partial<Record<VendorLib, string>>;
  const asMap = (found: Found[]) => Object.fromEntries(Object.values(lowestPerLib(found)).map((f) => [f.lib, f.version]));

  // 폴더 → 그 아래 라이브러리 파일 버전들 (검사 시작 폴더 자체 · 그 위는 빼요)
  const roots = ix.roots.map((r) => keyOf(r).replace(/\/$/, ""));
  const dirOf = (key: string) => key.slice(0, key.lastIndexOf("/"));
  const isRootOrAbove = (dir: string) => dir === "" || roots.some((r) => r === dir || r.startsWith(dir + "/"));
  const underDir = new Map<string, Found[]>();
  for (const [path, found] of vendors) {
    if (!found) continue;
    for (let d = dirOf(keyOf(path)); !isRootOrAbove(d); d = dirOf(d)) underDir.set(d, [...(underDir.get(d) ?? []), found]);
  }
  // 폴더 → 그 아래 페이지들이 불러오는 버전 (라이브러리마다 버전 → 페이지 수)
  const loadedUnder = new Map<string, Map<VendorLib, Map<string, number>>>();
  for (const [path, own] of pageOwn) {
    for (let d = dirOf(keyOf(path)); own.length && !isRootOrAbove(d); d = dirOf(d)) {
      const libs = loadedUnder.get(d) ?? new Map<VendorLib, Map<string, number>>();
      loadedUnder.set(d, libs);
      for (const { lib, version } of own) {
        const count = libs.get(lib) ?? new Map<string, number>();
        libs.set(lib, count.set(version, (count.get(version) ?? 0) + 1));
      }
    }
  }
  /** 많이 쓰는 버전, 같으면 낮은 쪽 */
  const mostUsed = (count: Map<string, number>) =>
    [...count].reduce((x, y) => (y[1] > x[1] || (y[1] === x[1] && compareVersions(y[0], x[0]) < 0) ? y : x))[0];

  /** 스크립트: 가장 가까운 상위 폴더에 있는 라이브러리 파일 (crosseditor/js/a.js → crosseditor/lib/jquery-1.7.2) */
  const nearestFiles = (path: string): Partial<Record<VendorLib, string>> => {
    for (let d = dirOf(keyOf(path)); !isRootOrAbove(d); d = dirOf(d)) {
      const hit = underDir.get(d);
      if (hit) return asMap(hit);
    }
    return {};
  };

  /**
   * <script>가 없는 조각 페이지: 라이브러리마다 가장 가까운 상위 폴더에서, 그 아래 페이지들이 실제로 불러오는 버전 → 없으면 라이브러리 파일.
   * (파일만 보면 공통 폴더에 같이 있는 외부 에디터의 jQuery 1.7을 집어요)
   */
  const nearestPages = (path: string): Partial<Record<VendorLib, string>> => {
    const out: Partial<Record<VendorLib, string>> = {};
    for (let d = dirOf(keyOf(path)); !isRootOrAbove(d); d = dirOf(d)) {
      const files = asMap(underDir.get(d) ?? []) as Partial<Record<VendorLib, string>>;
      const loaded = loadedUnder.get(d);
      for (const lib of VENDOR_LIBS) {
        const count = loaded?.get(lib);
        out[lib] ??= count ? mostUsed(count) : files[lib];
      }
    }
    return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
  };

  // 끼워 넣기: 페이지 → 조각들, 조각 → 끼워 넣는 페이지들. 같은 이름(inc/footer.jsp)이 여러 폴더에 있으면 가장 가까운 것
  const pageKeys = [...pages.keys()].map((path) => ({ path, key: keyOf(path) }));
  const sharedDirs = (x: string, y: string) => {
    const [p, q] = [keyOf(x).split("/"), keyOf(y).split("/")];
    let i = 0;
    while (i < p.length && p[i] === q[i]) i++;
    return i;
  };
  const parts = new Map<string, string[]>();
  const includers = new Map<string, string[]>();
  for (const [path, targets] of ix.includes ?? []) {
    for (const target of targets) {
      // 같은 폴더의 "footer.jsp"도 있어서 폴더 이름을 하나 붙여요
      const tail = target.includes("/") ? target : `${dirOf(keyOf(path)).split("/").pop()}/${target}`;
      const hits = hitsByTail(tail, pageKeys).filter((h) => h !== path);
      if (!hits.length) continue;
      const hit = hits.reduce((x, y) => (sharedDirs(path, y) > sharedDirs(path, x) ? y : x));
      parts.set(path, [...(parts.get(path) ?? []), hit]);
      includers.set(hit, [...(includers.get(hit) ?? []), path]);
    }
  }
  /** 페이지가 실제로 갖게 되는 것: 자기 <script> + 끼워 넣은 조각들의 <script> (안에서 또 끼워 넣은 것까지) */
  const loadedBy = (path: string, seen = new Set<string>()): Found[] => {
    if (seen.has(path)) return [];
    seen.add(path);
    return [...(pageOwn.get(path) ?? []), ...(parts.get(path) ?? []).flatMap((p) => loadedBy(p, seen))];
  };
  /** 조각을 끼워 넣는 페이지들이 가진 것 (조각이 또 조각 안에 있으면 위로) */
  const loadedAround = (path: string, seen = new Set<string>()): Found[] => {
    if (seen.has(path)) return [];
    seen.add(path);
    return (includers.get(path) ?? []).flatMap((p) => [...loadedBy(p), ...loadedAround(p, seen)]);
  };

  /** 파일을 결국 쓰는 완성된 페이지들: 조각이면 끼워 넣는 쪽으로 끝까지 올라가요 */
  const finalPages = (path: string): Set<string> => {
    const out = new Set<string>();
    const seen = new Set<string>();
    const todo = pages.has(path) ? [path] : [...(consumers.get(path) ?? [])];
    for (let p = todo.pop(); p !== undefined; p = todo.pop()) {
      if (seen.has(p)) continue;
      seen.add(p);
      const up = includers.get(p);
      if (up?.length) todo.push(...up);
      else out.add(p);
    }
    return out;
  };
  /** 완성된 페이지 → 라이브러리 버전. 공통 JS는 수천 페이지가 같이 써서 한 번만 계산 */
  const finals = new Map<string, Partial<Record<VendorLib, string>>>();
  const finalOf = (page: string) => {
    let found = finals.get(page);
    if (!found) finals.set(page, (found = asMap(loadedBy(page))));
    return found;
  };
  const mixedCache = new Map<string, Mixed>();
  const mixedFor = (path: string): Mixed => {
    const byLib = new Map<VendorLib, Map<string, Use>>();
    for (const page of finalPages(path)) {
      for (const [lib, version] of Object.entries(finalOf(page)) as [VendorLib, string][]) {
        const uses = byLib.get(lib) ?? new Map<string, Use>();
        byLib.set(lib, uses);
        const example = page.replace(/\\/g, "/");
        const use = uses.get(version);
        if (use) {
          use.pages++;
          if (example < use.example) use.example = example;
        } else uses.set(version, { version, pages: 1, example });
      }
    }
    return Object.fromEntries([...byLib].filter(([, uses]) => uses.size > 1).map(([lib, uses]) => [lib, [...uses.values()].sort((a, b) => compareVersions(a.version, b.version))]));
  };

  return {
    fallback,
    resolveSrc,
    pagesOf: (path) => [...finalPages(path)].map((page) => ({ page, versions: finalOf(page) })),
    mixedOf(path) {
      let found = mixedCache.get(path);
      if (!found) mixedCache.set(path, (found = mixedFor(path)));
      return found;
    },
    versionsOf(path, liveSrcs) {
      const isPage = !!liveSrcs || pages.has(path);
      const users = isPage ? [] : (consumers.get(path) ?? []);
      const own = isPage ? (liveSrcs ? liveSrcs.flatMap((src) => resolveSrc(src) ?? []) : (pageOwn.get(path) ?? [])) : users.flatMap((p) => pageOwn.get(p) ?? []);
      const inside = isPage ? (parts.get(path) ?? []).flatMap((p) => loadedBy(p)) : users.flatMap((p) => loadedBy(p));
      const around = (isPage ? [path] : users).flatMap((p) => loadedAround(p));
      // 뒤에 오는 것이 우선 (라이브러리마다 따로)
      return { ...base, ...(isPage ? nearestPages(path) : nearestFiles(path)), ...asMap(around), ...asMap(inside), ...asMap(own) };
    },
  };
}
