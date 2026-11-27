import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gmul, generator, rsRemainder } from '../src/gf.js';
import { pickMode, encodeData, toCodewords, dataCodewords, chooseVersion, interleave } from '../src/encode.js';
import { formatBits, makeQr, toSvg, penalty } from '../src/matrix.js';

const bin = (n) => n.toString(2).padStart(15, '0');

test('field multiplication', () => {
  assert.equal(gmul(0, 7), 0);
  assert.equal(gmul(1, 200), 200);
  assert.equal(gmul(2, 128), 0x1d);
  assert.equal(gmul(3, 7), gmul(7, 3));
});

test('generator polynomial for 7 error words', () => {
  assert.deepEqual(generator(7), [1, 127, 122, 154, 164, 11, 68, 117]);
});

test('HELLO WORLD at version 1-M gives the published codewords', () => {
  const data = toCodewords(encodeData('HELLO WORLD', 'alnum', 1), dataCodewords(1, 'M'));
  assert.deepEqual(data, [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]);
  assert.deepEqual(rsRemainder(data, 10), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
});

test('format bits match the published table', () => {
  assert.equal(bin(formatBits('M', 0)), '101010000010010');
  assert.equal(bin(formatBits('L', 0)), '111011111000100');
  assert.equal(bin(formatBits('H', 7)), '000100000111011');
});

test('mode detection', () => {
  assert.equal(pickMode('0123'), 'numeric');
  assert.equal(pickMode('HELLO 42'), 'alnum');
  assert.equal(pickMode('hello'), 'byte');
});

test('numeric and byte encoding lengths', () => {
  assert.equal(encodeData('01234567', 'numeric', 1).length, 4 + 10 + 10 + 10 + 7);
  assert.equal(encodeData('abc', 'byte', 1).length, 4 + 8 + 24);
  assert.equal(encodeData('é', 'byte', 1).length, 4 + 8 + 16);
});

test('capacity and version choice', () => {
  assert.equal(dataCodewords(1, 'L'), 19);
  assert.equal(dataCodewords(6, 'H'), 60);
  assert.equal(chooseVersion('hello', 'M').version, 1);
  assert.equal(chooseVersion('a'.repeat(30), 'M').version, 3);
  assert.throws(() => chooseVersion('a'.repeat(500), 'L'));
});

test('multi block interleaving keeps total length', () => {
  const data = Array.from({ length: dataCodewords(5, 'Q') }, (_, i) => i);
  assert.equal(interleave(data, 5, 'Q').length, 134);
});

test('symbol has finder patterns, timing and the dark module', () => {
  const q = makeQr('https://example.com', { level: 'M' });
  assert.equal(q.size, 17 + 4 * q.version);
  const m = q.modules;
  for (let i = 0; i < 7; i++) { assert.ok(m[0][i] && m[6][i] && m[i][0] && m[i][6]); }
  assert.equal(m[3][3], true); assert.equal(m[1][1], false);
  assert.equal(m[q.size - 8][8], true);
  for (let i = 8; i < q.size - 8; i++) assert.equal(m[6][i], i % 2 === 0);
});

test('format info is written twice with the same bits', () => {
  const q = makeQr('HELLO', { level: 'Q' }), bits = formatBits('Q', q.mask), m = q.modules, n = q.size;
  for (let i = 0; i < 8; i++) assert.equal(m[8][n - 1 - i], ((bits >>> i) & 1) === 1);
  for (let i = 0; i <= 5; i++) assert.equal(m[i][8], ((bits >>> i) & 1) === 1);
});

test('same input gives the same symbol and different input differs', () => {
  assert.deepEqual(makeQr('abc').modules, makeQr('abc').modules);
  assert.notDeepEqual(makeQr('abc').modules, makeQr('abd').modules);
});

test('the chosen mask has the lowest penalty', () => {
  const best = makeQr('QR FORGE'), scores = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => penalty(makeQr('QR FORGE', { mask: k }).modules));
  assert.equal(penalty(best.modules), Math.min(...scores));
});

test('bad level and svg output', () => {
  assert.throws(() => makeQr('x', { level: 'Z' }));
  const svg = toSvg(makeQr('hi'));
  assert.match(svg, /^<svg /);
  assert.match(svg, /viewBox="0 0 29 29"/);
});
