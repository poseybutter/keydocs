// 라이브러리 새 메이저 버전 확인: 데이터의 library.versionRange와 npm 최신 버전 비교.
// 범위 하한의 메이저(">=14 <15" → 14) 기준이라 메이저가 올라갔을 때만 알려요.
// 사용: npm run check:versions   (인터넷 필요, 의존성 없음)
// 새 버전이 있으면 종료 코드 1 → GitHub Actions(.github/workflows/docs-check.yml)가 이슈로 알림
import { createServer } from "vite";

// 데이터의 library.name → npm 패키지 이름
const NPM = { swiper: "swiper", gsap: "gsap", lenis: "lenis", jquery: "jquery", sass: "sass", react: "react" };

// 회사에서 일부러 예전 버전을 쓰는 라이브러리: 새 버전이 나와도 알림 안 보냄 (결과에만 표시)
const PINNED = { jquery: "데이터는 3.7.1 기준 유지. jQuery 4에서 삭제 · 변경된 것은 legacy.ts 검사 규칙(removedIn · 4.0 규칙)으로 대응" };

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { allItems } = await server.ssrLoadModule("/src/data/index.ts");
const { majorOf, versionLabel } = await server.ssrLoadModule("/src/lib/version.ts");
await server.close();

// 라이브러리마다 데이터가 기준으로 삼는 버전 (한 라이브러리 안에서 다르면 그것도 알려요)
const ours = new Map();
for (const item of allItems) {
  if (!item.library) continue;
  const { name, versionRange } = item.library;
  if (!ours.has(name)) ours.set(name, new Set());
  ours.get(name).add(versionRange);
}

const major = (v) => Number(String(v).split(".")[0]);
let outdated = 0;
let failed = 0;

for (const [name, versions] of ours) {
  const pkg = NPM[name];
  if (!pkg) {
    failed++;
    console.log(`? ${name}: npm 패키지 이름을 몰라요 (scripts/check-versions.mjs의 NPM 표에 추가)`);
    continue;
  }
  if (versions.size > 1) console.log(`? ${name}: 데이터 안에 버전이 섞여 있어요 (${[...versions].join(", ")})`);
  try {
    const res = await fetch(`https://registry.npmjs.org/${pkg}/latest`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const latest = (await res.json()).version;
    const base = Math.max(...[...versions].map(majorOf));
    if (PINNED[name]) {
      console.log(`· ${name}: v${versionLabel([...versions][0])} 고정 (npm ${latest}) - ${PINNED[name]}`);
    } else if (major(latest) > base) {
      outdated++;
      console.log(`↑ ${name}: 새 메이저 버전 ${latest} (데이터는 v${base} 기준)`);
    } else {
      console.log(`✓ ${name}: v${base} 최신 (npm ${latest})`);
    }
  } catch (e) {
    failed++;
    console.log(`✗ ${name}: npm 확인 실패 (${e.message})`);
  }
}

console.log(`\n새 메이저 버전 ${outdated}개 · 확인 실패 ${failed}개`);
if (outdated) console.log("※ 공식 마이그레이션 가이드·CHANGELOG에서 삭제·이름 변경·기본값 변경 확인 후 데이터 수정");
process.exit(outdated || failed ? 1 : 0);
