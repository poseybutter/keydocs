// npm 없는 프로젝트의 버전 찾기. 근거: 파일 이름 · 라이브러리 주석 · <script src> 주소
import type { Library } from "../../src/types/item";
import { compareVersions, shownVersion } from "../../src/lib/version";
import { includePaths } from "./include";
import type { Mixed, Use } from "./mixed";

export { shownVersion };

export type VendorLib = Extract<Library, "jquery" | "gsap" | "swiper" | "lenis">;

/** 메이저만 아는 버전은 마지막 버전으로 처리 (중간에 추가된 옵션의 오탐 방지) */
const MAJOR_ONLY = (major: string) => `${major}.999.999`;

const V = String.raw`v?(\d+(?:\.\d+){0,2})`;

/** jquery-ui-1.12.1 같은 플러그인 제외를 위해 이름 바로 뒤 숫자만 인정 */
const NAME_PATTERNS: [VendorLib, RegExp][] = [
  // cdnjs: /ajax/libs/<이름>/<버전>/
  ["jquery", new RegExp(String.raw`/libs/jquery/${V}/`, "i")],
  ["gsap", new RegExp(String.raw`/libs/gsap/${V}/`, "i")],
  ["swiper", new RegExp(String.raw`/libs/swiper/${V}/`, "i")],
  // npm CDN: swiper@11
  ["jquery", new RegExp(String.raw`(?:^|[/@])jquery@${V}(?![\d.])`, "i")],
  ["gsap", new RegExp(String.raw`(?:^|[/@])gsap@${V}(?![\d.])`, "i")],
  ["swiper", new RegExp(String.raw`(?:^|[/@])swiper@${V}(?![\d.])`, "i")],
  ["lenis", new RegExp(String.raw`(?:^|[/@])lenis@${V}(?![\d.])`, "i")],
  // 파일 이름: jquery-1.12.3.min.js
  ["jquery", new RegExp(String.raw`(?:^|/)jquery[-.]${V}(?:\.min|\.slim)*\.js`, "i")],
  ["gsap", new RegExp(String.raw`(?:^|/)gsap[-.]${V}(?:\.min)?\.js`, "i")],
  ["swiper", new RegExp(String.raw`(?:^|/)swiper(?:-bundle)?[-.]${V}(?:\.min)?\.js`, "i")],
];

export type Found = { lib: VendorLib; version: string };

