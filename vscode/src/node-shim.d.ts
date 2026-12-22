// cli.ts가 쓰는 Node API만 직접 선언 (@types/node 의존성 없이). 쓰는 API가 늘면 여기에 추가
declare module "node:fs/promises" {
  export function readFile(path: string, encoding: "utf8"): Promise<string>;
  export function readdir(path: string, options: { withFileTypes: true }): Promise<{ name: string; isDirectory(): boolean; isFile(): boolean }[]>;
  export function stat(path: string): Promise<{ isDirectory(): boolean; isFile(): boolean; size: number }>;
}

declare module "node:path" {
  export function join(...parts: string[]): string;
  export function resolve(...parts: string[]): string;
  export function dirname(path: string): string;
  export function relative(from: string, to: string): string;
  export function basename(path: string): string;
}

declare const process: {
  argv: string[];
  cwd(): string;
  exitCode: number | undefined;
  stdout: { write(text: string): boolean };
  stderr: { write(text: string): boolean };
};
