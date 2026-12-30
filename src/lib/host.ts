import type { Tool } from "../types/item";

type VsCodeApi = { postMessage(msg: unknown): void };
declare const acquireVsCodeApi: (() => VsCodeApi) | undefined;

// 한 번만 호출 가능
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

export type EditorContext = {
  hasEditor: boolean;
  os: "mac" | "win";
  tool: Tool;
  keymap?: "vscode" | "default" | "other";
  keymapName?: string;
  scope?: string;
  scopeIds: string[];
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

export const hostReady = () => api?.postMessage({ type: "ready" });
export const hostFocusEditor = () => api?.postMessage({ type: "focusEditor" });

export function syncVscodeTheme(): void {
  const apply = () => {
    const c = document.body.classList;
    const dark = c.contains("vscode-dark") || (c.contains("vscode-high-contrast") && !c.contains("vscode-high-contrast-light"));
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  };
  apply();
  new MutationObserver(apply).observe(document.body, { attributes: true, attributeFilter: ["class"] });
}
