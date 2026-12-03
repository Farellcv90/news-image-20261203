// The World in One Day — Thursday 3 December 2026.
// A newspaper front page drawn entirely in code: own PNG encoder,
// own bitmap font, flat vector shapes only. Node 22, stdlib only,
// no network, no files read at runtime, fully deterministic.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;
const OUT = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// ---------------------------------------------------------------- palette
type RGB = [number, number, number];
const NAVY: RGB = [31, 42, 68];
const CREAM: RGB = [244, 239, 228];
const INK: RGB = [17, 17, 17];
const RED: RGB = [179, 35, 42];
const WHITE: RGB = [255, 255, 255];
const GREY: RGB = [107, 107, 107];
const TAN: RGB = [216, 201, 163];
const SEA: RGB = [207, 224, 232];
const SKY: RGB = [188, 211, 224];
const BLUE: RGB = [122, 139, 168];
const DARKBLUE: RGB = [58, 74, 102];
const GOLD: RGB = [198, 158, 74];
const GREEN: RGB = [74, 120, 74];
const BROWN: RGB = [122, 92, 66];

// ---------------------------------------------------------------- buffer
const img = Buffer.alloc(W * H * 3);
function px(x: number, y: number, c: RGB): void {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || xi >= W || yi < 0 || yi >= H) return;
  const o = (yi * W + xi) * 3;
  img[o] = c[0];
  img[o + 1] = c[1];
  img[o + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(W, Math.round(x + w));
  const y1 = Math.min(H, Math.round(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const o = (yy * W + xx) * 3;
      img[o] = c[0];
      img[o + 1] = c[1];
      img[o + 2] = c[2];
    }
  }
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  const rr = Math.round(r);
  for (let dy = -rr; dy <= rr; dy++) {
    const dx = Math.floor(Math.sqrt(rr * rr - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) px(x, cy + dy, c);
  }
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  let ax = Math.round(x0);
  let ay = Math.round(y0);
  const bx = Math.round(x1);
  const by = Math.round(y1);
  const dx = Math.abs(bx - ax);
  const dy = -Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    px(ax, ay, c);
    if (ax === bx && ay === by) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      ax += sx;
    }
    if (e2 <= dx) {
      err += dx;
      ay += sy;
    }
  }
}
function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  for (let i = 0; i < t; i++) rect(x, y + i, w, 1, c);
}
function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  for (let i = 0; i < t; i++) rect(x + i, y, 1, h, c);
}
function fillPoly(points: [number, number][], c: RGB): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of points) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i];
      const [x2, y2] = points[(i + 1) % points.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) px(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- bitmap font
// 5x7 glyphs, written by hand. Uppercase, digits, punctuation.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "·": ["00000", "00000", "01100", "01100", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};
const CHAR_W = 6; // 5 px glyph + 1 px gap, times scale

function textWidth(s: string, scale: number): number {
  if (s.length === 0) return 0;
  return s.length * CHAR_W * scale - scale;
}
function drawChar(x: number, y: number, ch: string, scale: number, c: RGB): void {
  const g = FONT[ch] || FONT[" "];
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") {
        rect(x + col * scale, y + r * scale, scale, scale, c);
      }
    }
  }
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  let cx = Math.round(x);
  for (const ch of s) {
    drawChar(cx, Math.round(y), ch, scale, c);
    cx += CHAR_W * scale;
  }
}
function drawTextCentered(cx: number, y: number, s: string, scale: number, c: RGB): void {
  drawText(cx - textWidth(s, scale) / 2, y, s, scale, c);
}
function drawTextRight(xRight: number, y: number, s: string, scale: number, c: RGB): void {
  drawText(xRight - textWidth(s, scale), y, s, scale, c);
}
// Greedy word wrap. Returns lines that fit maxW px at this scale.
function wrap(s: string, maxW: number, scale: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const cand = cur === "" ? w : cur + " " + w;
    if (textWidth(cand, scale) <= maxW) {
      cur = cand;
    } else {
      if (cur !== "") lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}
function drawWrapped(x: number, y: number, s: string, maxW: number, scale: number, c: RGB, lineH: number): number {
  const lines = wrap(s, maxW, scale);
  lines.forEach((ln, i) => drawText(x, y + i * lineH, ln, scale, c));
  return lines.length;
}

// ---------------------------------------------------------------- PNG encoder
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    img.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- scenes
// Lead 1: US Capitol dome with columns and flag.
function sceneCapitol(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  const cx = x + w / 2;
  const baseY = y + h - 8;
  // flag pole + flag
  vline(cx, y + 6, 26, INK, 2);
  fillPoly(
    [
      [cx + 2, y + 6],
      [cx + 26, y + 11],
      [cx + 2, y + 16],
    ],
    RED
  );
  // dome: half-circle sitting on the drum
  circle(cx, y + 56, 24, WHITE);
  rect(cx - 24, y + 56, 48, 6, WHITE); // square off the dome's lower half
  // drum + base building
  rect(cx - 20, y + 62, 40, 10, WHITE);
  rect(x + 14, baseY - 26, w - 28, 26, WHITE);
  // columns
  for (let i = 0; i < 7; i++) {
    const colX = x + 22 + i * ((w - 44) / 6);
    vline(colX, baseY - 24, 22, NAVY, 3);
  }
  hline(x + 14, baseY - 26, w - 28, NAVY, 2);
  hline(x + 10, baseY, w - 20, NAVY, 2);
  // dome ribs
  line(cx - 20, y + 40, cx - 8, y + 26, BLUE);
  line(cx + 20, y + 40, cx + 8, y + 26, BLUE);
  line(cx, y + 24, cx, y + 52, BLUE);
}
// Lead 2: armoured train arriving, Great Hall with red carpet and flags.
function sceneTrain(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [214, 196, 176]);
  const cx = x + w / 2;
  // Great Hall silhouette behind
  rect(x + 18, y + 18, w - 36, 34, RED);
  fillPoly(
    [
      [x + 18, y + 18],
      [cx, y + 2],
      [x + w - 18, y + 18],
    ],
    RED
  );
  for (let i = 0; i < 6; i++) {
    const colX = x + 34 + i * ((w - 68) / 5);
    vline(colX, y + 24, 26, GOLD, 3);
  }
  // flags
  vline(x + 26, y + 8, 18, INK, 2);
  rect(x + 28, y + 8, 14, 9, RED);
  vline(x + w - 28, y + 8, 18, INK, 2);
  rect(x + w - 42, y + 8, 14, 9, RED);
  // red carpet
  fillPoly(
    [
      [cx - 26, y + 52],
      [cx + 26, y + 52],
      [cx + 44, y + h - 4],
      [cx - 44, y + h - 4],
    ],
    RED
  );
  // train front
  rect(cx - 52, y + 56, 104, 30, DARKBLUE);
  rect(cx - 52, y + 56, 104, 8, NAVY);
  rect(cx - 40, y + 66, 26, 12, SKY);
  rect(cx - 6, y + 66, 26, 12, SKY);
  rect(cx + 28, y + 66, 12, 12, GOLD);
  circle(cx - 34, y + 88, 5, INK);
  circle(cx + 34, y + 88, 5, INK);
  hline(x + 8, y + 94, w - 16, INK, 2);
}
// Lead 3: small boat at sea, waves, rescue vessel nearby.
function sceneBoat(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  rect(x, y + 58, w, h - 58, SEA);
  // rescue vessel
  rect(x + w - 118, y + 34, 96, 22, WHITE);
  rect(x + w - 104, y + 22, 34, 12, WHITE);
  vline(x + w - 88, y + 12, 12, INK, 2);
  rect(x + w - 86, y + 12, 14, 8, RED);
  rect(x + w - 118, y + 56, 96, 6, RED);
  // small boat
  fillPoly(
    [
      [x + 26, y + 62],
      [x + 108, y + 62],
      [x + 96, y + 78],
      [x + 38, y + 78],
    ],
    BROWN
  );
  fillPoly(
    [
      [x + 52, y + 62],
      [x + 82, y + 62],
      [x + 74, y + 44],
      [x + 60, y + 44],
    ],
    WHITE
  );
  // waves
  for (let i = 0; i < 5; i++) {
    const wy = y + 84 + i * 3;
    for (let wx = x + 6; wx < x + w - 20; wx += 26) {
      line(wx, wy, wx + 8, wy - 2, WHITE);
      line(wx + 8, wy - 2, wx + 16, wy, WHITE);
    }
  }
}

