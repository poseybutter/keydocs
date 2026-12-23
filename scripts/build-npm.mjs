// `npm run build:npm`: keydocs CLI 번들(vscode/dist-cli/keydocs.cjs)을 npm 패키지 폴더(npm/)로 복사 + 실행 줄(#!) 추가
// 배포: cd npm && npm publish (npm 로그인 필요, 사람이 직접). npm/keydocs.cjs는 빌드 결과라 gitignore
import { copyFileSync, readFileSync, statSync, writeFileSync } from "node:fs";

const from = "vscode/dist-cli/keydocs.cjs";
const to = "npm/keydocs.cjs";
const code = readFileSync(from, "utf8");
writeFileSync(to, code.startsWith("#!") ? code : `#!/usr/bin/env node\n${code}`);
// 라이선스 파일은 저장소 맨 위 하나만 관리, 패키지에는 복사
copyFileSync("LICENSE", "npm/LICENSE");
const { version } = JSON.parse(readFileSync("npm/package.json", "utf8"));
console.log(`✓ ${to} (${(statSync(to).size / 1024).toFixed(0)} KB) · keydocs@${version}`);
