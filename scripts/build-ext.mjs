// `npm run build:ext`: vite build 결과(dist)를 확장 프로그램 zip으로 묶어요.
// 1) 확장 프로그램 CSP에 걸리는 인라인 스크립트가 없는지 검사
// 2) manifest.json 버전을 package.json에 맞춤 (버전은 package.json 한 곳에서만 관리)
// 3) release/keydocs-<버전>.zip 생성. 의존성 없이 Node zlib로 직접 써요
import { crc32, deflateRawSync } from "node:zlib";
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const DIST = "dist";
const fail = (msg) => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};

// 1) CSP 검사: MV3 기본 CSP는 script-src 'self'라 인라인 스크립트·핸들러·eval이 막혀요
const html = readFileSync(join(DIST, "index.html"), "utf8");
for (const tag of html.match(/<script\b[^>]*>/gi) ?? []) {
  if (!/\bsrc=/.test(tag)) fail(`index.html에 인라인 스크립트가 있어요: ${tag}`);
}
if (/\son[a-z]+=/i.test(html)) fail("index.html에 인라인 이벤트 핸들러(onclick= 등)가 있어요");

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
})(DIST);

for (const f of files.filter((f) => f.endsWith(".js"))) {
  const js = readFileSync(f, "utf8");
  if (/\beval\(|new Function\(/.test(js)) fail(`${f}에 eval / new Function이 있어요`);
}
console.log("✓ CSP 검사 통과 (인라인 스크립트 · eval 없음)");

// 2) 매니페스트 버전 맞추기
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const manifestPath = join(DIST, "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
manifest.version = pkg.version;
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

// 3) zip (STORE 대신 DEFLATE, 폴더 없이 루트에 manifest.json이 오게)
const local = [];
const central = [];
let offset = 0;
for (const f of files) {
  const name = Buffer.from(relative(DIST, f).split(sep).join("/"));
  const data = readFileSync(f);
  const comp = deflateRawSync(data, { level: 9 });
  const crc = crc32(data);

  const lh = Buffer.alloc(30);
  lh.writeUInt32LE(0x04034b50, 0);
  lh.writeUInt16LE(20, 4); // version needed
  lh.writeUInt16LE(0x0800, 6); // UTF-8 파일 이름
  lh.writeUInt16LE(8, 8); // deflate
  lh.writeUInt16LE(0, 10); // time
  lh.writeUInt16LE(0x21, 12); // date: 1980-01-01 (빌드마다 같은 zip이 나오게)
  lh.writeUInt32LE(crc, 14);
  lh.writeUInt32LE(comp.length, 18);
  lh.writeUInt32LE(data.length, 22);
  lh.writeUInt16LE(name.length, 26);
  local.push(lh, name, comp);

  const ch = Buffer.alloc(46);
  ch.writeUInt32LE(0x02014b50, 0);
  ch.writeUInt16LE(20, 4);
  ch.writeUInt16LE(20, 6);
  ch.writeUInt16LE(0x0800, 8);
  ch.writeUInt16LE(8, 10);
  ch.writeUInt16LE(0, 12);
  ch.writeUInt16LE(0x21, 14);
  ch.writeUInt32LE(crc, 16);
  ch.writeUInt32LE(comp.length, 20);
  ch.writeUInt32LE(data.length, 24);
  ch.writeUInt16LE(name.length, 28);
  ch.writeUInt32LE(offset, 42);
  central.push(ch, name);

  offset += lh.length + name.length + comp.length;
}
const cd = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cd.length, 12);
end.writeUInt32LE(offset, 16);

mkdirSync("release", { recursive: true });
const out = `release/keydocs-${pkg.version}.zip`;
const zip = Buffer.concat([...local, cd, end]);
writeFileSync(out, zip);
console.log(`✓ ${out} (${files.length}개 파일, ${(zip.length / 1024).toFixed(0)} KB)`);