// Featured icon strips (48 px tall, full cell width).
function iconBuffett(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [232, 226, 208]);
  // rising chart behind
  line(x + 8, y + 40, x + 40, y + 30, GREEN);
  line(x + 40, y + 30, x + 74, y + 32, GREEN);
  line(x + 74, y + 32, x + 108, y + 16, GREEN);
  line(x + 108, y + 16, x + 140, y + 8, GREEN);
  // portrait frame: navy border, white inner
  const cx = x + w - 42;
  rect(cx - 26, y + 4, 52, 40, NAVY);
  rect(cx - 24, y + 6, 48, 36, WHITE);
  circle(cx, y + 18, 9, [222, 190, 160]);
  fillPoly(
    [
      [cx - 16, y + 40],
      [cx - 8, y + 28],
      [cx + 8, y + 28],
      [cx + 16, y + 40],
    ],
    NAVY
  );
  // bow tie
  fillPoly(
    [
      [cx - 6, y + 30],
      [cx, y + 33],
      [cx - 6, y + 36],
    ],
    RED
  );
  fillPoly(
    [
      [cx + 6, y + 30],
      [cx, y + 33],
      [cx + 6, y + 36],
    ],
    RED
  );
}
function iconCaine(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [232, 226, 208]);
  // film camera
  rect(x + 18, y + 14, 74, 26, INK);
  circle(x + 56, y + 27, 11, BLUE);
  circle(x + 56, y + 27, 6, SKY);
  rect(x + 92, y + 20, 22, 8, GREY);
  rect(x + 30, y + 40, 8, 6, INK);
  rect(x + 72, y + 40, 8, 6, INK);
  // clapperboard
  rect(x + w - 66, y + 8, 48, 32, WHITE);
  for (let i = 0; i < 4; i++) {
    fillPoly(
      [
        [x + w - 66 + i * 12, y + 8],
        [x + w - 58 + i * 12, y + 8],
        [x + w - 66 + i * 12 + 8, y + 16],
        [x + w - 66 + i * 12, y + 16],
      ],
      INK
    );
  }
  hline(x + w - 66, y + 16, 48, INK, 2);
  hline(x + w - 62, y + 26, 30, INK, 2);
  hline(x + w - 62, y + 32, 22, INK, 2);
}
function iconParliament(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [232, 226, 208]);
  const cx = x + 70;
  fillPoly(
    [
      [cx - 52, y + 16],
      [cx, y + 2],
      [cx + 52, y + 16],
    ],
    NAVY
  );
  for (let i = 0; i < 5; i++) {
    const colX = cx - 40 + i * 20;
    vline(colX, y + 18, 22, NAVY, 4);
  }
  rect(cx - 52, y + 40, 104, 4, NAVY);
  // ballot box
  rect(x + w - 62, y + 18, 40, 26, RED);
  rect(x + w - 66, y + 12, 48, 6, RED);
  rect(x + w - 46, y + 4, 8, 10, WHITE);
}
function iconUN(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [232, 226, 208]);
  // UN building slab
  rect(x + 24, y + 6, 90, 38, BLUE);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) {
      rect(x + 30 + c * 10, y + 10 + r * 8, 6, 4, SKY);
    }
  }
  // flags
  const flagCols: RGB[] = [RED, GOLD, GREEN, BLUE, WHITE];
  for (let i = 0; i < 5; i++) {
    const fx = x + 132 + i * 18;
    vline(fx, y + 10, 30, INK, 2);
    rect(fx + 2, y + 10, 13, 8, flagCols[i]);
  }
}
function iconKyiv(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [38, 44, 62]);
  // skyline
  const heights = [26, 34, 20, 30, 24, 36, 22];
  for (let i = 0; i < 7; i++) {
    const bx = x + 10 + i * 20;
    rect(bx, y + 44 - heights[i], 16, heights[i], DARKBLUE);
    for (let r = 0; r < 3; r++) rect(bx + 3, y + 44 - heights[i] + 4 + r * 7, 4, 4, GOLD);
  }
  // explosion burst
  const ex = x + w - 42;
  const ey = y + 14;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    line(ex, ey, ex + Math.cos(ang) * 16, ey + Math.sin(ang) * 16, GOLD);
  }
  circle(ex, ey, 6, RED);
  circle(ex, ey, 3, GOLD);
  // small flag
  vline(x + w - 70, y + 30, 14, WHITE, 2);
  rect(x + w - 68, y + 30, 14, 5, BLUE);
  rect(x + w - 68, y + 35, 14, 5, GOLD);
}
function iconOil(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [232, 226, 208]);
  // derrick
  const dx = x + 34;
  line(dx, y + 44, dx + 16, y + 6, INK);
  line(dx + 32, y + 44, dx + 16, y + 6, INK);
  line(dx + 4, y + 34, dx + 28, y + 34, INK);
  line(dx + 8, y + 24, dx + 24, y + 24, INK);
  line(dx + 12, y + 14, dx + 20, y + 14, INK);
  rect(dx + 12, y + 2, 8, 6, RED);
  // tanker at sea
  rect(x + 96, y + 26, 108, 8, RED);
  fillPoly(
    [
      [x + 96, y + 34],
      [x + 204, y + 34],
      [x + 196, y + 44],
      [x + 104, y + 44],
    ],
    INK
  );
  rect(x + 168, y + 16, 18, 10, WHITE);
  hline(x + 92, y + 45, 118, BLUE, 2);
}
function iconCricket(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [214, 232, 196]);
  // bat
  fillPoly(
    [
      [x + 30, y + 40],
      [x + 44, y + 8],
      [x + 54, y + 12],
      [x + 42, y + 44],
    ],
    BROWN
  );
  rect(x + 48, y + 2, 5, 12, INK);
  // ball
  circle(x + 84, y + 34, 8, RED);
  // stumps
  vline(x + 120, y + 22, 22, GOLD, 3);
  vline(x + 128, y + 22, 22, GOLD, 3);
  vline(x + 136, y + 22, 22, GOLD, 3);
  hline(x + 120, y + 20, 19, GOLD, 3);
  // pitch line
  hline(x + 16, y + 44, w - 32, WHITE, 2);
}
function iconBorder(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [232, 226, 208]);
  // fence
  for (let i = 0; i < 12; i++) {
    const fx = x + 12 + i * 12;
    vline(fx, y + 8, 36, INK, 3);
  }
  hline(x + 8, y + 14, 140, INK, 3);
  hline(x + 8, y + 38, 140, INK, 3);
  // flag
  vline(x + w - 44, y + 6, 38, INK, 2);
  rect(x + w - 42, y + 6, 30, 10, BLUE);
  rect(x + w - 42, y + 16, 30, 10, INK);
  rect(x + w - 42, y + 26, 30, 10, WHITE);
}
function iconCyber(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [232, 226, 208]);
  // laptop
  rect(x + 26, y + 8, 84, 28, INK);
  rect(x + 30, y + 12, 76, 20, DARKBLUE);
  fillPoly(
    [
      [x + 18, y + 36],
      [x + 118, y + 36],
      [x + 126, y + 44],
      [x + 10, y + 44],
    ],
    GREY
  );
  drawText(x + 36, y + 18, "0101", 1, GREEN);
  drawText(x + 36, y + 26, "1010", 1, GREEN);
  // warning shield
  fillPoly(
    [
      [x + w - 66, y + 8],
      [x + w - 34, y + 8],
      [x + w - 34, y + 26],
      [x + w - 50, y + 40],
      [x + w - 66, y + 26],
    ],
    RED
  );
  drawText(x + w - 54, y + 16, "!", 2, WHITE);
}
function iconStorm(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [200, 208, 220]);
  // skyline
  const heights = [18, 26, 14, 22, 16];
  for (let i = 0; i < 5; i++) {
    const bx = x + 10 + i * 24;
    rect(bx, y + 44 - heights[i], 20, heights[i], DARKBLUE);
  }
  // storm cloud
  circle(x + 150, y + 14, 12, NAVY);
  circle(x + 168, y + 10, 14, NAVY);
  circle(x + 186, y + 14, 12, NAVY);
  rect(x + 140, y + 14, 56, 10, NAVY);
  // rain
  for (let i = 0; i < 6; i++) {
    const rx = x + 142 + i * 9;
    line(rx, y + 28, rx - 3, y + 38, BLUE);
  }
}
function iconChurch(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [232, 226, 208]);
  const cx = x + 90;
  // church
  rect(cx - 44, y + 18, 88, 26, [226, 214, 190]);
  fillPoly(
    [
      [cx - 48, y + 18],
      [cx, y + 2],
      [cx + 48, y + 18],
    ],
    BROWN
  );
  rect(cx - 8, y + 22, 16, 22, BROWN);
  fillPoly(
    [
      [cx - 10, y + 22],
      [cx, y + 14],
      [cx + 10, y + 22],
    ],
    BROWN
  );
  // smoke
  circle(cx + 58, y + 8, 6, GREY);
  circle(cx + 66, y + 4, 8, GREY);
  circle(cx + 76, y + 10, 5, GREY);
  // flame hint
  fillPoly(
    [
      [cx - 30, y + 44],
      [cx - 24, y + 34],
      [cx - 18, y + 44],
    ],
    RED
  );
}
function iconWord(x: number, y: number, w: number): void {
  rect(x, y, w, 48, [232, 226, 208]);
  // open dictionary
  fillPoly(
    [
      [x + 24, y + 12],
      [x + 108, y + 6],
      [x + 108, y + 40],
      [x + 24, y + 44],
    ],
    WHITE
  );
  fillPoly(
    [
      [x + 192, y + 12],
      [x + 108, y + 6],
      [x + 108, y + 40],
      [x + 192, y + 44],
    ],
    [240, 240, 240]
  );
  vline(x + 108, y + 6, 34, GREY, 2);
  hline(x + 34, y + 18, 60, GREY, 2);
  hline(x + 34, y + 26, 60, GREY, 2);
  hline(x + 34, y + 34, 44, GREY, 2);
  hline(x + 122, y + 18, 60, GREY, 2);
  hline(x + 122, y + 26, 60, GREY, 2);
  hline(x + 122, y + 34, 44, GREY, 2);
  // speech bubbles
  circle(x + w - 34, y + 10, 9, RED);
  circle(x + w - 26, y + 22, 3, RED);
}

