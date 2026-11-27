import { rsRemainder } from './gf.js';

export const LEVELS = ['L', 'M', 'Q', 'H'];
const TOTAL = [0, 26, 44, 70, 100, 134, 172];
const ECC = { L: [0, 7, 10, 15, 20, 26, 18], M: [0, 10, 16, 26, 18, 24, 16], Q: [0, 13, 22, 18, 26, 18, 24], H: [0, 17, 28, 22, 16, 22, 28] };
const BLOCKS = { L: [0, 1, 1, 1, 1, 1, 2], M: [0, 1, 1, 1, 2, 2, 4], Q: [0, 1, 1, 2, 2, 4, 4], H: [0, 1, 1, 2, 4, 4, 4] };
export const MAX_VERSION = 6;
const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

export const dataCodewords = (v, level) => TOTAL[v] - ECC[level][v] * BLOCKS[level][v];

export function pickMode(text) {
  if (/^[0-9]*$/.test(text)) return 'numeric';
  if ([...text].every((c) => ALNUM.includes(c))) return 'alnum';
  return 'byte';
}

function push(bits, value, n) { for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1); }

export function encodeData(text, mode, version) {
  const bits = [];
  const bytes = mode === 'byte' ? [...new TextEncoder().encode(text)] : null;
  const count = mode === 'byte' ? bytes.length : text.length;
  const countBits = { numeric: 10, alnum: 9, byte: 8 }[mode];
  if (count >= 1 << countBits) throw new Error('too long for this version');
  push(bits, { numeric: 1, alnum: 2, byte: 4 }[mode], 4);
  push(bits, count, countBits);
  if (mode === 'numeric') {
    for (let i = 0; i < text.length; i += 3) { const g = text.slice(i, i + 3); push(bits, +g, [0, 4, 7, 10][g.length]); }
  } else if (mode === 'alnum') {
    for (let i = 0; i < text.length; i += 2) {
      const a = ALNUM.indexOf(text[i]);
      if (i + 1 < text.length) push(bits, a * 45 + ALNUM.indexOf(text[i + 1]), 11); else push(bits, a, 6);
    }
  } else bytes.forEach((b) => push(bits, b, 8));
  return bits;
}

export function toCodewords(bits, capacity) {
  const b = bits.slice();
  if (b.length > capacity * 8) throw new Error('too long for this version');
  push(b, 0, Math.min(4, capacity * 8 - b.length));
  while (b.length % 8) b.push(0);
  const out = [];
  for (let i = 0; i < b.length; i += 8) out.push(parseInt(b.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; out.length < capacity; pad ^= 0xec ^ 0x11) out.push(pad);
  return out;
}

export function interleave(data, version, level) {
  const nb = BLOCKS[level][version], ecc = ECC[level][version];
  const shortLen = Math.floor(data.length / nb), longCount = data.length % nb;
  const blocks = []; let pos = 0;
  for (let i = 0; i < nb; i++) {
    const n = shortLen + (i >= nb - longCount ? 1 : 0);
    blocks.push(data.slice(pos, pos + n)); pos += n;
  }
  const ecs = blocks.map((b) => rsRemainder(b, ecc));
  const out = [];
  for (let i = 0; i <= shortLen; i++) blocks.forEach((b) => { if (i < b.length) out.push(b[i]); });
  for (let i = 0; i < ecc; i++) ecs.forEach((e) => out.push(e[i]));
  return out;
}

export function chooseVersion(text, level) {
  const mode = pickMode(text);
  for (let v = 1; v <= MAX_VERSION; v++) {
    try { toCodewords(encodeData(text, mode, v), dataCodewords(v, level)); return { version: v, mode }; } catch { /* try next */ }
  }
  throw new Error('text does not fit in a version 6 symbol');
}