export function versionFromName(pathOrUrl: string): Found | undefined {
  const s = pathOrUrl.replace(/\\/g, "/").split(/[?#]/)[0];
  for (const [lib, re] of NAME_PATTERNS) {
    const v = re.exec(s)?.[1];
    if (v) return { lib, version: v.includes(".") ? v : MAJOR_ONLY(v) };
  }
  return undefined;
}

/** "requires jQuery v1.7+" 같은 플러그인 주석 제외를 위해 x.y.z만 인정 */
const BANNERS: [VendorLib, RegExp][] = [
  ["jquery", /\bjQuery (?:JavaScript Library )?v(\d+\.\d+\.\d+)\b/],
  ["gsap", /\bGSAP (\d+\.\d+\.\d+)\b/],
  ["swiper", /\bSwiper (\d+\.\d+\.\d+)\b/],
];
const GSAP2 = /\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b[\s\S]*?\bVERSION:\s*(\d+\.\d+\.\d+)|\bVERSION:\s*(\d+\.\d+\.\d+)[\s\S]*?\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b/;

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

export const isVendorCandidate = (name: string) => /\.js$/i.test(name) && /jquery|gsap|tween|swiper|lenis/i.test(name);

export function scriptSrcsAt(markup: string): { src: string; start: number; end: number }[] {
  // JSP: src="<c:out value='${contextPath}' />/resources/js/a.js"
  return [...markup.matchAll(/<script\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/dgi)].map((m) => {
    const g = m[1] !== undefined ? 1 : 2;
    const [start, end] = m.indices![g]!;
    return { src: m[g]!, start, end };
  });
}

export const scriptSrcs = (markup: string): string[] => scriptSrcsAt(markup).map((s) => s.src);

/** 본문이 한 줄인 JSP가 많아 마크업 제외 */
const isMinified = (text: string) => !/^﻿?\s*</.test(text) && text.length > 5000 && text.length / text.split("\n").length > 500;

/** 회사 저작권 표시만 있는 팀 파일을 제외하기 위해 라이선스 이름만 확인 */
export function isExternalCode(text: string): boolean {
  if (isMinified(text)) return true;
  // 긴 라이선스 머리말 대응 (Kakao SDK 3,000자 이상)
  const comment = /^﻿?\s*\/\*[\s\S]*?\*\//.exec(text.slice(0, 8000))?.[0];
  if (!comment) return false;
  // FullCalendar 등 /*! 배너
  if (/^﻿?\s*\/\*!/.test(comment) && /\bv?\d+\.\d+\.\d+/.test(comment) && /https?:\/\/|\(c\)|Copyright/i.test(comment)) return true;
  if (/@license|Licensed under|MIT License|Apache License|BSD License|SPDX-License-Identifier|opensource\.org\/licenses|sheetjs\.com|\bSDK\b/i.test(comment)) return true;
  // 라이선스 문구 없이 이름 · 버전만 있는 라이브러리
  return /Ken Wheeler|bxSlider v\d|jQuery UI - v\d|Owl Carousel v\d|jQuery JavaScript Library v\d/i.test(comment);
}

/** swiper.js · gsap.js 등은 팀 코드에도 흔한 이름이라 제외 */
export const isLibraryFile = (path: string): boolean =>
  /(?:^|[\\/])(?:jquery(?:-\d[\d.]*)?|jquery-ui|jquery\.bxslider|owl\.carousel|swiper-bundle)(?:\.min)?\.js$/i.test(path);

export const isThirdParty = (path: string, text: string, markup: boolean, vendorDirs: Set<string>): boolean =>
  isExternalCode(text) || isLibraryFile(path) || (markup && isLibraryPage(path, vendorDirs));

/** "${contextPath}/resources/js/a.js" → "resources/js/a.js" */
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
  /** script: 페이지가 불러옴 · file: 파일만 존재 */
  via: "script" | "file";
  source: string;
};

export type Detected = Partial<Record<VendorLib, Evidence>>;

/** 라이브러리에 포함된 예제 · 문서 페이지 */
export function isLibraryPage(path: string, vendorDirs: Set<string>): boolean {
  const p = path.replace(/\\/g, "/").toLowerCase();
  const dir = p.slice(0, p.lastIndexOf("/"));
  if (vendorDirs.has(dir)) return true;
  // 프로젝트의 docs/ 제외를 위해 라이브러리 폴더 아래만 확인
  const m = /\/(?:examples?|demos?|samples?|docs?)\//.exec(p);
  if (!m) return false;
  const above = p.slice(0, m.index);
  return LIB_DIR.test(above + "/") || [...vendorDirs].some((v) => above.startsWith(v));
}

const LIB_DIR = /\/(?:js|scripts?|libs?|vendors?|plugins?|components?|third[-_]?party|external|assets\/js)\//;

export const vendorDirsOf = (vendors: Iterable<string>) =>
  new Set([...vendors].map((v) => v.replace(/\\/g, "/").toLowerCase()).map((v) => v.slice(0, v.lastIndexOf("/"))));

export const VENDOR_LIBS: VendorLib[] = ["jquery", "gsap", "swiper", "lenis"];

const lower = <T extends { version: string }>(a: T | undefined, b: T) => (!a || compareVersions(b.version, a.version) < 0 ? b : a);

/** 한 페이지에서는 낮은 버전이 안전한 기준 */
export function lowestPerLib<T extends Found>(found: T[]): Partial<Record<VendorLib, T>> {
  const out: Partial<Record<VendorLib, T>> = {};
  for (const f of found) out[f.lib] = lower(out[f.lib], f);
  return out;
}

/** 외부 예제 페이지의 영향을 피하기 위해 가장 많이 불러오는 버전 사용 */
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
  texts: Map<string, string>;
  isMarkup: (path: string) => boolean;
  vendors: Map<string, Found | undefined>;
  /** 상위 폴더 탐색 한계 */
  roots?: string[];
};