// ---------------------------------------------------------------- world map
// Equirectangular projection over the map box.
const MAP_X = 24;
const MAP_Y = 810;
const MAP_W = 470;
const MAP_H = 160;
function proj(lon: number, lat: number): [number, number] {
  return [
    MAP_X + ((lon + 170) / 360) * MAP_W,
    MAP_Y + ((75 - lat) / 130) * MAP_H,
  ];
}
const CONTINENTS: [number, number][][] = [
  // North America
  [
    [-168, 66], [-140, 70], [-125, 71], [-110, 68], [-95, 69], [-85, 66],
    [-80, 73], [-65, 60], [-55, 52], [-60, 46], [-70, 42], [-75, 35],
    [-80, 26], [-85, 20], [-90, 14], [-95, 16], [-100, 20], [-105, 23],
    [-115, 28], [-125, 40], [-125, 48], [-140, 60], [-155, 58], [-165, 60],
  ],
  // Greenland
  [
    [-58, 64], [-45, 60], [-40, 65], [-30, 68], [-22, 70], [-25, 76],
    [-40, 80], [-55, 76], [-58, 70],
  ],
  // South America
  [
    [-80, 10], [-75, 7], [-70, 11], [-62, 10], [-52, 5], [-50, 0],
    [-40, -5], [-35, -8], [-40, -20], [-48, -28], [-55, -35], [-62, -41],
    [-68, -50], [-70, -55], [-73, -45], [-73, -35], [-72, -20], [-78, -5],
    [-80, 5],
  ],
  // Asia
  [
    [30, 36], [36, 36], [36, 30], [42, 29], [44, 29], [48, 30], [50, 29],
    [54, 26], [57, 26], [58, 25], [61, 25], [66, 25], [70, 24], [72, 20],
    [76, 10], [80, 8], [80, 13], [85, 19], [89, 22], [91, 22], [93, 17],
    [95, 16], [98, 10], [100, 8], [103, 2], [104, 9], [106, 11], [108, 12],
    [109, 15], [106, 20], [108, 21], [110, 20], [114, 22], [117, 24],
    [120, 25], [122, 28], [122, 32], [120, 35], [122, 38], [126, 40],
    [128, 38], [130, 42], [132, 43], [135, 44], [138, 46], [141, 50],
    [142, 52], [142, 55], [140, 60], [137, 62], [135, 66], [140, 70],
    [150, 70], [158, 69], [162, 66], [170, 66], [178, 65], [178, 68],
    [170, 70], [162, 72], [158, 70], [150, 72], [142, 72], [135, 71],
    [130, 72], [125, 72], [120, 73], [115, 73], [110, 74], [105, 76],
    [100, 76], [95, 76], [90, 75], [85, 75], [80, 73], [75, 72], [70, 72],
    [68, 70], [65, 69], [60, 69], [55, 68], [50, 68], [45, 68], [40, 67],
    [35, 66], [32, 65], [30, 64],
  ],
  // Europe
  [
    [-10, 36], [-9, 43], [-2, 48], [0, 50], [3, 53], [8, 57], [10, 59],
    [18, 56], [21, 55], [24, 59], [28, 60], [30, 62], [28, 66], [25, 70],
    [18, 69], [12, 65], [5, 60], [-5, 58], [-10, 52], [-10, 43], [-10, 37],
  ],
  // Africa
  [
    [-6, 35], [0, 36], [10, 37], [11, 33], [20, 32], [30, 31], [32, 31],
    [35, 28], [37, 22], [40, 15], [43, 11], [48, 11], [51, 10], [46, 5],
    [41, -2], [40, -10], [36, -18], [33, -26], [28, -33], [20, -35],
    [17, -32], [15, -27], [12, -18], [13, -10], [9, -1], [9, 4], [4, 6],
    [-8, 5], [-13, 8], [-17, 15], [-17, 21], [-15, 27], [-10, 31],
  ],
  // Australia
  [
    [113, -22], [114, -30], [115, -35], [120, -34], [125, -33], [130, -32],
    [135, -35], [138, -35], [140, -38], [145, -38], [150, -37], [153, -32],
    [153, -27], [150, -23], [146, -19], [142, -15], [142, -11], [137, -12],
    [135, -15], [132, -12], [130, -13], [126, -14], [122, -17], [118, -20],
  ],
  // New Zealand
  [
    [167, -45], [170, -42], [173, -40], [175, -38], [178, -37], [176, -40],
    [174, -42], [172, -43], [168, -46],
  ],
  // United Kingdom
  [
    [-5, 50], [-3, 53], [-5, 56], [-3, 58], [-1, 57], [0, 53], [1, 51],
  ],
  // Japan
  [
    [130, 31], [132, 33], [135, 34], [137, 35], [139, 36], [140, 38],
    [141, 40], [142, 42], [144, 44], [143, 45], [141, 44], [140, 42],
    [139, 39], [138, 37], [136, 36], [134, 34], [131, 33],
  ],
];
// [number, lon, lat] — dots that share a city sit slightly apart.
const DOTS: [number, number, number][] = [
  [1, -82, 37], [2, 116, 40], [3, -17, 21], [4, -96, 41], [5, 2, 50],
  [6, 77, 29], [7, 35, 34], [8, 31, 50], [9, 56, 27], [10, 86, 34],
  [11, 25, 59], [12, -72, 47], [13, -118, 34], [14, 44, 26], [15, -7, 55],
];

