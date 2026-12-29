// engine.ts ↔ IntelliJ(KeydocsEngine.kt) 창구. 웹 페이지 안에서 돌고, 주고받는 건 전부 JSON 글자
import { createEngine } from "./engine";

type Bridge = {
  /** 여기 → Kotlin (KeydocsEngine이 페이지에 넣어 줌) */
  keydocsSend(json: string): void;
  keydocsReply(answers: [number, unknown][]): void;
  keydocsCall(id: number, method: "check" | "changed" | "ruleOff" | "upgrade", args: unknown[]): void;
  keydocsStart(roots: string[], lang: "ko" | "en"): void;
};
const w = globalThis as unknown as Bridge;

const waiting = new Map<number, (value: unknown) => void>();
let next = 0;
/** 한꺼번에 보낼 물음들. 하나씩 오가면 파일 수천 개를 훑을 때 느려요 */
let queue: { op: string; id: number; path: string }[] = [];
function flush() {
  w.keydocsSend(JSON.stringify({ op: "files", asks: queue }));
  queue = [];
}
/** 파일 창구에 묻고 답 기다리기. 못 읽으면 null → undefined */
function ask<T>(op: string, path: string): Promise<T | undefined> {
  return new Promise((ok) => {
    const id = ++next;
    waiting.set(id, (v) => ok((v ?? undefined) as T | undefined));
    if (queue.push({ op, id, path }) === 1) queueMicrotask(flush);
  });
}

w.keydocsReply = (answers) => {
  for (const [id, value] of answers) {
    waiting.get(id)?.(value);
    waiting.delete(id);
  }
};

w.keydocsStart = (roots, lang) => {
  const engine = createEngine(
    { readText: (p) => ask("read", p), readDir: (p) => ask("dir", p), listFiles: async (root) => (await ask<string[]>("list", root)) ?? [], listAll: async (root) => (await ask<string[]>("listAll", root)) ?? [] },
    roots,
    lang
  );
  w.keydocsCall = (id, method, args) => {
    const run = engine[method] as (...a: unknown[]) => Promise<unknown>;
    run(...args).then(
      (value) => w.keydocsSend(JSON.stringify({ op: "done", id, value })),
      (e) => w.keydocsSend(JSON.stringify({ op: "failed", id, error: String(e) }))
    );
  };
  w.keydocsSend(JSON.stringify({ op: "ready" }));
};
