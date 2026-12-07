// public/favicon.svg 로고를 확장 프로그램용 PNG(16/32/48/128)와 VS Code 확장 아이콘(256)으로 그려요.
// 의존성 없이 Node zlib만 써요. 로고를 바꾸면 이 도형 값도 같이 바꾸고 `npm run icons` 다시 실행
import { deflateSync, crc32 } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const BLUE = [0x00, 0x66, 0xff];
const WHITE = [255, 255, 255];

// 28×28 좌표계 (favicon.svg와 같은 값)
const layers = [
  { shape: rrect(0, 0, 28, 28, 8), color: BLUE, alpha: 1 },
  { shape: rrect(6, 8, 16, 14, 4), color: WHITE, alpha: 0.45 },
  { shape: rrect(6, 6, 16, 13.5, 4), color: WHITE, alpha: 1 },
  { shape: segment(15.6, 9.2, 12.4, 16.3, 1.2), color: BLUE, alpha: 1 },
];

function rrect(x, y, w, h, r) {
  const cx = x + w / 2, cy = y + h / 2, bx = w / 2 - r, by = h / 2 - r;
  return (px, py) => {
    const qx = Math.abs(px - cx) - bx, qy = Math.abs(py - cy) - by;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r <= 0;
  };
}

function segment(x1, y1, x2, y2, halfWidth) {
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
  return (px, py) => {
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)) <= halfWidth;
  };
}

/** 픽셀마다 n×n 샘플을 찍어서 가장자리를 부드럽게 (안티앨리어싱) */
function render(size, pad) {
  const n = 8;
  const scale = (size - pad * 2) / 28;
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const px = (x + (sx + 0.5) / n - pad) / scale;
          const py = (y + (sy + 0.5) / n - pad) / scale;
          // 샘플 하나를 premultiplied로 겹쳐 칠해요
          let sr = 0, sg = 0, sb = 0, sa = 0;
          for (const l of layers) {
            if (!l.shape(px, py)) continue;
            const k = l.alpha;
            sr = l.color[0] * k + sr * (1 - k);
            sg = l.color[1] * k + sg * (1 - k);
            sb = l.color[2] * k + sb * (1 - k);
            sa = k + sa * (1 - k);
          }
          r += sr; g += sg; b += sb; a += sa;
        }
      }
      const i = (y * size + x) * 4;
      const total = n * n;
      rgba[i + 3] = Math.round((a / total) * 255);
      if (a > 0) {
        rgba[i] = Math.round(r / a);
        rgba[i + 1] = Math.round(g / a);
        rgba[i + 2] = Math.round(b / a);
      }
    }
  }
  return rgba;
}

function png(size, rgba) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  // 줄마다 앞에 필터 0(None) 1바이트
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync("public/icons", { recursive: true });
// 웹스토어 권장: 128은 실제 그림 96px + 사방 16px 투명 여백. 작은 건 꽉 채워요
for (const [size, pad] of [[16, 0], [32, 0], [48, 0], [128, 16]]) {
  writeFileSync(`public/icons/icon-${size}.png`, png(size, render(size, pad)));
  console.log(`public/icons/icon-${size}.png`);
}

// VS Code 마켓플레이스: 128px 이상 PNG (레티나는 256 권장, SVG 금지). 웹스토어처럼 큰 여백은 없이 살짝만
writeFileSync("vscode/icon.png", png(256, render(256, 8)));
console.log("vscode/icon.png");