// ---------------------------------------------------------------- content
const LEADS = [
  {
    scene: sceneCapitol,
    kicker: "1 · USA · WASHINGTON",
    headline: "CONGRESS SENDS EPSTEIN BILL TO TRUMP",
    deck: "SENATE PASSES IT BY UNANIMOUS CONSENT. VICTIMS CAN SUE DOJ",
  },
  {
    scene: sceneTrain,
    kicker: "2 · CHINA · BEIJING",
    headline: "KIM WELCOMED IN BEIJING ON FIRST STATE VISIT",
    deck: "FIRST BY A NORTH KOREAN LEADER SINCE 1982. CLOSER TIES PLEDGED",
  },
  {
    scene: sceneBoat,
    kicker: "3 · MAURITANIA · NOUADHIBOU",
    headline: "MIGRANT BOAT TOLL REACHES 224",
    deck: "395 ABOARD SENEGAL BOAT FOR SPAIN. 171 SURVIVED",
  },
];
const FEATURED = [
  { icon: iconBuffett, kicker: "4 · USA · OMAHA", headline: "TRIBUTES POUR IN FOR BUFFETT, 96", deck: "ORACLE OF OMAHA DIED PEACEFULLY TUESDAY" },
  { icon: iconCaine, kicker: "5 · BRITAIN · LONDON", headline: "CAINE, 93, DIES AT HOME IN LONDON", deck: "TWO OSCARS. ALFIE TO DARK KNIGHT" },
  { icon: iconParliament, kicker: "6 · INDIA · NEW DELHI", headline: "LOK SABHA PASSES DELIMITATION BILL", deck: "363 VOTES. 850 SEATS, 33 PC WOMEN QUOTA" },
  { icon: iconUN, kicker: "7 · UNITED NATIONS · LEBANON", headline: "UN FINDS ISRAEL MAY HAVE COMMITTED WAR CRIMES", deck: "LEBANON INQUIRY CITES CRIMES AGAINST HUMANITY" },
  { icon: iconKyiv, kicker: "8 · UKRAINE · KYIV", headline: "STRIKES DAMAGE BRITISH ENVOY HOME IN KYIV", deck: "RUSSIAN DRONES AND MISSILES HIT CAPITAL" },
  { icon: iconOil, kicker: "9 · MARKETS · OIL", headline: "BRENT CRUDE TOPS 96 DOLLARS A BARREL", deck: "HORMUZ SHIPPING FEARS LIFT PRICES" },
  { icon: iconCricket, kicker: "10 · CRICKET · INDIA", headline: "INDIA NEW ZEALAND TEST ENDS IN DRAW", deck: "SERIES 0-0. RAHUL PLAYER OF THE SERIES" },
  { icon: iconBorder, kicker: "11 · ESTONIA · TALLINN", headline: "ESTONIA CLOSES RUSSIA BORDER INDEFINITELY", deck: "SABOTAGE AND ARSON FEARS CITED" },
  { icon: iconCyber, kicker: "12 · CANADA · OTTAWA", headline: "CANADA HIT BY SUSPECTED AI CYBERATTACK", deck: "FOREIGN AFFAIRS PORTAL BREACHED" },
  { icon: iconStorm, kicker: "13 · USA · LOS ANGELES", headline: "STORM THREATENS SOUTHERN CALIFORNIA", deck: "FLASH FLOOD WARNINGS AS STORM NEARS LA" },
  { icon: iconChurch, kicker: "14 · WEST BANK", headline: "SETTLERS SET FIRE TO WEST BANK CHURCHES", deck: "TWO CHURCHES ATTACKED. CONDEMNATION SPREADS" },
  { icon: iconWord, kicker: "15 · LANGUAGE · OXFORD", headline: "SLOPAGANDA IS WORD OF THE YEAR", deck: "OXFORD PICKS AI PROPAGANDA TERM FOR 2026" },
];
const ALSO = [
  "16. TWO MSF STAFF KILLED IN GAZA CLINIC STRIKE",
  "17. MYANMAR BUS CRASH KILLS 24",
  "18. PNG REJECTS BOUGAINVILLE INDEPENDENCE BID",
  "19. TRIBUNAL REJECTS ARGENTINA FALKLANDS OIL PLEA",
  "20. MEXICO SHAKEN BY 6.8 QUAKE",
  "21. IRAN SAID TO HAVE USED STARLINK IN US ATTACKS",
  "22. SCHUMER KEEPS SENATE TOP JOB",
  "23. EISENKOT NEARS ISRAEL COALITION DEAL",
  "24. SENSEX FALLS 852 POINTS",
  "25. TATA PUMPS 11,500 CRORE INTO AIR INDIA",
  "26. INDIA GDP GROWS 7.9 PC",
  "27. RAWATBHATA REACTOR GOES CRITICAL",
  "28. SOUTH AFRICA BEAT BANGLADESH IN ODI",
  "29. MESSI MIAMI KNOCKED OUT OF PLAYOFFS",
  "30. GUKESH TRAILS SINDAROV IN CHESS",
  "31. EVA AIR LINKS TAIPEI AND DELHI",
  "32. WILCOX LEAVES MANCHESTER UNITED",
  "33. JUDGE HALTS HASAN FIRING SQUAD EXECUTION",
  "34. LEBANON HARDENS STANCE ON HEZBOLLAH",
  "35. FOUR INDIAN BOXERS REACH WORLD CUP FINALS",
];