export type ProjectVersions = {
  /** 버전을 못 찾은 파일의 기본값 */
  fallback: Detected;
  resolveSrc(src: string): Found | undefined;
  /** 마크업: 자신의 <script> → include 조각 → include하는 페이지. 스크립트: 불러오는 페이지. 이후 상위 폴더 → 기본값. liveSrcs: 저장 전 주소 */
  versionsOf(path: string, liveSrcs?: string[]): Partial<Record<VendorLib, string>>;
  /** 버전이 하나면 제외 */
  mixedOf(path: string): Mixed;
  /** 사용하는 페이지가 없으면 빈 배열 */
  pagesOf(path: string): { page: string; versions: Partial<Record<VendorLib, string>> }[];
};

const keyOf = (path: string) => "/" + path.replace(/\\/g, "/").toLowerCase();

/** 훅이 재사용하도록 JSON으로 저장 가능한 형태 */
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

export const projectVersions = (input: VersionInput): ProjectVersions => versionsFromIndex(indexOf(input));

export function versionsFromIndex(ix: ProjectIndex): ProjectVersions {
  const vendors = new Map(ix.vendors.map(([p, f]) => [p, f ?? undefined] as const));
  const pages = new Map(ix.pages);
  const vendorKeys = [...vendors.keys()].map((path) => ({ path, key: keyOf(path) }));
  const fileKeys = ix.scripts.map((path) => ({ path, key: keyOf(path) }));

  /** 컨텍스트 경로(/app)를 한 칸씩 제거하며 비교 (최소 2칸) */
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

  // 검사 시작 폴더와 그 위 제외
  const roots = ix.roots.map((r) => keyOf(r).replace(/\/$/, ""));
  const dirOf = (key: string) => key.slice(0, key.lastIndexOf("/"));
  const isRootOrAbove = (dir: string) => dir === "" || roots.some((r) => r === dir || r.startsWith(dir + "/"));
  const underDir = new Map<string, Found[]>();
  for (const [path, found] of vendors) {
    if (!found) continue;
    for (let d = dirOf(keyOf(path)); !isRootOrAbove(d); d = dirOf(d)) underDir.set(d, [...(underDir.get(d) ?? []), found]);
  }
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
  /** 같으면 낮은 버전 */
  const mostUsed = (count: Map<string, number>) =>
    [...count].reduce((x, y) => (y[1] > x[1] || (y[1] === x[1] && compareVersions(y[0], x[0]) < 0) ? y : x))[0];

  const nearestFiles = (path: string): Partial<Record<VendorLib, string>> => {
    for (let d = dirOf(keyOf(path)); !isRootOrAbove(d); d = dirOf(d)) {
      const hit = underDir.get(d);
      if (hit) return asMap(hit);
    }
    return {};
  };

  /** 외부 에디터의 jQuery보다 페이지가 불러오는 버전 우선 */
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

  // 이름이 같은 조각은 가장 가까운 파일 사용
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
      // 같은 이름과 구분하기 위해 폴더 이름 추가
      const tail = target.includes("/") ? target : `${dirOf(keyOf(path)).split("/").pop()}/${target}`;
      const hits = hitsByTail(tail, pageKeys).filter((h) => h !== path);
      if (!hits.length) continue;
      const hit = hits.reduce((x, y) => (sharedDirs(path, y) > sharedDirs(path, x) ? y : x));
      parts.set(path, [...(parts.get(path) ?? []), hit]);
      includers.set(hit, [...(includers.get(hit) ?? []), path]);
    }
  }
  const loadedBy = (path: string, seen = new Set<string>()): Found[] => {
    if (seen.has(path)) return [];
    seen.add(path);
    return [...(pageOwn.get(path) ?? []), ...(parts.get(path) ?? []).flatMap((p) => loadedBy(p, seen))];
  };
  const loadedAround = (path: string, seen = new Set<string>()): Found[] => {
    if (seen.has(path)) return [];
    seen.add(path);
    return (includers.get(path) ?? []).flatMap((p) => [...loadedBy(p), ...loadedAround(p, seen)]);
  };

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
      // 뒤에 오는 값 우선
      return { ...base, ...(isPage ? nearestPages(path) : nearestFiles(path)), ...asMap(around), ...asMap(inside), ...asMap(own) };
    },
  };
}
