/** VS Code · IntelliJ 사이드바와의 통신 창구 (웹에서는 동작 없음). 저장값은 <meta name="keydocs-state">로 받고 globalState에 저장 */
import type { Tool } from "../types/item";

type VsCodeApi = { postMessage(msg: unknown): void };
declare const acquireVsCodeApi: (() => VsCodeApi) | undefined;

// acquireVsCodeApi는 한 번만 호출 가능
const api: VsCodeApi | undefined = typeof acquireVsCodeApi === "function" ? acquireVsCodeApi() : undefined;

export const isVscode = (): boolean => api !== undefined;

let state: Record<string, unknown> | undefined;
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

export function hostInsert(id: string, text: string): void {
  api?.postMessage({ type: "insert", id, text });
}

/** 확장이 보내는 편집기 상황 (계산: vscode/src/editorContext.ts). versions가 "11.999.999"면 메이저만 아는 상태 */
export type EditorContext = {
  hasEditor: boolean;
  os: "mac" | "win";
  tool: Tool;
  /** IntelliJ 전용. other(Eclipse 등)는 기본 키맵으로 표시 */
  keymap?: "vscode" | "default" | "other";
  keymapName?: string;
  scope?: string;
  scopeIds: string[];
  /** 커서가 놓인 이름의 항목 (계산: vscode/src/cursorItem.ts) */
  focusId?: string;
  cats: string[];
  versions: Partial<Record<string, string>>;
};

export type HostReply = { type: "inserted"; ok: boolean } | { type: "context"; ctx: EditorContext };

export function onHostMessage(fn: (msg: HostReply) => void): () => void {
  const h = (e: MessageEvent<HostReply>) => {
    if (e.data && typeof e.data === "object" && "type" in e.data) fn(e.data);
  };
  window.addEventListener("message", h);
  return () => window.removeEventListener("message", h);
}

/** 메시지 유실 방지를 위해 렌더링 후 요청 */
export const hostReady = () => api?.postMessage({ type: "ready" });
export const hostFocusEditor = () => api?.postMessage({ type: "focusEditor" });

/** 테마 변경 시 VS Code가 body class를 교체 */
export function syncVscodeTheme(): void {
  const apply = () => {
    const c = document.body.classList;
    const dark = c.contains("vscode-dark") || (c.contains("vscode-high-contrast") && !c.contains("vscode-high-contrast-light"));
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  };
  apply();
  new MutationObserver(apply).observe(document.body, { attributes: true, attributeFilter: ["class"] });
}