// ---------------------------------------------------------------- draw page
function draw(): void {
  rect(0, 0, W, H, CREAM);

  // ---- masthead
  rect(0, 0, W, 112, NAVY);
  drawText(24, 16, "THE WORLD IN ONE DAY", 1, WHITE);
  drawTextRight(1000, 16, "35 STORIES · 6 CONTINENTS · ONE DAY", 1, WHITE);
  drawTextCentered(512, 48, "THURSDAY 3 DECEMBER 2026", 5, WHITE);
  rect(0, 112, W, 4, RED);

  // ---- three big leads
  const leadW = 320;
  const leadGap = 8;
  LEADS.forEach((lead, i) => {
    const x = 24 + i * (leadW + leadGap);
    lead.scene(x, 124, leadW, 100);
    drawText(x, 232, lead.kicker, 1, RED);
    drawWrapped(x, 248, lead.headline, leadW, 2, INK, 17);
    drawWrapped(x, 292, lead.deck, leadW, 1, INK, 9);
  });
  hline(24, 344, 976, INK, 2);

  // ---- twelve featured, 4 x 3
  const cellW = 238;
  const cellH = 136;
  FEATURED.forEach((f, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 24 + col * (cellW + 8);
    const y = 352 + row * (cellH + 4);
    f.icon(x, y, cellW);
    drawText(x, y + 54, f.kicker, 1, RED);
    drawWrapped(x, y + 68, f.headline, cellW, 2, INK, 16);
    drawWrapped(x, y + 118, f.deck, cellW, 1, INK, 9);
  });
  hline(24, 776, 976, INK, 2);

  // ---- bottom band: world map
  drawText(24, 788, "WHERE IT HAPPENED", 2, INK);
  rect(MAP_X, MAP_Y, MAP_W, MAP_H, SEA);
  const OUTLINE: RGB = [184, 166, 126];
  for (const poly of CONTINENTS) {
    const pts = poly.map(([lon, lat]) => proj(lon, lat));
    fillPoly(pts, TAN);
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      line(x1, y1, x2, y2, OUTLINE);
    }
  }
  // thin outline around map box
  rect(MAP_X, MAP_Y, MAP_W, 1, INK);
  rect(MAP_X, MAP_Y + MAP_H - 1, MAP_W, 1, INK);
  rect(MAP_X, MAP_Y, 1, MAP_H, INK);
  rect(MAP_X + MAP_W - 1, MAP_Y, 1, MAP_H, INK);
  for (const [n, lon, lat] of DOTS) {
    const [dx, dy] = proj(lon, lat);
    circle(dx, dy, 7, RED);
    circle(dx, dy, 7, RED);
    const label = String(n);
    drawText(dx - textWidth(label, 1) / 2, dy - 3, label, 1, WHITE);
  }
  drawText(24, 978, "NUMBERED DOTS MARK STORIES 1-15.", 1, GREY);

  // ---- bottom band: also list
  drawText(510, 788, "ALSO ON THURSDAY 3 DECEMBER", 2, INK);
  const colW = 240;
  for (let c = 0; c < 2; c++) {
    let yy = 812;
    const colX = 510 + c * (colW + 10);
    for (let k = 0; k < 10; k++) {
      const item = ALSO[c * 10 + k];
      const n = drawWrapped(colX, yy, item, colW, 1, INK, 9);
      yy += n * 9 + 2;
    }
  }

  // ---- footer
  drawTextCentered(
    512,
    1006,
    "EVERY STORY WAS IN THURSDAY 3 DECEMBER 2026'S NEWS. EVENTS OF EARLIER DAYS ARE DATED IN THEIR DECKS.",
    1,
    GREY
  );
  drawTextCentered(
    512,
    1015,
    "DISPUTED CLAIMS ARE ATTRIBUTED. SOURCES: AP, REUTERS, AFP, BBC, AL JAZEERA, UN NEWS. ORIGINAL DRAWINGS.",
    1,
    GREY
  );
}

draw();
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/entry.png`, encodePNG());
