// 공식 문서 링크(docsUrl) 검사: 페이지가 열리는지 + #앵커가 실제로 있는지.
// 라이브러리 버전을 올린 뒤나 가끔 돌려서, 문서 쪽이 바뀌어 조용히 깨진 링크를 찾아요.
// 사용: npm run check:links   (인터넷 필요, 의존성 없음: 데이터는 Vite로 TS를 바로 읽어요)
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { allItems } = await server.ssrLoadModule("/src/data/index.ts");
await server.close();

// 페이지별로 묶어서 한 페이지는 한 번만 받아요
const pages = new Map(); // url → [{ id, hash }]
for (const item of allItems) {
  if (!item.docsUrl) continue;
  const [page, hash] = item.docsUrl.split("#");
  if (!pages.has(page)) pages.set(page, []);
  pages.get(page).push({ id: item.id, hash });
}

// id="x" · id='x' · id=x · name="x" 다 찾아요 (HTML 엔티티로 바뀐 경우도)
const hasAnchor = (html, hash) => {
  // GitHub README 제목은 id="user-content-x"로 나오고, 브라우저에서 #x로 이동해요
  const variants = new Set([hash, decodeURIComponent(hash), `user-content-${hash}`]);
  for (const v of variants) {
    const esc = v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/&/g, "&(?:amp;)?");
    if (new RegExp(`(?:id|name)\\s*=\\s*["']?${esc}["'\\s>]`).test(html)) return true;
  }
  return false;
};

let broken = 0;
let missing = 0;
const entries = [...pages];
console.log(`링크 ${entries.reduce((n, [, l]) => n + l.length, 0)}개 · 페이지 ${entries.length}개 검사 중…\n`);

// 사이트에 부담 안 주게 4개씩
for (let i = 0; i < entries.length; i += 4) {
  await Promise.all(
    entries.slice(i, i + 4).map(async ([page, list]) => {
      let html;
      try {
        const res = await fetch(page, { redirect: "follow", headers: { "user-agent": "keydocs-link-check" } });
        if (!res.ok) {
          broken++;
          console.log(`✗ ${res.status} ${page}\n    ${list.map((l) => l.id).join(", ")}`);
          return;
        }
        html = await res.text();
      } catch (e) {
        broken++;
        console.log(`✗ 접속 실패 ${page} (${e.cause?.code ?? e.message})`);
        return;
      }
      for (const { id, hash } of list) {
        if (hash && !hasAnchor(html, hash)) {
          missing++;
          console.log(`? #${hash} 없음 ← ${id}\n    ${page}`);
        }
      }
    }),
  );
}

console.log(`\n페이지 오류 ${broken}개 · 앵커 없음 ${missing}개`);
if (missing) {
  console.log("※ 앵커 없음은 문서가 자바스크립트로 앵커를 만드는 경우일 수도 있어요. 브라우저로 열어서 확인 후 수정");
}
process.exit(broken || missing ? 1 : 0);
