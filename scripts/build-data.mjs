// src/data → generated/keydocs.json (원본은 src/data, JSON 직접 수정 금지)
import { createServer } from "vite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

// JSON 구조 변경 시 증가
const SCHEMA_VERSION = 1;

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { allItems } = await server.ssrLoadModule("/src/data/index.ts");
const { categories } = await server.ssrLoadModule("/src/data/categories.ts");
await server.close();

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
// 같은 데이터면 같은 파일이 나오도록 날짜 제외
const out = { schemaVersion: SCHEMA_VERSION, dataVersion: pkg.version, categories, items: allItems };

mkdirSync("generated", { recursive: true });
const json = JSON.stringify(out, null, 2) + "\n";
writeFileSync("generated/keydocs.json", json);
const unverified = allItems.filter((i) => !i.verified).length;
console.log(`✓ generated/keydocs.json (${allItems.length}개, 미확인 ${unverified}개, ${(json.length / 1024).toFixed(0)} KB)`);
