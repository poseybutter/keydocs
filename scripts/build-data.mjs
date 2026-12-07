// `npm run build:data`: src/data(TS)를 JSON 한 파일로 뽑아요 → generated/keydocs.json
// 웹 말고 다른 입구(VS Code 확장, MCP)가 같은 데이터를 읽게 하려는 것. 원본은 늘 src/data (JSON은 손으로 고치지 않기)
// keys() · docsUrl() 같은 헬퍼를 그대로 쓰려고 check-versions.mjs처럼 Vite로 TS를 불러와요 (의존성 없음)
import { createServer } from "vite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

// JSON 모양이 바뀌면 올리기 (읽는 쪽에서 확인용)
const SCHEMA_VERSION = 1;

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { allItems } = await server.ssrLoadModule("/src/data/index.ts");
const { categories } = await server.ssrLoadModule("/src/data/categories.ts");
await server.close();

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
// 날짜는 안 넣어요: 데이터가 같으면 파일도 같게
const out = { schemaVersion: SCHEMA_VERSION, dataVersion: pkg.version, categories, items: allItems };

mkdirSync("generated", { recursive: true });
const json = JSON.stringify(out, null, 2) + "\n";
writeFileSync("generated/keydocs.json", json);
const unverified = allItems.filter((i) => !i.verified).length;
console.log(`✓ generated/keydocs.json (${allItems.length}개, 미확인 ${unverified}개, ${(json.length / 1024).toFixed(0)} KB)`);
