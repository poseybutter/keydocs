/**
 * VS Code 사이드바(Webview View) 안에서 열렸을 때 확장과 주고받는 창구.
 * 웹·크롬 확장에서는 acquireVsCodeApi가 없어서 전부 아무 일도 안 해요.
 * IntelliJ 플러그인(intellij/)도 JCEF 패널에 같은 이름의 acquireVsCodeApi를 넣어서 이 창구를 그대로 써요
 *
 * - 저장: 확장이 globalState 값을 <meta name="keydocs-state">에 넣어 줘요 (인라인 스크립트는 CSP로 막아서 meta).
 *   load는 그걸 동기로 읽고, save는 확장에 보내서 globalState에 써요 (webview localStorage는 지워질 수 있어서)
 * - 넣기: 복사 버튼 대신 { type: "insert", id } → 확장이 커서 위치에 넣고 { type: "inserted", ok } 답장
 */
import type { Tool } from "../types/item";

type VsCodeApi = { postMessage(msg: unknown): void };
declare const acquireVsCodeApi: (() => VsCodeApi) | undefined;

// acquireVsCodeApi는 한 번만 부를 수 있어서 모듈에서 한 번만
const api: VsCodeApi | undefined = typeof acquireVsCodeApi === "function" ? acquireVsCodeApi() : undefined;

export const isVscode = (): boolean => api !== undefined;

let state: Record<string, unknown> | undefined;
/** 확장이 넣어 준 저장값. 없거나 깨졌으면 빈 객체 */
export function hostState(): Record<string, unknown> {
  if (state) return state;
  try {
    const raw = document.querySelector<HTMLMetaElement>('meta[name="keydocs-state"]')?.content;
    state = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    state = {};
  }
  return state;
}

export function hostSave(key: string, value: unknown): void {
  hostState()[key] = value;
  api?.postMessage({ type: "save", key, value });
}

/** 항목을 지금 편집기 커서 위치에 넣기 (넣는 코드는 확장이 id로 정해요: VS Code 확장 pick.ts와 같은 규칙) */
export function hostInsert(id: string, text: string): void {
  api?.postMessage({ type: "insert", id, text });
}

/**
 * 지금 편집기 상황 (확장 → 사이드바). 파일 · 커서가 바뀔 때마다 보내요. 계산은 vscode/src/editorContext.ts
 * - scope · scopeIds: 커서가 옵션 객체의 키 자리면 그 객체("swiper.autoplay")와 아직 안 적은 옵션 id
 * - cats: 이 파일에 맞는 카테고리 (import · new Swiper 같은 흔적 → 없으면 파일 종류)
 * - versions: 이 파일이 쓰는 버전: node_modules · 페이지 <script> · keydocs.json ("11.2.6", 메이저만 알면 "11.999.999")
 */
export type EditorContext = {
  hasEditor: boolean;
  os: "mac" | "win";
  tool: Tool; // IntelliJ 플러그인(intellij/)은 "intellij"
  /** IntelliJ만: IDE에서 지금 쓰는 키맵. other(Eclipse 등)는 데이터가 없어서 기본 키맵으로 보여주고 안내 */
  keymap?: "vscode" | "default" | "other";
  keymapName?: string;
  scope?: string;
  scopeIds: string[];
  /** 커서가 놓인 이름의 항목 (autoplay: · .closest( …). 사이드바 맨 위에 설명을 펼쳐요. 계산은 vscode/src/cursorItem.ts */
  focusId?: string;
  cats: string[];
  versions: Partial<Record<string, string>>;
};

export type HostReply = { type: "inserted"; ok: boolean } | { type: "context"; ctx: EditorContext };

/** 확장이 보낸 메시지 받기. 해제 함수 반환 */
export function onHostMessage(fn: (msg: HostReply) => void): () => void {
  const h = (e: MessageEvent<HostReply>) => {
    if (e.data && typeof e.data === "object" && "type" in e.data) fn(e.data);
  };
  window.addEventListener("message", h);
  return () => window.removeEventListener("message", h);
}

/** 사이드바가 그려지면 확장에 지금 상황을 달라고 해요 (확장이 먼저 보내면 아직 안 들을 수 있어서) */
export const hostReady = () => api?.postMessage({ type: "ready" });
/** Esc: 편집기로 포커스 돌려주기 */
export const hostFocusEditor = () => api?.postMessage({ type: "focusEditor" });

/** VS Code 테마 종류(body class) → 우리 data-theme. 테마를 바꾸면 VS Code가 class를 바꿔서 지켜봐요 */
export function syncVscodeTheme(): void {
  const apply = () => {
    const c = document.body.classList;
    const dark = c.contains("vscode-dark") || (c.contains("vscode-high-contrast") && !c.contains("vscode-high-contrast-light"));
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  };
  apply();
  new MutationObserver(apply).observe(document.body, { attributes: true, attributeFilter: ["class"] });
}
