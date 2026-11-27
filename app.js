import { makeQr, toSvg } from './src/matrix.js';

const $ = (id) => document.getElementById(id);
$('mask').innerHTML += [0, 1, 2, 3, 4, 5, 6, 7].map((k) => `<option>${k}</option>`).join('');
function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
let current = '';
function draw() {
  const text = $('text').value;
  try {
    if (!text) throw new Error('Type something to encode');
    const q = makeQr(text, { level: $('lvl').value, mask: $('mask').value === '' ? undefined : +$('mask').value });
    current = toSvg(q, { dark: css('--qd'), light: css('--ql') });
    $('out').innerHTML = current; $('err').textContent = '';
    $('info').textContent = `version ${q.version}, ${q.size} x ${q.size}, ${q.mode}, mask ${q.mask}`;
  } catch (e) { $('err').textContent = e.message; }
}
$('text').oninput = draw; $('lvl').onchange = draw; $('mask').onchange = draw;
$('theme').onclick = () => { const d = document.documentElement; d.dataset.theme = d.dataset.theme === 'dark' ? '' : 'dark'; draw(); };
$('dl').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toSvg(makeQr($('text').value, { level: $('lvl').value }))], { type: 'image/svg+xml' }));
  a.download = 'qr.svg'; a.click();
};
draw(); window.__ready = true;
