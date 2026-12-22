// `npm run build:plugin`: keydocs CLI 번들(vscode/dist-cli/keydocs.cjs)을 Claude Code 플러그인 폴더로 복사
// 플러그인은 설치할 때 빌드하지 않고 저장소 파일을 그대로 써서, 번들을 claude-plugin/scripts/에 커밋해요
import { copyFileSync, mkdirSync, statSync } from "node:fs";

const from = "vscode/dist-cli/keydocs.cjs";
const to = "claude-plugin/scripts/keydocs.cjs";
mkdirSync("claude-plugin/scripts", { recursive: true });
copyFileSync(from, to);
console.log(`✓ ${to} (${(statSync(to).size / 1024).toFixed(0)} KB)`);
