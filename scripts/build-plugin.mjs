// 설치 시 빌드가 없으므로 CLI 번들을 claude-plugin/scripts/에 복사해 커밋
import { copyFileSync, mkdirSync, statSync } from "node:fs";

const from = "vscode/dist-cli/keydocs.cjs";
const to = "claude-plugin/scripts/keydocs.cjs";
mkdirSync("claude-plugin/scripts", { recursive: true });
copyFileSync(from, to);
console.log(`✓ ${to} (${(statSync(to).size / 1024).toFixed(0)} KB)`);
