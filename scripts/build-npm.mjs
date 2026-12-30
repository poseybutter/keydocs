import { copyFileSync, readFileSync, statSync, writeFileSync } from "node:fs";

const from = "vscode/dist-cli/keydocs.cjs";
const to = "npm/keydocs.cjs";
const code = readFileSync(from, "utf8");
writeFileSync(to, code.startsWith("#!") ? code : `#!/usr/bin/env node\n${code}`);
copyFileSync("LICENSE", "npm/LICENSE");
const { version } = JSON.parse(readFileSync("npm/package.json", "utf8"));
console.log(`✓ ${to} (${(statSync(to).size / 1024).toFixed(0)} KB) · keydocs@${version}`);
