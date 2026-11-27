import { LEVELS, chooseVersion, encodeData, toCodewords, dataCodewords, interleave } from './encode.js';

const FMT = { L: 1, M: 0, Q: 3, H: 2 };
const MASKS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

export function formatBits(level, mask) {
  const data = (FMT[level] << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

function alignmentCenters(v) { return v === 1 ? [] : [6, 4 * v + 10]; }

function blank(v) {
  const size = 17 + 4 * v;
  const mod = Array.from({ length: size }, () => Array(size).fill(false));
  const fn = Array.from({ length: size }, () => Array(size).fill(false));
  const set = (x, y, dark) => { if (x >= 0 && y >= 0 && x < size && y < size) { mod[y][x] = dark; fn[y][x] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const cs = alignmentCenters(v);
  for (const cy of cs) for (const cx of cs) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === cs[1]) || (cx === cs[1] && cy === 6)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  return { size, mod, fn, set };
}

function drawFormat(m, level, mask) {
  const bits = formatBits(level, mask), b = (i) => ((bits >>> i) & 1) === 1, { size, set } = m;
  for (let i = 0; i <= 5; i++) set(8, i, b(i));
  set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, b(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, b(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, b(i));
  set(8, size - 8, true);
}

function place(m, bits) {
  const { size, mod, fn } = m; let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
      if (!fn[y][x] && i < bits.length) mod[y][x] = bits[i++] === 1;
    }
  }
}

export function penalty(mod) {
  const n = mod.length; let score = 0;
  const lines = [...mod, ...mod[0].map((_, x) => mod.map((r) => r[x]))];
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= n; i++) {
      if (i < n && line[i] === line[i - 1]) run++; else { if (run >= 5) score += 3 + run - 5; run = 1; }
    }
    const s = line.map((d) => (d ? '1' : '0')).join('');
    for (const pat of ['10111010000', '00001011101']) { let k = -1; while ((k = s.indexOf(pat, k + 1)) !== -1) score += 40; }
  }
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) if (mod[y][x] === mod[y][x + 1] && mod[y][x] === mod[y + 1][x] && mod[y][x] === mod[y + 1][x + 1]) score += 3;
  const dark = mod.flat().filter(Boolean).length, total = n * n;
  score += Math.floor(Math.abs(dark * 20 - total * 10) / total) * 10;
  return score;
}

export function makeQr(text, { level = 'M', mask } = {}) {
  if (!LEVELS.includes(level)) throw new Error('level must be L, M, Q or H');
  const { version, mode } = chooseVersion(text, level);
  const data = toCodewords(encodeData(text, mode, version), dataCodewords(version, level));
  const all = interleave(data, version, level), bits = [];
  for (const c of all) for (let i = 7; i >= 0; i--) bits.push((c >>> i) & 1);
  const build = (k) => {
    const m = blank(version); place(m, bits);
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (!m.fn[y][x] && MASKS[k](x, y)) m.mod[y][x] = !m.mod[y][x];
    drawFormat(m, level, k); return m;
  };
  let best = null;
  for (let k = 0; k < 8; k++) {
    if (mask !== undefined && k !== mask) continue;
    const m = build(k), p = penalty(m.mod);
    if (!best || p < best.p) best = { m, p, k };
  }
  return { version, mode, level, mask: best.k, size: best.m.size, modules: best.m.mod };
}

export function toSvg(qr, { quiet = 4, dark = '#000', light = '#fff' } = {}) {
  const n = qr.size + quiet * 2; let d = '';
  qr.modules.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + quiet} ${y + quiet}h1v1h-1z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
}
