// Draws the artwork, paints it with an SVG filter and renders it through headless Chrome.
// Run: node tools/art.mjs [name ...]   then: python tools/webp.py
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// ---------- helpers
let seed = 1;
const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const n = v => +v.toFixed(1);
const smooth = (p, closed = true) => {
  const L = p.length, g = i => closed ? p[(i + L) % L] : p[Math.max(0, Math.min(L - 1, i))];
  let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 0; i < (closed ? L : L - 1); i++) {
    const [a, b, c, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return d + (closed ? 'Z' : '');
};
const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const S = (d, stroke, w = 1, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" ${extra}/>`;
const circ = (x, y, r, fill, extra = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" ${extra}/>`;
const G = (t, s) => `<g transform="${t}">${s}</g>`;
const at = (x, y, s, k = 1, flip = 1) => G(`translate(${n(x)} ${n(y)}) scale(${k * flip} ${k})`, s);
const grad = (id, stops, v = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${v ? 0 : 1}" y2="${v ? 1 : 0}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;

// ---------- plants
const leaf = (len, w, bend, a, b, rib) => { // two-tone painted leaf growing up from 0,0
  const L = [], Rr = [], M = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9, x = bend * t * t, y = -len * t, k = w * Math.pow(Math.sin(Math.PI * Math.pow(t, .8)), .9);
    M.push([x, y]); L.push([x - k, y + k * .1]); Rr.push([x + k, y + k * .1]);
  }
  let s = P(smooth([...L, ...M.slice(0, -1).reverse()]), a) + P(smooth([...Rr, ...M.slice(0, -1).reverse()]), b);
  if (w > 5) { let v = ''; for (let i = 1; i < 9; i++) { const j = Math.min(9, i + 1); v += `M${n(M[i][0])} ${n(M[i][1])}L${n(L[j][0] * .9 + M[j][0] * .1)} ${n(L[j][1])}M${n(M[i][0])} ${n(M[i][1])}L${n(Rr[j][0] * .9 + M[j][0] * .1)} ${n(Rr[j][1])}`; } s += S(v, rib, .5, 'opacity=".55"'); }
  return s + S(smooth(M, false), rib, w > 5 ? 1.2 : .6);
};
const GREEN = ['#7b9a76', '#557a5c', '#ccd6ab'], DEEP = ['#4f7564', '#34574a', '#a3bb9b'], LIME = ['#a9ab66', '#828a4a', '#e3deaa'];
const bush = (x, y, s, c = GREEN, k = 9, w = 13) => { // banana-leaf fan
  const o = []; for (let i = 0; i < k; i++) { const u = i / (k - 1) * 2 - 1; o.push([Math.abs(u), u]); }
  return at(x, y, o.sort((a, b) => b[0] - a[0]).map(([m, u]) => G(`rotate(${n(u * 72)})`, leaf(118 - m * 34, w, u * 34, ...c))).join(''), s);
};
const palm = (x, y, h, s = 1, c = GREEN) => {
  let t = '', lean = 16;
  for (let i = 0; i < h / 7; i++) { const u = i * 7 / h; t += P(`M${n(-6 + 2 * u + lean * u * u)} ${n(-i * 7)}q${n(6 - 2 * u)} 4 ${n(12 - 4 * u)} 0l-1 -8h-${n(10 - 4 * u)}z`, i % 2 ? '#a9774f' : '#8f5f3e'); }
  let f = '';
  for (const a of [-98, 98, -72, 72, -46, 46, -22, 22, 2]) {
    let l = '', M = []; const b = a / 98 * 52, len = 92 - Math.abs(a) * .12;
    for (let i = 0; i <= 19; i++) { const u = i / 19, px = b * u * u * 1.3, py = -len * u; M.push([px, py]); if (i > 1) { const q = 17 * Math.sin(Math.PI * Math.pow(u, .7)) + 3; for (const sd of [-1, 1]) l += `<path d="M${n(px)} ${n(py)}q${n(sd * q * .6)} ${n(-q * .5)} ${n(sd * q)} ${n(q * .25)}q${n(-sd * q * .5)} ${n(-q * .3)} ${n(-sd * q)} ${n(-q * .05)}z" fill="${sd < 0 ? c[0] : c[1]}"/>`; } }
    f += G(`rotate(${a})`, l + S(smooth(M, false), c[2], 1.4));
  }
  return at(x, y, t + G(`translate(${lean} ${-h})`, f + circ(-5, 4, 5, '#c9762f') + circ(5, 5, 5, '#b3621f') + circ(0, 9, 5, '#d98a3c')), s);
};
const rosette = (a, b, r = 11) => { let s = ''; for (let i = 0; i < 9; i++) s += `<path transform="rotate(${i * 40})" d="M0 0C${r * .32} ${-r * .4} ${r * .25} ${-r * .8} 0 ${-r}C${-r * .25} ${-r * .8} ${-r * .32} ${-r * .4} 0 0" fill="${i % 2 ? a : b}"/>`; return s; };
const flower = (r, a, b, c, k = 5) => { let s = ''; for (let i = 0; i < k; i++) s += `<path transform="rotate(${i * 360 / k})" d="M0 0C${n(r * .75)} ${n(-r * .3)} ${n(r * .55)} ${n(-r * 1.05)} 0 ${n(-r * .88)}C${n(-r * .55)} ${n(-r * 1.05)} ${n(-r * .75)} ${n(-r * .3)} 0 0" fill="${a}" stroke="${b}" stroke-width="${n(r * .06)}"/>`; return s + circ(0, 0, r * .24, c); };
const marigold = (r, a = '#e9a03c', b = '#cf7a2a', c = '#f5c766') => { let s = ''; for (const [q, f, m] of [[1, b, 12], [.76, a, 10], [.48, c, 8]]) { let d = ''; for (let i = 0; i < m; i++) { const t = i / m * 6.283; d += `<circle cx="${n(Math.cos(t) * r * q * .78)}" cy="${n(Math.sin(t) * r * q * .78)}" r="${n(r * q * .27)}"/>`; } s += `<g fill="${f}">${d}<circle r="${n(r * q * .8)}"/></g>`; } return s; };
const DEFS = `<g id="ma">${marigold(6)}</g><g id="mb">${marigold(6, '#f3cf72', '#dfae4a', '#fae8ae')}</g><g id="rd">${rosette('#1f5a49', '#2c6b52')}</g><g id="rm">${rosette('#3f8263', '#58986f')}</g><g id="rl">${rosette('#6da873', '#8fc07f')}</g><g id="fp">${flower(8, '#e6a0a0', '#bd6670', '#f3d28e')}</g><g id="fw">${flower(8, '#fdf4e8', '#dcb9a4', '#dfa94c')}</g><g id="fr">${flower(8, '#b9505a', '#7d2a3c', '#f0cf8a')}</g>`;
const use = (id, x, y, s = 1, r = 0) => `<use href="#${id}" transform="translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${n(s * 10) / 10})"/>`;
const tree = (x, y, h, blobs, deco, s = 1) => { // canopy of leaf rosettes on a curling trunk
  let o = P(smooth([[-9, 2], [-5, -h * .4], [-12, -h * .75], [-4, -h * .95], [6, -h * .95], [5, -h * .7], [7, -h * .4], [11, 2]]), '#8a5a3c') + S(`M-2 0Q2 ${-h * .4} -4 ${-h * .8}M4 -2Q6 ${-h * .3} 2 ${-h * .6}`, '#5f3a28', 1.2);
  for (const [bx, by, br] of blobs) o += S(`M0 ${-h * .7}Q${bx * .3} ${by + br} ${bx} ${by}`, '#8a5a3c', 5);
  for (const [bx, by, br] of blobs) o += circ(bx, by, br * .92, '#1d5443');
  for (const [id, q, off] of [['rd', 1.05, 0], ['rm', .9, -.12], ['rl', .62, -.3]]) for (const [bx, by, br] of blobs) for (let i = 0, m = br * (id === 'rl' ? .3 : .62); i < m; i++) { const a = i * 2.4, d = Math.sqrt((i + .5) / m) * br * q; o += use(id, bx + Math.cos(a) * d + br * off * .5, by + Math.sin(a) * d + br * off, rnd(.9, 1.2), rnd(360)); }
  if (deco) for (const [bx, by, br] of blobs) for (let i = 0; i < br / 5; i++) { const a = rnd(6.28), d = Math.sqrt(rnd()) * br * .9; o += deco(bx + Math.cos(a) * d, by + Math.sin(a) * d); }
  return at(x, y, o, s);
};
const mango = (x, y) => G(`translate(${n(x)} ${n(y)})`, S('M0 -8V-2', '#5f3a28', 1) + P('M0 -3C7 -4 9 4 4 10C0 15 -6 11 -6 4C-6 0 -4 -3 0 -3', '#f2b134') + P('M0 -3C7 -4 9 4 4 10C6 4 4 0 0 -3', '#e2773a'));
const cypress = (x, y, h, w, c = ['#2f6f58', '#174a3d', '#6ba888']) => {
  let v = ''; for (let i = 1; i < h / 8; i++) { const u = i * 8 / h, k = w * Math.sin(Math.PI * Math.pow(u, .62)) * .6 - 2; for (let q = -k; q <= k - 3; q += 7) v += `M${n(q)} ${n(-h + i * 8)}q3.5 5 7 0`; }
  return at(x, y, rect(-3, -8, 6, 10, '#8a5a3c') + P(`M0 ${-h}C${w * .5} ${-h * .75} ${w * 1.35} ${-h * .3} ${w * .5} -6Q0 0 ${-w * .5} -6C${-w * 1.35} ${-h * .3} ${-w * .5} ${-h * .75} 0 ${-h}`, c[0]) + P(`M0 ${-h}C${w * .5} ${-h * .75} ${w * 1.35} ${-h * .3} ${w * .5} -6Q${w * .3} -3 0 -2C${w * .7} ${-h * .3} ${w * .2} ${-h * .7} 0 ${-h}`, c[1], 'opacity=".7"') + S(v, c[2], .8, 'opacity=".7"'));
};
const stem = (x, y, h, bend, head, s = 1, c = GREEN) => at(x, y, S(`M0 0Q0 ${-h * .6} ${bend} ${-h}`, c[1], 1.8) + G(`translate(${n(bend * .12)} ${n(-h * .22)}) rotate(-42)`, leaf(h * .38, 5, -6, ...c)) + G(`translate(${n(bend * .3)} ${n(-h * .45)}) rotate(46)`, leaf(h * .32, 4.6, 6, ...c)) + G(`translate(${bend} ${-h})`, head), s);
const HEADS = { rose: () => use('fr', 0, 0, 1.3), pink: () => use('fp', 0, 0, 1.4), white: () => use('fw', 0, 0, 1.3), mari: () => use('ma', 0, 0, 1.6), gold: () => use('mb', 0, 0, 1.6) };
const flowerbed = (y, kinds, x0 = -5, x1 = 490, gap = 25, h = 60) => { let o = ''; for (let x = x0; x < x1; x += gap * rnd(.7, 1.25)) o += stem(x, y + rnd(8), h * rnd(.6, 1.2), rnd(-14, 14), HEADS[kinds[Math.floor(rnd(kinds.length))]](), 1, rnd() > .5 ? GREEN : LIME); return o; };
const grass = (y, h, a, b) => { let d = `M-5 ${y + h}V${y}`; for (let x = -5; x < 490; x += 9) d += `q2 ${-rnd(6, 13)} 4 ${-rnd(5, 9)}q1 8 5 ${n(8)}`; return rect(-5, y, 495, h + 5, a) + P(`M-5 ${y + h}V${y + 2}H490V${y + h}Z`, a) + (() => { let s = ''; for (let i = 0; i < 90; i++) { const x = rnd(480), yy = y + rnd(h); s += `M${n(x)} ${n(yy)}q-1 -5 -4 -8M${n(x)} ${n(yy)}q1 -6 3 -9`; } return S(s, b, 1); })(); };

// ---------- architecture
const cusp = (cx, y, hw, h, k = 9) => { // multifoil pointed arch, from left springing to right
  const p = []; for (let i = 0; i <= k; i++) { const t = i / k * 2 - 1, u = Math.abs(t); p.push([cx + Math.sign(t) * hw * Math.sin(u * Math.PI / 2), y - h * (.7 * Math.cos(u * Math.PI / 2) + .3 * Math.pow(1 - u, 1.8))]); }
  let d = `L${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 1; i < p.length; i++) { const r = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) * .56; d += `A${n(r)} ${n(r)} 0 0 1 ${n(p[i][0])} ${n(p[i][1])}`; }
  return d;
};
const hole = (cx, spring, base, hw, h, k) => `M${n(cx - hw)} ${n(base)}${cusp(cx, spring, hw, h, k)}L${n(cx + hw)} ${n(base)}Z`;
const finial = (x, y, s, c = '#e0a63a') => at(x, y, P('M-1 0V-20L0 -30L1 -20V0Z', c) + circ(0, -3, 4, c) + circ(0, -10, 3, c) + circ(0, -15.5, 2, c) + circ(-1, -4, 1.2, '#fff0b8'), s);
const dome = (cx, y, r, c) => {
  const prof = k => [[r * .86 * k, 0], [r * 1.04 * k, -r * .38], [r * .97 * k, -r * .8], [r * .62 * k, -r * 1.2], [r * .2 * k, -r * 1.5], [0, -r * 1.78]];
  const full = [...prof(-1), ...prof(1).reverse().slice(1)];
  let s = P(smooth(full, false) + 'Z', c.light) + P(smooth(prof(1), false) + `L0 0Z`, c.mid, 'opacity=".55"');
  for (const k of [-.72, -.4, 0, .4, .72]) s += S(smooth(prof(k || .001), false), c.dark, .8, 'opacity=".75"');
  let pet = ''; const m = Math.max(5, Math.round(r / 5)); for (let i = 0; i < m; i++) { const w = r * 1.96 / m, x = -r * .98 + i * w; pet += `M${n(x)} 0q0 ${n(-r * .26)} ${n(w / 2)} ${n(-r * .32)}q${n(w / 2)} ${n(r * .06)} ${n(w / 2)} ${n(r * .32)}z`; }
  s += P(pet, c.trim, `stroke="${c.dark}" stroke-width=".7"`) + rect(-r * 1.04, -1, r * 2.08, r * .1 + 2, c.dark);
  return at(cx, y, s + finial(0, -r * 1.72, r / 30, c.gold));
};
const column = (x, top, bot, w, c) => rect(x - w / 2, top, w, bot - top, c.light) + rect(x + w * .1, top, w * .4, bot - top, c.mid, 'opacity=".6"') + S(`M${x - w * .2} ${top + 8}V${bot - 8}`, c.dark, .6) + rect(x - w * .8, bot - 7, w * 1.6, 7, c.trim, `stroke="${c.dark}" stroke-width=".6"`) + rect(x - w * .65, bot - 12, w * 1.3, 5, c.mid) + rect(x - w * .8, top, w * 1.6, 6, c.trim, `stroke="${c.dark}" stroke-width=".6"`) + P(`M${x - w * .6} ${top + 6}h${w * 1.2}l${-w * .3} 7h${-w * .6}z`, c.mid);
const chajja = (x, y, w, h, c) => { let br = ''; for (let i = 0; i <= w / 16; i++) br += rect(x + i * (w - 4) / Math.floor(w / 16), y + h, 4, 6, c.dark); return br + P(`M${x} ${y}H${x + w}L${x + w + 12} ${y + h}H${x - 12}Z`, c.trim, `stroke="${c.dark}" stroke-width=".8"`) + S(`M${x - 9} ${y + h - 3}H${x + w + 9}`, c.dark, .7); };
const parapet = (x, y, w, c) => { let d = ''; const m = Math.round(w / 9), q = w / m; for (let i = 0; i < m; i++) d += `M${n(x + i * q)} ${y}v-5q${n(q / 2)} -9 ${n(q)} 0v5z`; return P(d, c.light, `stroke="${c.dark}" stroke-width=".7"`); };
const pavilion = (cx, by, w, h, c, inner = '') => {
  const hw = w / 2, top = by - h, cols = [cx - hw + 7, cx + hw - 7];
  return inner + rect(cx - hw - 12, by - 9, w + 24, 9, c.mid) + rect(cx - hw - 7, by - 16, w + 14, 8, c.light, `stroke="${c.dark}" stroke-width=".6"`)
    + P(hole(cx, top + h * .46, top + h * .48, hw - 13, h * .36, 9).replace('Z', '') + `H${cx + hw}V${top}H${cx - hw}V${top + h * .48}Z`, c.light, `stroke="${c.dark}" stroke-width=".8"`)
    + S(hole(cx, top + h * .46, top + h * .48, hw - 17, h * .325, 9).replace(/L[^LA]*Z$/, '').replace(/^M[^L]*L/, 'M'), c.gold, 1)
    + [[-1, 1], [1, 1]].map(([q]) => at(cx + q * (hw - 17), top + 17, G('scale(.62)', flower(11, c.trim, c.dark, c.gold, 8)))).join('')
    + cols.map(x => column(x, top + h * .3, by - 16, 11, c)).join('')
    + chajja(cx - hw - 4, top - 13, w + 8, 12, c) + rect(cx - hw + 2, top - 26, w - 4, 13, c.light, `stroke="${c.dark}" stroke-width=".6"`) + parapet(cx - hw + 2, top - 26, w - 4, c)
    + dome(cx, top - 33, w * .33, c);
};
const jali = (y, h, c, id) => `<defs><pattern id="${id}" width="22" height="${h - 14}" y="${y + 7}" patternUnits="userSpaceOnUse"><rect width="22" height="${h}" fill="${c.dark}" opacity=".35"/><path d="M11 0L22 ${(h - 14) / 2}L11 ${h - 14}L0 ${(h - 14) / 2}ZM0 0L22 ${h - 14}M22 0L0 ${h - 14}" fill="none" stroke="${c.light}" stroke-width="2.6"/><circle cx="11" cy="${(h - 14) / 2}" r="3.6" fill="${c.trim}"/></pattern></defs>` + rect(-5, y + 7, 490, h - 14, `url(#${id})`) + rect(-5, y, 490, 8, c.light, `stroke="${c.dark}" stroke-width=".7"`) + rect(-5, y + h - 8, 490, 8, c.light, `stroke="${c.dark}" stroke-width=".7"`) + [0, 120, 240, 360, 480].map(x => rect(x - 8, y - 5, 16, h + 5, c.light, `stroke="${c.dark}" stroke-width=".7"`) + rect(x - 11, y - 9, 22, 6, c.trim, `stroke="${c.dark}" stroke-width=".7"`) + at(x, y + h / 2, G('scale(.6)', flower(9, c.trim, c.dark, c.gold, 6)))).join('');
const garland = (x0, y0, x1, y1, sag, id = 'ma', step = 8, s = 1) => { let o = ''; const L = Math.hypot(x1 - x0, y1 - y0) + sag * 1.2, m = Math.max(2, Math.round(L / step)); for (let i = 0; i <= m; i++) { const t = i / m; o += use(i % 4 === 3 ? 'mb' : id, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 4 * sag * t * (1 - t), s, i * 40); } return o; };
const drop = (x, y, len, s = 1) => garland(x, y, x, y + len, 0, 'ma', 8 * s, s) + G(`translate(${x} ${y + len + 4}) rotate(180) scale(${s})`, leaf(16, 4, 0, ...GREEN));

// ---------- animals
const peacock = (x, y, s, flip = 1) => {
  let t = P(smooth([[-14, -44], [-50, -34], [-96, -8], [-140, 22], [-168, 44], [-150, 50], [-112, 36], [-66, 8], [-20, -20]]), '#4a7a5c');
  for (let r = 0; r < 6; r++) for (let j = -1; j <= 1; j++) { const u = .22 + r * .145, px = -14 - 142 * u, py = -34 + 78 * Math.pow(u, 1.35) + j * (4 + 9 * Math.sin(Math.PI * u)); t += S(`M${n(px + 24)} ${n(py - 13)}L${n(px)} ${n(py)}`, '#8fbf5a', .8) + G(`translate(${n(px)} ${n(py)}) rotate(-28)`, '<ellipse rx="7" ry="5" fill="#a9b45c"/><ellipse rx="5" ry="3.8" fill="#c08a3a"/><ellipse rx="3.4" ry="2.7" fill="#3a8f98"/><ellipse cx="-.6" rx="1.8" ry="1.5" fill="#27386b"/>'); }
  const body = [[46, -91], [40, -99], [31, -96], [27, -84], [23, -66], [6, -53], [-18, -45], [-30, -34], [-14, -23], [8, -17], [28, -27], [39, -46], [39, -66], [41, -82]];
  let c = ''; for (let i = -2; i <= 2; i++) c += S(`M36 -98Q${34 + i * 3} -106 ${34 + i * 5} ${-113 + Math.abs(i)}`, '#1b4f9c', .9) + circ(34 + i * 5, -114 + Math.abs(i), 1.8, '#3a8f98');
  let sc = ''; for (let i = 0; i < 5; i++) for (let j = 0; j < 4 - (i > 3); j++) sc += `M${-20 + i * 9 + j} ${-42 + j * 5}q4 5 8 0`;
  return at(x, y, S('M2 -20L0 -1M0 -1l8 0M0 -1l-5 0M14 -21L15 -1M15 -1l8 0M15 -1l-5 0', '#8a5a3c', 1.8) + t + P(smooth(body), '#2c5f8e') + P(smooth([[39, -84], [35, -66], [32, -46], [16, -28], [28, -27], [39, -46], [39, -66]]), '#3f93a0', 'opacity=".75"') + P(smooth([[-30, -36], [-10, -50], [12, -48], [18, -36], [4, -25], [-14, -25]]), '#e9cf9a') + S(sc, '#9a6a35', 1) + P('M45 -94L57 -88L44 -86Z', '#d8b98a') + S('M35 -95Q40 -98 45 -94M36 -89Q41 -87 45 -90', '#f3ead8', 1.3) + circ(40.5, -92, 1.5, '#141414') + c, s, flip);
};
const parrot = (x, y, s, flip = 1) => at(x, y, P(smooth([[0, 0], [-6, 14], [-13, 38], [-8, 38], [2, 18]]), '#2f8a4c') + P(smooth([[8, -22], [0, -26], [-7, -20], [-8, -6], [-4, 8], [4, 9], [9, -2], [10, -13]]), '#58b257') + P(smooth([[-7, -10], [-2, -12], [3, -2], [-3, 14], [-8, 6]]), '#2f8a4c') + P('M8 -22Q15 -20 11 -12Q8 -15 7 -17Z', '#d6404a') + S('M0 -13Q6 -10 9 -13', '#d6404a', 1.6) + circ(4, -20, 1.3, '#1a1a1a'), s, flip);
const elephant = (x, y, s) => {
  const skin = '#6d6a7c', dk = '#4d4a5e', gold = '#eab545', red = '#b8263f';
  const body = [[26, 60], [52, 42], [96, 38], [130, 38], [148, 22], [172, 18], [190, 34], [197, 62], [200, 92], [205, 120], [214, 134], [226, 130], [233, 138], [222, 150], [204, 148], [190, 128], [183, 104], [172, 98], [163, 106], [160, 130], [160, 172], [134, 172], [130, 132], [108, 124], [80, 124], [72, 138], [70, 172], [42, 172], [38, 132], [24, 104], [20, 78]];
  let o = P(smooth([[88, 112], [90, 172], [68, 172], [58, 112]]), dk) + P(smooth([[142, 100], [184, 110], [180, 172], [156, 172], [148, 130]]), dk) + S('M23 64Q6 84 12 118', dk, 3) + S('M12 118l-3 8M12 118l3 8M12 118v9', '#2d2a3a', 1.6) + P(smooth(body), skin);
  o += S('M188 92q6 3 11 0M190 104q6 3 12 0M194 116q6 3 11 -1M199 128q5 1 9 -4', dk, 1) + [46, 54, 62, 138, 146, 154].map(q => `<ellipse cx="${q}" cy="170" rx="3.4" ry="3" fill="#d9cdbd"/>`).join('') + P('M184 96Q198 112 214 104Q200 104 192 88Z', '#fff6e2', 'stroke="#c9b48a" stroke-width=".7"');
  o += [44, 134].map(q => rect(q - 3, 156, 30, 4, gold) + [0, 1, 2, 3, 4].map(i => circ(q + 1 + i * 6, 162, 2, gold)).join('')).join('');
  // jhool (saddle cloth)
  o += P('M48 45Q90 32 128 38L130 118Q88 126 44 116Z', red) + S('M52 52L49 109Q88 118 125 111L123 45', gold, 3) + S('M58 56L56 102Q88 109 118 104L117 51', '#f7d98a', .9);
  let t = ''; for (let i = 0; i < 12; i++) { const q = 47 + i * 7.3, yy = 118 + Math.sin(i / 11 * 3.14) * 3; t += S(`M${n(q)} ${n(yy)}v6`, gold, 1.4) + circ(q, yy + 7, 2.2, '#2a8f86'); }
  o += t + G('translate(87 80)', flower(17, gold, '#8f5c12', '#2a8f86', 8) + flower(8, '#fbe9bd', '#8f5c12', red, 8)) + [[64, 64], [110, 62], [64, 98], [110, 98]].map(([a, b]) => G(`translate(${a} ${b})`, flower(5, '#f7d98a', '#8f5c12', red, 6))).join('');
  // ear and head jewels
  o += P(smooth([[146, 36], [160, 42], [163, 66], [152, 94], [136, 90], [126, 64], [132, 42]]), '#7f7b8f', `stroke="${dk}"`) + P(smooth([[145, 46], [155, 52], [156, 68], [148, 84], [139, 80], [134, 62], [138, 50]]), '#d99aa0', 'opacity=".75"') + P(smooth([[160, 18], [178, 16], [193, 36], [197, 66], [188, 74], [178, 50]]), red) + S(smooth([[160, 18], [178, 50], [188, 74], [197, 66], [193, 36]], false), gold, 2.4) + G('translate(184 40)', flower(7, gold, '#8f5c12', '#fff', 6)) + circ(190, 60, 2.6, gold) + P('M171 67Q177 61 185 67Q178 71 171 67', '#fff6e2') + circ(179, 66.4, 2.5, '#17131f') + S('M169 67Q177 59 187 67M171 72q7 3 13 0', '#17131f', 1.1);
  // howdah
  o += rect(60, 24, 56, 16, gold, 'stroke="#8f5c12"') + rect(64, 28, 48, 8, '#2a8f86') + [64, 88, 112].map(q => rect(q - 2, -26, 4, 52, gold, 'stroke="#8f5c12" stroke-width=".5"')).join('') + P(`M56 -26Q60 -44 74 -48Q86 -52 88 -64Q90 -52 102 -48Q116 -44 120 -26Z`, red, `stroke="${gold}" stroke-width="2"`) + S('M74 -46Q70 -36 70 -27M102 -46Q106 -36 106 -27M88 -58V-27', gold, 1);
  let v = ''; for (let i = 0; i < 8; i++) v += `M${56 + i * 8} -27q4 11 8 0z`; o += P(v, gold) + finial(88, -58, .7) + garland(64, -20, 112, -20, 12, 'ma', 6, .55);
  return at(x, y - 172 * s, o, s);
};
const lotus = (x, y, s, c = ['#f4a3b5', '#e06c8c', '#fde3e3']) => at(x, y, '<ellipse cy="3" rx="26" ry="5" fill="#2f7a5c"/><ellipse cy="2" rx="22" ry="3.4" fill="#58a077"/>' + [[-66, 1], [66, 1], [-40, 0], [40, 0], [-18, 2], [18, 2], [0, 0]].map(([a, k]) => G(`rotate(${a})`, P('M0 1C7 -6 6 -15 0 -21C-6 -15 -7 -6 0 1', c[k], `stroke="${c[1]}" stroke-width=".6"`))).join(''), s);
const water = (y, h, a, b, line, id) => { let w = ''; for (let i = 0; i < 46; i++) { const x = rnd(-10, 480), yy = y + 5 + rnd(h - 6), l = rnd(10, 32); w += `M${n(x)} ${n(yy)}q${n(l / 4)} -3 ${n(l / 2)} 0t${n(l / 2)} 0`; } return `<defs>${grad(id, [[0, a], [1, b]])}</defs>` + rect(-5, y, 490, h + 3, `url(#${id})`) + S(w, line, 1, 'opacity=".6"'); };
const diya = (x, y, s) => at(x, y, '<ellipse cy="-14" rx="26" ry="24" fill="#ffc45c" opacity=".16"/><ellipse cy="-13" rx="14" ry="15" fill="#ffd98a" opacity=".28"/>' + P('M0 -28C6 -19 6 -12 0 -9C-6 -12 -6 -19 0 -28', '#ffb02e') + P('M0 -21C3 -16 3 -12 0 -10C-3 -12 -3 -16 0 -21', '#fff6cf') + P('M-17 -9Q0 -4 17 -9Q14 5 0 5Q-14 5 -17 -9', '#b5562c') + P('M-17 -9Q0 -14 17 -9Q0 -4 -17 -9', '#7b3319') + S('M-13 -2Q0 3 13 -2', '#f0b45c', 1.2, 'stroke-dasharray="1 3"'), s);

// ---------- stone palettes
const BLUSH = { light: '#efd0bd', mid: '#d6a594', dark: '#a06a60', trim: '#faeadb', gold: '#c99a48' };
const IVORY = { light: '#f3e8d2', mid: '#d8c39e', dark: '#9b7d57', trim: '#fdf7e9', gold: '#c99a48' };
const HONEY = { light: '#f1d79c', mid: '#dbb067', dark: '#a2733a', trim: '#fdf1cf', gold: '#c0703a' };
const MAROON = { light: '#b2545a', mid: '#8c3645', dark: '#5f2233', trim: '#e9c17a', gold: '#e2b45c' };
const SAGE = { light: '#c4d3b8', mid: '#97b094', dark: '#5f8068', trim: '#eef2de', gold: '#c99a48' };
const NIGHT = { light: '#a99cb8', mid: '#7d719b', dark: '#51487a', trim: '#cfc3d2', gold: '#e8c06a' };
const tint = (c, to, k) => { const h = v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)), a = h(c), b = h(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const mist = (c, to, k) => Object.fromEntries(Object.entries(c).map(([a, b]) => [a, tint(b, to, k)]));

// ---------- finer plants
const twigs = (o) => { // real branching: tapered limbs, leaves only at the tips so sky shows through
  const { x, y, h, lean = 0, split = 3, depth = 5, open = .5, leafL = 15, leafW = 2.6, pal = [GREEN, DEEP, LIME], deco, per = 7, bark = ['#8d6a4f', '#6d4d3a'], w = 7, first = .34, dir = -90, gnarl = .16 } = o;
  let wood = '', back = '', front = '', extra = '';
  const cluster = (cx, cy, a, k) => { let s = ''; for (let i = 0; i < per; i++) { const q = a + (i / (per - 1) - .5) * 190 + rnd(-14, 14); s += G(`translate(${n(cx)} ${n(cy)}) rotate(${n(q + 90)}) scale(${n(rnd(8, 11.5)) / 10 * k})`, leaf(leafL, leafW, rnd(-3, 3), ...pal[Math.floor(rnd(pal.length))])); } return s; };
  const grow = (x0, y0, a, len, wd, d) => {
    const mx = x0 + Math.cos(a) * len * .5 + rnd(-1, 1) * len * gnarl, my = y0 + Math.sin(a) * len * .5 + rnd(-1, 1) * len * gnarl * .6, x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
    wood += S(`M${n(x0)} ${n(y0)}Q${n(mx)} ${n(my)} ${n(x1)} ${n(y1)}`, bark[0], n(wd)) + (wd > 2 ? S(`M${n(x0 + wd * .22)} ${n(y0)}Q${n(mx + wd * .22)} ${n(my)} ${n(x1 + wd * .15)} ${n(y1)}`, bark[1], n(wd * .4), 'opacity=".6"') : '');
    if (d <= 2) { const c = cluster(x1, y1, a * 57.3, d === 0 ? 1 : .85); if (rnd() > .5) front += c; else back += c; if (deco && rnd() < (o.rate ?? .5)) extra += deco(x1 + rnd(-6, 6), y1 + rnd(-2, 8)); }
    if (d > 0) { const m = d === depth ? split : rnd() > .25 ? 2 : 3; for (let i = 0; i < m; i++) { const u = m === 1 ? 0 : i / (m - 1) * 2 - 1; grow(x1, y1, a + u * open * rnd(.75, 1.2) + (o.droop || 0) * (depth - d) * Math.sign(Math.cos(a)) * .1, len * rnd(.66, .86), wd * .64, d - 1); } }
  };
  grow(x, y, (dir + lean) / 57.3, h * first, w, depth);
  return back + wood + front + extra;
};
const palmF = (x, y, h, s = 1, c = GREEN, lean = 18) => { // slim palm, fine leaflets
  let t = ''; for (let i = 0; i < h / 4; i++) { const u = i * 4 / h; t += P(`M${n(-4 + 1.6 * u + lean * u * u)} ${n(-i * 4)}q${n(4 - 1.6 * u)} 2.4 ${n(8 - 3.2 * u)} 0l-.6 -4.6h-${n(6.6 - 3 * u)}z`, i % 2 ? '#a98a6c' : '#8c6c52'); }
  let f = ''; for (const a of [-78, 80, -100, 98, -52, 56, -28, 32, 4]) { let l = ''; const len = 92, q0 = a / 57.3, M = [], g = 26 + 34 * Math.abs(Math.sin(q0));
    for (let i = 0; i <= 40; i++) { const u = i / 40, px = len * Math.sin(q0) * u, py = -len * Math.cos(q0) * .8 * u - 14 * u + g * 1.5 * u * u; M.push([px, py]); const q = 21 * Math.pow(Math.sin(Math.PI * Math.pow(u, .62)), .7) + 2, out = Math.sign(a) * 5 * (.4 + u); if (i > 2) for (const sd of [-1, 1]) { const flatK = Math.abs(Math.cos(q0)); l += S(`M${n(px)} ${n(py)}q${n(sd * q * .5 * flatK + out * .4)} ${n(q * .1)} ${n(sd * q * .75 * flatK + out)} ${n(q * (.55 + .4 * (1 - flatK)))}`, c[sd < 0 ? 0 : 1], 1.25); } }
    f += l + S(smooth(M, false), c[2], 1); }
  return at(x, y, t + G(`translate(${lean} ${-h})`, f), s);
};
const plantain = (x, y, s, c = GREEN) => at(x, y, [-74, 72, -56, 55, -38, 40, -22, 24, -8, 9].map((a, i) => G(`rotate(${a + rnd(-4, 4)})`, leaf(104 + i * 5, 8.5, a * .45, ...c))).join(''), s);
const fern = (x, y, s, c = LIME) => at(x, y, [-66, 64, -42, 44, -20, 22, 1].map(a => { let l = '', M = []; const b = a * .5, len = 66; for (let i = 0; i <= 16; i++) { const u = i / 16, px = b * u * u, py = -len * u; M.push([px, py]); const q = 11 * (1 - u) + 1.5; for (const sd of [-1, 1]) l += G(`translate(${n(px)} ${n(py)}) rotate(${sd * 62})`, leaf(q, 1.5, 0, ...c)); } return G(`rotate(${a})`, l + S(smooth(M, false), c[1], .8)); }).join(''), s);
const spray = (x, y, h, kinds, m, wd, c = [GREEN, DEEP, LIME]) => { let o = ''; for (let i = 0; i < m; i++) { const xx = x + rnd(-1, 1) * wd, hh = h * rnd(.55, 1.15), b = rnd(-12, 12), pl = c[i % c.length]; o += at(xx, y + rnd(4), S(`M0 0Q0 ${n(-hh * .6)} ${n(b)} ${n(-hh)}`, pl[1], 1.1) + [.2, .36, .52, .68].map((t, j) => G(`translate(${n(b * t * t)} ${n(-hh * t)}) rotate(${j % 2 ? 48 : -48})`, leaf(hh * .24, 2.6, j % 2 ? 4 : -4, ...pl))).join('') + use(kinds[i % kinds.length], b, -hh, rnd(.6, .95), rnd(360)) + (i % 2 ? use(kinds[i % kinds.length], b * .5 + 5, -hh * .8, .45, rnd(360)) : '')); } return o; };
const poppy = '';

// ---------- finer buildings
const win = (x, y, w, h, c, glow) => P(hole(x, y - h * .45, y, w / 2, h * .55, 5), glow || c.dark, `opacity="${glow ? 1 : .55}"`) + S(hole(x, y - h * .45, y, w / 2 + 1, h * .6, 5), c.trim, .9);
const chhatri = (x, y, w, c) => { const h = w * .7; return [-.42, -.14, .14, .42].map(k => rect(x + k * w - .7, y - h, 1.5, h, c.mid)).join('') + rect(x - w * .5, y - h - 2, w, 2.4, c.dark) + P(`M${n(x - w * .52)} ${n(y - h - 2)}h${n(w * 1.04)}l${n(w * .09)} 3.4h${n(-w * 1.22)}z`, c.trim) + rect(x - w * .55, y - 2, w * 1.1, 2, c.trim) + dome(x, y - h - 3, w * .42, c); };
const block = (x, y, w, h, c, o = {}) => { // a wall with cornice, battlement and rows of little arched windows
  let s = `<rect x="${n(x)}" y="${n(y - h)}" width="${n(w)}" height="${n(h)}" fill="${c.light}"/>` + rect(x + w * .72, y - h, w * .28, h, c.mid, 'opacity=".35"');
  const m = Math.max(1, Math.round(w / (o.gap || 13))), rows = Math.floor((h - 8) / (o.row || 21)); for (let r = 0; r < rows; r++) { for (let i = 0; i < m; i++) s += win(x + (i + .5) * w / m, y - h + 21 + r * (o.row || 21), 5.4, 11, c, o.glow && rnd() < .72 ? o.glow : ''); s += rect(x, y - h + 24 + r * (o.row || 21), w, .8, c.dark, 'opacity=".45"'); }
  s += P(`M${n(x - 2)} ${n(y - h)}h${n(w + 4)}l2 3h${n(-w - 8)}z`, c.trim) + rect(x, y - h + 3, w, 1.2, c.dark, 'opacity=".5"'); let d = ''; for (let q = x; q < x + w - 2; q += 4) d += `M${n(q)} ${n(y - h)}v-2.4q1.5 -2.6 3 0v2.4z`; return s + P(d, c.light);
};
const city = (y, c, o = {}) => { // lakeside palace: many small parts, stepped to a centre
  const parts = [[-6, 52, 34], [40, 34, 52], [70, 46, 40], [110, 30, 70], [136, 56, 58], [186, 34, 88], [214, 60, 104], [268, 36, 84], [300, 52, 60], [346, 30, 74], [372, 48, 44], [414, 34, 58], [444, 50, 36]];
  let s = ''; for (const [x, w, h] of [...parts].sort((a, b) => b[2] - a[2])) { s += [40, 110, 186, 268, 346, 414].includes(x) ? chhatri(x + w / 2, y - h - 3, w * .62, c) : x === 214 ? chhatri(x + 11, y - h - 3, 14, c) + chhatri(x + w - 11, y - h - 3, 14, c) + block(x + 17, y - h, 26, 18, c, o) + chhatri(x + w / 2, y - h - 20, 24, c) : [136, 300].includes(x) ? chhatri(x + w / 2, y - h - 3, 15, c) : ''; s += block(x, y, w, h, c, o); }
  return s;
};
const baradari = (cx, y, w, h, c) => { // slender open pavilion, three bays
  const top = y - h, bay = w / 3; let s = rect(cx - w / 2 - 12, y - 5, w + 24, 6, c.mid) + rect(cx - w / 2 - 7, y - 10, w + 14, 5.5, c.light) + S(`M${cx - w / 2 - 7} ${y - 10}h${w + 14}`, c.dark, .6);
  let wall = `M${cx - w / 2} ${top}H${cx + w / 2}V${top + h * .5}H${cx - w / 2}Z`; for (let i = 0; i < 3; i++) wall += hole(cx - w / 2 + bay * (i + .5), top + h * .42, top + h * .5, bay / 2 - 3, h * .27, 9);
  s += P(wall, c.light, `fill-rule="evenodd"`); for (let i = 0; i < 3; i++) s += S(cusp(cx - w / 2 + bay * (i + .5), top + h * .42, bay / 2 - 3, h * .27, 9).replace('L', 'M'), c.gold, 1) + G(`translate(${cx - w / 2 + bay * (i + .5)} ${top + 7})`, flower(3.4, c.trim, c.dark, c.gold, 6));
  for (let i = 0; i <= 3; i++) { const x = cx - w / 2 + bay * i + (i === 0 ? 3 : i === 3 ? -3 : 0); s += rect(x - 2.4, top + h * .4, 4.8, h * .6 - 10, c.light) + rect(x + .6, top + h * .4, 1.8, h * .6 - 10, c.mid, 'opacity=".7"') + rect(x - 4, y - 16, 8, 6, c.trim, `stroke="${c.dark}" stroke-width=".4"`) + rect(x - 4, top + h * .41, 8, 3, c.trim, `stroke="${c.dark}" stroke-width=".4"`); }
  s += P(`M${cx - w / 2 - 4} ${top - 6}h${w + 8}l9 8h${-w - 26}z`, c.trim, `stroke="${c.dark}" stroke-width=".5"`); for (let q = 0; q <= 22; q++) s += rect(cx - w / 2 - 6 + q * (w + 11) / 22, top + 2, 1.4, 3, c.dark, 'opacity=".6"');
  s += rect(cx - w / 2 + 3, top - 16, w - 6, 10, c.light) + (() => { let d = ''; for (let q = cx - w / 2 + 3; q < cx + w / 2 - 5; q += 5) d += `M${n(q)} ${top - 16}v-3q2 -3.4 4 0v3z`; return P(d, c.light, `stroke="${c.dark}" stroke-width=".35"`); })() + [...Array(9)].map((_, i) => G(`translate(${n(cx - w / 2 + 12 + i * (w - 24) / 8)} ${top - 11})`, flower(2.6, c.mid, c.dark, c.gold, 5))).join('');
  return s + chhatri(cx - w / 2 + 14, top - 17, 20, c) + chhatri(cx + w / 2 - 14, top - 17, 20, c) + rect(cx - w * .2, top - 28, w * .4, 12, c.light, `stroke="${c.dark}" stroke-width=".4"`) + dome(cx, top - 29, w * .19, c);
};
const rail = (y, h, c, id, from = -5, to = 485) => `<defs><pattern id="${id}" width="12" height="12" y="${y}" patternUnits="userSpaceOnUse"><path d="M6 0L12 6L6 12L0 6ZM0 0L12 12M12 0L0 12" fill="none" stroke="${c.light}" stroke-width="1.5"/><circle cx="6" cy="6" r="1.7" fill="${c.trim}"/></pattern></defs>` + rect(from, y, to - from, h, c.dark, 'opacity=".28"') + rect(from, y, to - from, h, `url(#${id})`) + rect(from, y - 3, to - from, 4.4, c.trim, `stroke="${c.dark}" stroke-width=".4"`) + rect(from, y + h - 2, to - from, 5, c.light, `stroke="${c.dark}" stroke-width=".4"`) + [30, 135, 240, 345, 450].filter(x => x > from && x < to).map(x => rect(x - 5, y - 6, 10, h + 9, c.light, `stroke="${c.dark}" stroke-width=".4"`) + P(`M${x - 6.5} ${y - 6}h13l-2 -3h-9z`, c.trim, `stroke="${c.dark}" stroke-width=".4"`) + P(`M${x - 3} ${y - 9}q-2 -5 3 -9q5 4 3 9z`, c.trim, `stroke="${c.dark}" stroke-width=".4"`)).join('');
const strand = (x, y, len, s = .5, mix = ['ma', 'ma', 'mb'], end = 1) => { let o = ''; const st = 9.4 * s; for (let i = 0; i * st < len; i++) o += use(mix[i % mix.length], x + rnd(-.4, .4), y + i * st, s, i * 47); return S(`M${x} ${y}v${len}`, '#8a7a4a', .6) + o + (end ? G(`translate(${x} ${n(y + len)}) rotate(180)`, leaf(13 * s * 1.6, 3.6 * s * 1.6, 0, ...GREEN)) : ''); };
const swag = (x0, y0, x1, y1, sag, s = .5) => { let o = ''; const m = Math.round((Math.hypot(x1 - x0, y1 - y0) + sag * .9) / (9 * s)); for (let i = 0; i <= m; i++) { const t = i / m; o += use(i % 5 === 4 ? 'mb' : 'ma', x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 4 * sag * t * (1 - t), s, i * 47); } return o; };
const posy = (x, y, r, kinds, m = 16) => { let o = ''; for (let i = 0; i < 12; i++) o += G(`translate(${x} ${y}) rotate(${i * 30 + rnd(12)})`, leaf(r * 1.5, r * .22, rnd(-4, 4), ...[GREEN, DEEP, LIME][i % 3])); for (let i = 0; i < m; i++) { const a = i * 2.4, d = Math.sqrt(i / m) * r; o += use(kinds[i % kinds.length], x + Math.cos(a) * d, y + Math.sin(a) * d, rnd(.7, 1.05) * r / 17, rnd(360)); } return o; };
const lake = (y, h, a, b, line, id) => { let w = '', f = ''; for (let i = 0; i < h * 1.1; i++) { const u = Math.pow(rnd(), 1.5), yy = y + 3 + u * h, l = (6 + 30 * u) * rnd(.6, 1.3), x = rnd(-10, 480); w += `M${n(x)} ${n(yy)}q${n(l / 2)} ${n(-1 - 2 * u)} ${n(l)} 0`; } return `<defs>${grad(id, [[0, a], [1, b]])}</defs>` + rect(-5, y, 490, h + 5, `url(#${id})`) + S(w, line, .8, 'opacity=".55"'); };
const flat = (y, h, a, b) => { let s = ''; for (let i = 0; i < 260; i++) { const x = rnd(480), yy = y + rnd(h); s += `M${n(x)} ${n(yy)}q-.6 -3 -2 -5M${n(x)} ${n(yy)}q.6 -4 2 -5`; } return P(`M-5 ${y + 3}Q120 ${y - 4} 240 ${y + 1}T485 ${y}V${y + h}H-5Z`, a) + S(s, b, .7, 'opacity=".7"'); };
const brass = (x, y, s, fill) => at(x, y, '<ellipse cy="3" rx="62" ry="8" fill="#6d4a2a" opacity=".22"/>' + `<defs>${grad('br', [[0, '#a8752f'], [.35, '#ecc877'], [.6, '#c99440'], [1, '#8d5f26']], false)}</defs>` + P('M-20 2h40l5 5h-50z', '#a8752f') + P('M-64 -26C-60 -4 -34 3 0 3S60 -4 64 -26Z', 'url(#br)') + S('M-55 -14C-40 -3 40 -3 55 -14', '#fbe7b0', 1.4, 'stroke-dasharray=".5 4"') + '<ellipse cy="-26" rx="66" ry="12" fill="#c99440"/><ellipse cy="-26.5" rx="61" ry="9.6" fill="#86602f"/>' + fill + S('M-66 -26A66 12 0 0 0 66 -26', '#f6dc9a', 1.6), s);
const petals = (rx, ry, y, kinds, m, s = .62) => { const a = []; for (let i = 0; i < m; i++) { const t = i * 2.4, d = Math.sqrt((i + .5) / m); a.push([Math.cos(t) * d * rx, y + Math.sin(t) * d * ry - (1 - d) * 7, i]); } return a.sort((p, q) => p[1] - q[1]).map(([x, yy, i]) => use(kinds[i % kinds.length], x, yy, s, i * 50)).join(''); };

// ---------- paint and render
// blending opaque noise over see-through paint leaves grey behind; "out" + arithmetic subtracts exactly that share
const PAINT = `<filter id="paint" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="2.1" xChannelSelector="R" yChannelSelector="G" result="d"/>
<feTurbulence type="fractalNoise" baseFrequency=".016 .022" numOctaves="4" seed="9"/><feColorMatrix values="1.7 0 0 0 -.33  1.7 0 0 0 -.35  1.7 0 0 0 -.38  0 0 0 0 1" result="p"/><feBlend in="p" in2="d" mode="soft-light" result="pr"/><feComposite in="p" in2="d" operator="out" result="po"/><feComposite in="pr" in2="po" operator="arithmetic" k1="0" k2="1" k3="-1" k4="0" result="pd"/>
<feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="2"/><feColorMatrix values="1.1 0 0 0 -.05  1.1 0 0 0 -.05  1.1 0 0 0 -.05  0 0 0 0 1" result="g"/><feBlend in="g" in2="pd" mode="soft-light" result="gr"/><feComposite in="g" in2="pd" operator="out" result="go"/><feComposite in="gr" in2="go" operator="arithmetic" k1="0" k2="1" k3="-1" k4="0" result="gd"/></filter>`;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', OUT = join(tmpdir(), 'invite-art'), only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const paint = (name, w, h, body, scale = 2) => {
  if (only.length && !only.includes(name)) return;
  writeFileSync(join(OUT, name + '.html'), `<!doctype html><style>*{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${DEFS}${/^arch|^night-far/.test(name) ? PAINT.replaceAll('1.7 0 0 0 -.3', '.75 0 0 0 .1') : PAINT}</defs><g filter="url(#paint)"><rect width="${w}" height="${h}" fill="none"/>${body}</g></svg>`);
  jobs.push([CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(OUT, 'profile-' + name)}`, '--default-background-color=00000000', `--force-device-scale-factor=${scale}`, `--window-size=${Math.max(500, w)},${h + 100}`, `--screenshot=${join(OUT, `${name}@${w * scale}x${h * scale}.png`)}`, 'file:///' + join(OUT, name + '.html').replace(/\\/g, '/')]]);
};
const jobs = []; // rendered 5 at a time at the end of the file
const fade = (id, y, h, s) => `<defs>${grad(id + 'g', [[0, '#fff'], [.55, '#fff'], [1, '#fff', 0]])}<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="${y}" width="540" height="${h}"><rect x="-20" y="${y}" width="540" height="${h}" fill="url(#${id}g)"/></mask></defs><g mask="url(#${id})">${s}</g>`;

// ================= the arch
const arch = (name, c, w1, w2, kinds) => {
  seed = 11; const hw = m => 196 - m, A = m => `M${240 - hw(m)} 1045${cusp(240, 372 + m * .2, hw(m), 238 - m, 15)}L${240 + hw(m)} 1045Z`;
  let v = ''; for (const q of [-1, 1]) { const g = [[232, 70], [200, 92], [168, 82], [136, 104], [108, 96], [80, 124], [58, 118], [40, 150], [26, 184], [22, 226], [18, 262]].map(([x, y]) => [240 + q * (240 - x), y]); v += S(smooth(g, false), c.gold, 1.2); g.forEach(([x, y], i) => { for (let k = 0; k < 4; k++) v += G(`translate(${n(x)} ${y}) rotate(${i * 61 + k * 92})`, leaf(13, 2.6, 3, ...(k % 2 ? GREEN : LIME))); v += use(kinds[i % kinds.length], x, y, i % 2 ? .55 : .9, i * 30); }); }
  const pil = (x) => { const L = x - 15; return rect(L, 372, 30, 673, c.light) + rect(x + 5, 372, 10, 673, c.mid, 'opacity=".55"') + S([-9, -3, 3, 9].map(k => `M${x + k} 430V930`).join(''), c.dark, .6, 'opacity=".5"') + [[366, 9, 40], [375, 5, 34], [404, 3, 32], [944, 5, 34], [949, 96, 40]].map(([y, h, w]) => rect(x - w / 2, y, w, h, c.trim, `stroke="${c.dark}" stroke-width=".5"`)).join('') + [-2, -1, 0, 1, 2].map(i => G(`translate(${x + i * 6} 426)`, P('M0 6C-4 -2 -3 -12 0 -20C3 -12 4 -2 0 6', i % 2 ? c.gold : c.trim, `stroke="${c.dark}" stroke-width=".4"`)) + G(`translate(${x + i * 6} 936)`, P('M0 -14C-4 -5 -3 2 0 6C3 2 4 -5 0 -14', i % 2 ? c.gold : c.trim, `stroke="${c.dark}" stroke-width=".4"`))).join('') + spray(x, 1030, 56, kinds, 3, 5); };
  let bead = ''; for (let x = 6; x < 480; x += 13) bead += use(kinds[Math.round(x / 13) % kinds.length], x, 9, .55, x);
  paint(name, 480, 1040, `<defs>${grad('w', [[0, w1], [1, w2]])}</defs>` + P('M-5 -5H485V1045H-5Z' + A(0), 'url(#w)', 'fill-rule="evenodd"') + v + S(A(-10), c.trim, 1.2) + S(A(-6), c.trim, 5) + S(A(-3), c.gold, 1.6) + S(A(0), c.dark, .7) + pil(15) + pil(465) + rect(-5, -5, 490, 23, c.trim) + rect(-5, 18, 490, 1.6, c.gold) + bead
    + [0, 1, 2, 3, 4].map(i => swag(i * 96, 20, i * 96 + 96, 20, 15, .52)).join('') + [0, 1, 2, 3, 4, 5].map(i => strand(i * 96, 20, i % 5 ? 34 : 60, .52)).join(''));
};
arch('arch-rose', BLUSH, '#c98583', '#b36c70', ['fw', 'fp', 'fr']);
arch('arch-sage', SAGE, '#7d9c81', '#5f8068', ['mb', 'fw', 'ma']);

// ================= garden (first scene of both pages)
const garden = (k, c, far, haze, w1, w2, bloom, pal) => {
  seed = 5; paint(k + '-far', 480, 300, fade('f', 60, 200, G('translate(0 60)', city(200, mist(far, haze, .66)))));
  seed = 6; paint(k + '-mid', 480, 500, cypress(104, 300, 150, 12, mist3(DEEP, haze, .25)) + cypress(376, 300, 150, 12, mist3(DEEP, haze, .25)) + cypress(82, 302, 108, 10, mist3(DEEP, haze, .3)) + cypress(398, 302, 108, 10, mist3(DEEP, haze, .3)) + G('translate(0 0)', twigs({ x: 44, y: 304, h: 150, pal, depth: 4, leafL: 11, leafW: 2, w: 5, deco: (x, y) => use(bloom, x, y, .5) }) + twigs({ x: 440, y: 304, h: 150, pal, depth: 4, leafL: 11, leafW: 2, w: 5, deco: (x, y) => use(bloom, x, y, .5) }))
    + rail(290, 18, c, 'r', -5, 485) + rect(-5, 310, 490, 6, c.mid) + lake(315, 188, w1, w2, '#f4ece0', 'lk') + baradari(240, 318, 132, 150, c) + spray(172, 312, 24, [bloom, 'fw'], 6, 14) + spray(308, 312, 24, [bloom, 'fw'], 6, 14)
    + lotus(150, 352, .34) + lotus(196, 366, .42, ['#fdf1e6', '#dcb6a4', '#fff']) + lotus(330, 356, .38) + lotus(372, 378, .5, ['#fdf1e6', '#dcb6a4', '#fff']) + lotus(110, 384, .55) + lotus(262, 402, .6) + lotus(420, 412, .7));
  seed = 8; paint(k + '-near', 480, 520, twigs({ x: -2, y: 505, h: 350, lean: -3, pal, depth: 5, leafL: 14, leafW: 2.4, w: 10, open: .36, first: .4, deco: (x, y) => use(bloom, x, y, rnd(.5, .8), x), rate: .55 }) + palmF(470, 505, 270, 1, GREEN, -26) + palmF(484, 505, 190, .8, DEEP, -10)
    + flat(486, 40, '#8d9d68', '#c3c98e') + at(118, 494, peacock(0, 0, .62)) + plantain(-4, 516, .95) + plantain(476, 518, 1) + fern(70, 512, .8) + fern(404, 514, .9, GREEN) + spray(210, 520, 46, [bloom, 'fw', 'fr'], 12, 62) + spray(330, 520, 56, ['fw', bloom, 'mb'], 14, 58) + spray(40, 522, 40, ['fw', bloom], 6, 30) + spray(440, 522, 50, [bloom, 'fw'], 8, 34));
  seed = 9; paint(k + '-top', 480, 250, twigs({ x: -20, y: 34, h: 250, dir: 14, lean: 0, pal, depth: 5, leafL: 17, leafW: 2.7, w: 8, open: .5, first: .23, droop: .5, deco: (x, y) => use(bloom, x, y, rnd(.5, .85), x) }) + twigs({ x: 505, y: 8, h: 170, dir: 158, pal, depth: 4, leafL: 16, leafW: 2.6, w: 6, open: .5, first: .25, droop: .5, deco: (x, y) => use(bloom, x, y, rnd(.5, .8), x) }));
};
function mist3(a, to, k) { return a.map(v => tint(v, to, k)); }
garden('rose', BLUSH, BLUSH, '#f3d3bd', '#a9c6c0', '#5f9396', 'fp', [GREEN, DEEP, LIME]);
garden('sage', IVORY, IVORY, '#eef0d2', '#b5d0bd', '#6d9f92', 'mb', [GREEN, LIME, GREEN]);

// ================= baraat: elephant in parts so its legs, trunk and ear can move
{
  const skin = '#8b8590', dk = '#66606e', lt = '#a39ca6', red = '#a63f4b', gold = '#dcae58', W = 300, H = 290, E = s => G('translate(112 280)', s);
  const leg = (p, f) => P(smooth(p), f) + (() => { const x = p.reduce((a, b) => Math.min(a, b[1] === 0 ? b[0] : 999), 999); return [0, 1, 2].map(i => `<ellipse cx="${x + 8 + i * 7}" cy="-2.5" rx="3" ry="2.4" fill="#e6dccf"/>`).join('') + rect(x + 1, -20, 25, 3, gold) + [0, 1, 2, 3, 4, 5].map(i => circ(x + 2 + i * 4.4, -15.6, 1.5, gold)).join(''); })();
  const front = [[18, -92], [52, -92], [49, -56], [46, -26], [48, -8], [49, 0], [21, 0], [22, -8], [23, -28], [20, -56]], rear = [[-84, -104], [-38, -96], [-40, -66], [-49, -42], [-48, -18], [-46, 0], [-74, 0], [-73, -16], [-76, -40], [-86, -70]];
  const off = (p, dx) => p.map(([x, y]) => [x + dx, y]);
  paint('ele-leg1', W, H, E(leg(off(front, -20), dk))); paint('ele-leg2', W, H, E(leg(off(rear, 24), dk))); paint('ele-leg3', W, H, E(leg(front, skin))); paint('ele-leg4', W, H, E(leg(rear, skin)));
  let b = S('M-84 -108Q-100 -84 -94 -50', dk, 2.6) + S('M-94 -52l-3 9M-94 -52l0 11M-94 -52l3 9', '#4a4450', 1.2) + P(smooth([[-80, -62], [-88, -92], [-80, -122], [-56, -142], [-16, -150], [26, -144], [56, -130], [62, -100], [54, -72], [30, -58], [0, -52], [-32, -52], [-60, -56]]), skin) + P(smooth([[-66, -62], [-30, -58], [0, -58], [30, -64], [54, -76], [50, -68], [30, -57], [0, -51], [-32, -51], [-60, -55]]), dk, 'opacity=".55"');
  // chhatra, howdah, cloth
  b += S('M-52 -150V-246', '#8d6a3a', 1.8) + P('M-88 -232Q-82 -256 -52 -260Q-22 -256 -16 -232Q-52 -242 -88 -232', red) + S('M-52 -260Q-68 -252 -70 -237M-52 -260Q-36 -252 -34 -237M-52 -260V-238', gold, .9) + [...Array(13)].map((_, i) => { const x = -88 + i * 6, y = -232 - 8 * Math.sin(i / 12 * 3.14); return S(`M${x} ${n(y)}v6`, gold, .9) + circ(x, y + 7, 1.4, gold); }).join('') + circ(-52, -262, 2.4, gold);
  b += P('M-50 -146Q-10 -160 38 -144L43 -78Q-4 -68 -54 -80Z', red) + S('M-46 -140L-49 -86Q-4 -75 38 -84L34 -138', gold, 2) + S('M-41 -136L-43 -92Q-4 -82 32 -90L29 -134', '#f0d391', .7) + [...Array(17)].map((_, i) => { const x = -53 + i * 6, y = -80 + 5.5 * Math.sin(i / 16 * 3.14); return S(`M${x} ${n(y)}v5`, gold, .9) + circ(x, y + 6, 1.7, i % 2 ? '#4f8a84' : gold); }).join('') + G('translate(-6 -112)', flower(13, gold, '#94692c', '#4f8a84', 12) + flower(7, '#f7e3b4', '#94692c', red, 8)) + [...Array(5)].map((_, i) => [[-38 + i * 16, -97 + 1.5 * Math.sin(i)], [-36 + i * 15, -131]]).flat().map(([x, y]) => G(`translate(${x} ${y})`, flower(2.8, '#f0d391', '#94692c', gold, 5))).join('');
  b += P('M-30 -150H24L28 -166H-34Z', gold, 'stroke="#94692c" stroke-width=".6"') + S('M-30 -158H25', red, 2.4) + [-30, -3, 24].map(x => rect(x - 1.1, -206, 2.4, 42, gold)).join('') + P('M-40 -204Q-36 -218 -20 -220Q-8 -223 -3 -234Q2 -223 14 -220Q30 -218 34 -204Z', red, `stroke="${gold}" stroke-width="1.2"`) + S('M-20 -220Q-24 -212 -24 -205M14 -220Q18 -212 18 -205M-3 -232V-205', gold, .7) + [...Array(12)].map((_, i) => P(`M${-40 + i * 6.2} -204q3 7 6.2 0z`, gold)).join('') + finial(-3, -230, .42, gold) + swag(-29, -199, -3, -199, 5, .3) + swag(-3, -199, 23, -199, 5, .3);
  paint('ele-body', W, H, E(b));
  const head = [[46, -138], [54, -158], [68, -170], [82, -166], [94, -166], [106, -152], [113, -130], [117, -104], [121, -78], [122, -52], [122, -30], [128, -17], [138, -15], [142, -22], [149, -19], [146, -6], [132, 0], [117, -5], [108, -24], [105, -50], [100, -74], [90, -84], [76, -82], [58, -88], [48, -108]];
  let h = P(smooth(head), skin) + P(smooth([[106, -152], [113, -130], [117, -104], [121, -78], [122, -52], [122, -30], [117, -34], [114, -60], [110, -92], [104, -126]]), lt, 'opacity=".6"') + S([...Array(9)].map((_, i) => `M${n(107 + i * .5 - (i < 3 ? 3 - i : 0))} ${-78 + i * 7}q6 3 12 0`).join(''), dk, .7, 'opacity=".7"') + P('M100 -84Q112 -66 130 -72Q117 -74 110 -92Z', '#fbf2e0', 'stroke="#cbb894" stroke-width=".5"')
    + P(smooth([[60, -168], [80, -170], [98, -166], [110, -140], [114, -112], [107, -106], [98, -126], [82, -146]]), red) + S(smooth([[60, -168], [82, -146], [98, -126], [107, -106], [114, -112], [110, -140]], false), gold, 1.5) + G('translate(98 -148)', flower(5, gold, '#94692c', '#f7e3b4', 8)) + circ(106, -128, 1.8, gold) + circ(109, -118, 1.5, gold) + P('M91 -113Q96 -118 102 -113Q96 -110 91 -113', '#f3e9da') + circ(97, -113.6, 2, '#2a2228') + S('M89 -113Q96 -121 104 -113M92 -108q5 2 9 -1', '#4a4450', .8);
  paint('ele-head', W, H, E(h));
  paint('ele-ear', W, H, E(P(smooth([[60, -140], [74, -136], [79, -116], [73, -94], [60, -80], [47, -88], [40, -110], [46, -132]]), lt) + P(smooth([[60, -133], [69, -129], [72, -115], [67, -98], [59, -89], [51, -95], [47, -111], [51, -126]]), '#d3a9a6', 'opacity=".6"') + S('M62 -130Q56 -112 60 -92M66 -124Q64 -112 65 -100M56 -124Q50 -112 54 -100', dk, .6, 'opacity=".5"') + swag(52, -138, 72, -136, 2, .28)));
  seed = 14; paint('baraat-far', 480, 300, fade('f', 40, 200, G('translate(0 50)', city(190, mist(BLUSH, '#eee6d2', .5)))));
  seed = 15; paint('baraat-mid', 480, 560, G('translate(0 100)', twigs({ x: 70, y: 420, h: 330, pal: [GREEN, DEEP, LIME], leafL: 13, leafW: 2.2, w: 8, open: .46, first: .33, deco: (x, y) => use('fw', x, y, rnd(.45, .7)), rate: .7 }) + twigs({ x: 404, y: 420, h: 360, lean: -4, pal: [GREEN, LIME, DEEP], leafL: 13, leafW: 2.2, w: 9, open: .46, first: .33, deco: (x, y) => use('fp', x, y, rnd(.45, .7)), rate: .8 }) + cypress(238, 420, 150, 12, DEEP) + cypress(262, 420, 116, 10, DEEP) + flat(414, 50, '#a3ad78', '#cdd29b') + spray(120, 426, 26, ['fp', 'fw'], 14, 110) + spray(360, 426, 26, ['fw', 'fr'], 14, 110)));
  seed = 16; paint('baraat-near', 480, 200, P('M-5 60Q200 40 485 58V205H-5Z', '#e9d3ae') + S('M20 78h60M150 70h90M300 74h70M400 84h60M60 96h40M230 92h60', '#d3b586', 1.4));
  seed = 17; paint('baraat-front', 480, 200, flat(120, 90, '#8d9d68', '#c3c98e') + plantain(0, 196, .9, DEEP) + plantain(478, 198, .95, GREEN) + fern(64, 194, .8) + fern(410, 196, .8, GREEN) + spray(160, 200, 52, ['fr', 'fw', 'mb'], 16, 80) + spray(320, 200, 50, ['fp', 'fw', 'ma'], 16, 80));
}

// ================= mandap
seed = 23; paint('mandap-far', 480, 320, fade('f', 40, 230, G('translate(0 60)', city(210, mist(BLUSH, '#c98f92', .55), { glow: '#ffdf9a' }))));
{
  seed = 24; const c = { ...IVORY, light: '#f6e7cf' }, x0 = 78, x1 = 402, top = 150, by = 452; let o = rail(404, 20, IVORY, 'r2') + rect(-5, 426, 490, 130, '#d9b48f') + S([...Array(26)].map((_, i) => `M${240 + (i - 12.5) * 24} 428L${240 + (i - 12.5) * 74} 556`).join('') + 'M0 440H480M0 458H480M0 486H480M0 524H480', '#b98f6c', .7);
  o += `<defs>${grad('dr', [[0, '#d98a88'], [1, '#b2545f']])}${grad('dr2', [[0, '#f7e3d0'], [1, '#e3bba6']])}</defs>`;
  for (const [f, a, b2, y2] of [['dr2', 118, 28, 118], ['dr', 150, 84, 168]]) for (const q of [-1, 1]) { const X = v => 240 + q * v; o += P(`M${X(158)} ${top}H${X(b2)}Q${X(b2 + 18)} ${top + y2 * .7} ${X(146)} ${top + y2}Q${X(128)} ${top + y2 + 50} ${X(f === 'dr' ? 126 : 132)} ${by - 4}H${X(158)}Z`, `url(#${f})`) + S([.2, .4, .6, .8].map(t => `M${n(X(b2 + (150 - b2) * t))} ${top}Q${n(X(b2 + 18 + (140 - b2) * t))} ${n(top + y2 * .7)} ${X(147)} ${top + y2 - 2}M${n(X(148))} ${top + y2 + 3}Q${n(X(131 + 20 * t))} ${top + y2 + 50} ${n(X(128 + 26 * t))} ${by - 4}`).join(''), f === 'dr' ? '#8c3645' : '#c79a84', .7, 'opacity=".6"') + (f === 'dr' ? posy(X(147), top + y2, 8, ['ma', 'fw', 'mb'], 9) : ''); }
  o += rect(x0 - 22, by - 6, x1 - x0 + 44, 8, c.trim, `stroke="${c.dark}" stroke-width=".5"`) + rect(x0 - 34, by + 2, x1 - x0 + 68, 9, c.light, `stroke="${c.dark}" stroke-width=".5"`) + rect(x0 - 34, by + 5, x1 - x0 + 68, 1.4, c.gold) + '<ellipse cx="240" cy="450" rx="110" ry="6" fill="#a63f4b"/>' + S('M136 450A104 5 0 0 0 344 450', '#e2b45c', 1.2);
  for (const q of [-1, 1]) o += at(240 + q * 66, 448, P(smooth([[-25, -42], [-29, -84], [-16, -102], [0, -112], [16, -102], [29, -84], [25, -42]]), '#d6a650', 'stroke="#8d5f26" stroke-width=".8"') + P(smooth([[-18, -46], [-21, -80], [0, -98], [21, -80], [18, -46]]), '#a63f4b') + [[-9, -62], [9, -62], [0, -76], [-9, -80], [9, -80]].map(([a, b]) => circ(a, b, 1.3, '#e2b45c')).join('') + rect(-30, -44, 60, 13, '#b2545a', 'rx="6" stroke="#8d5f26" stroke-width=".6"') + rect(-32, -32, 64, 6, '#d6a650', 'rx="2"') + P('M-30 -26h7l-2 26h-5zM30 -26h-7l2 26h5z', '#b98436') + P('M-32 -58q-8 2 -6 10l4 14h5zM32 -58q8 2 6 10l-4 14h-5z', '#d6a650', 'stroke="#8d5f26" stroke-width=".5"'));
  o += at(240, 452, P('M-24 -20H24L18 0H-18Z', '#b06a4a') + rect(-27, -24, 54, 5, '#cf8a63') + rect(-22, -13, 44, 2, '#e2b45c') + S('M-14 -25L12 -33M14 -25L-12 -33M-6 -25L4 -36', '#6d4a34', 3));
  for (const x of [x0, x1]) { o += rect(x - 7, top, 14, by - top - 6, c.light) + rect(x + 1, top, 6, by - top - 6, c.mid, 'opacity=".5"') + S(`M${x - 3} ${top}V${by - 8}M${x + 1} ${top}V${by - 8}`, c.dark, .4, 'opacity=".5"') + rect(x - 12, by - 20, 24, 14, c.trim, `stroke="${c.dark}" stroke-width=".5"`); for (let i = 0; i < 60; i++) o += use(i % 6 === 5 ? 'fw' : i % 3 ? 'ma' : 'mb', x + Math.sin(i * .42) * 8, top + 24 + i * 4.3, .52, i * 40); o += posy(x, top + 14, 19, ['fw', 'fp', 'ma', 'fr', 'mb'], 24) + posy(x, by - 26, 11, ['fw', 'ma', 'fp'], 14); }
  o += rect(x0 - 16, top - 14, x1 - x0 + 32, 15, c.light, `stroke="${c.dark}" stroke-width=".6"`) + [...Array(27)].map((_, i) => G(`translate(${x0 - 6 + i * 12.9} ${top - 6.5})`, flower(3.6, i % 2 ? '#b2545a' : '#d6a650', c.dark, c.trim, 6))).join('') + P(`M${x0 - 20} ${top - 22}H${x1 + 20}l10 9H${x0 - 30}z`, c.trim, `stroke="${c.dark}" stroke-width=".5"`) + rect(x0, top - 33, x1 - x0, 11, c.light, `stroke="${c.dark}" stroke-width=".4"`) + rect(186, top - 48, 108, 15, c.light, `stroke="${c.dark}" stroke-width=".4"`) + chhatri(100, top - 34, 34, c) + chhatri(380, top - 34, 34, c) + dome(240, top - 49, 40, { ...c, light: '#e6b3a4', mid: '#c98583', dark: '#8c4a50' });
  for (let i = 0; i < 6; i++) o += swag(x0 + i * 54, top + 2, x0 + 54 + i * 54, top + 2, 13, .5); for (let i = 1; i < 6; i++) o += strand(x0 + i * 54, top + 2, [0, 62, 40, 30, 40, 62][i], .5);
  paint('mandap-mid', 480, 550, o);
  seed = 25; paint('mandap-near', 480, 240, plantain(-6, 236, 1.15, DEEP) + plantain(488, 238, 1.15, DEEP) + fern(48, 236, .95) + fern(432, 238, .95, GREEN) + spray(50, 240, 74, ['fw', 'fp', 'ma'], 13, 50) + spray(430, 240, 74, ['fw', 'fr', 'mb'], 13, 50) + [[150, 226], [330, 226], [196, 232], [284, 232]].map(([x, y]) => diya(x, y, .62)).join(''));
}
paint('flame', 80, 110, `<defs><radialGradient id="q"><stop offset="0" stop-color="#ffd98a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb45c" stop-opacity="0"/></radialGradient></defs>` + '<ellipse cx="40" cy="62" rx="38" ry="46" fill="url(#q)"/>' + P('M40 14C54 40 62 58 56 80Q50 98 40 98Q26 98 23 80C20 64 32 52 40 14', '#ef9340') + P('M42 40C52 56 54 68 50 82Q46 94 40 94Q30 93 30 80C30 70 38 62 42 40', '#ffcf6b') + P('M40 64C46 74 47 80 44 88Q41 92 38 89C34 84 36 76 40 64', '#fff3c8'));

// ================= mehndi
seed = 31; paint('mehndi-far', 480, 380, fade('f', 60, 320, cypress(330, 300, 170, 13, mist3(DEEP, '#e6ebc6', .45)) + cypress(430, 300, 190, 14, mist3(DEEP, '#e6ebc6', .45)) + cypress(60, 300, 170, 13, mist3(DEEP, '#e6ebc6', .5)) + G('translate(130 0)', baradari(250, 302, 116, 130, mist(IVORY, '#e6ebc6', .3))) + rail(284, 16, mist(IVORY, '#e6ebc6', .3), 'r3') + rect(-5, 302, 490, 90, '#c9d3a0')));
const mangoS = (x, y) => G(`translate(${n(x)} ${n(y)}) scale(.72)`, S('M0 -8V-2', '#6d4d3a', 1) + P('M0 -3C7 -4 9 4 4 10C0 15 -6 11 -6 4C-6 0 -4 -3 0 -3', '#e3b355') + P('M0 -3C7 -4 9 4 4 10C6 4 4 0 0 -3', '#cf8450'));
seed = 34; paint('mehndi-mid', 480, 500, (() => { // one great mango bough arching over the swing
  const pal = [GREEN, DEEP, LIME], B = (x, y, dir, h, d = 4) => twigs({ x, y, h, dir, depth: d, pal, leafL: 15, leafW: 2.5, w: 4.5, open: .55, first: .3, per: 7, deco: mangoS, rate: .3 });
  const wood = P(smooth([[-14, 505], [14, 440], [20, 360], [22, 280], [36, 210], [78, 164], [150, 142], [240, 134], [330, 138], [402, 150], [330, 146], [240, 147], [156, 158], [96, 182], [62, 224], [50, 290], [52, 360], [60, 440], [88, 505]]), '#8d6a4f') + S('M30 480Q42 400 36 320T60 200Q110 152 240 141M44 490Q50 400 44 330T72 206M56 480Q48 420 48 380M150 150Q240 140 330 142', '#6d4d3a', 1.3, 'opacity=".75"');
  return B(30, 260, -165, 120, 3) + B(40, 215, -140, 150) + B(70, 175, -115, 150) + B(120, 152, -100, 140) + B(175, 143, -80, 140) + B(230, 140, -100, 130) + B(285, 140, -75, 130) + B(335, 143, -95, 120) + B(390, 149, -45, 140) + B(400, 150, 10, 110, 3) + wood + B(105, 172, 60, 90, 3) + B(255, 146, 85, 60, 2) + B(385, 150, 50, 110, 3);
})());
{ // swing pivots at the top of this image
  seed = 35; const a = 40, b = 180; let o = ''; for (const x of [a, b]) { o += S(`M${x} 0V205`, '#8d6a4f', 1.6); for (let i = 0; i < 43; i++) o += use(i % 7 === 6 ? 'fw' : i % 3 ? 'ma' : 'mb', x + Math.sin(i * .5) * 1.8, i * 4.6, .54, i * 40); o += posy(x, 189, 9, ['fw', 'fp', 'ma'], 10); }
  o += rect(a - 16, 205, b - a + 32, 7, '#b98436', 'rx="2" stroke="#7d5428" stroke-width=".6"') + rect(a - 10, 193, b - a + 20, 13, '#b2545a', 'rx="6"') + S(`M${a} 199H${b}`, '#e9c17a', 1, 'stroke-dasharray="1.5 4"') + at(74, 193, P(smooth([[-20, 0], [-23, -26], [0, -31], [23, -26], [20, 0]]), '#dcae58') + G('translate(0 -15)', flower(8, '#b2545a', '#7d2a3c', '#f7e3b4', 8))) + at(146, 193, P(smooth([[-20, 0], [-23, -26], [0, -31], [23, -26], [20, 0]]), '#5f8f88') + G('translate(0 -15)', flower(8, '#f7e3b4', '#a8803a', '#b2545a', 8))) + [0, 1, 2, 3].map(i => swag(a - 14 + i * 42, 212, a + 28 + i * 42, 212, 9, .46)).join('') + [0, 1, 2, 3, 4].map(i => strand(a - 14 + i * 42, 212, 22, .46)).join('');
  paint('swing', 220, 260, o);
}
seed = 36; paint('mehndi-near', 480, 260, flat(110, 155, '#97a669', '#cdd293') + '<ellipse cx="258" cy="140" rx="92" ry="9" fill="#5d7048" opacity=".35"/>' + peacock(150, 176, .8) + G('translate(372 206)', brass(0, 0, .62, '<ellipse cy="-26.5" rx="58" ry="8.4" fill="#6b7f3a"/>' + S('M-40 -27q10 -5 20 0t20 0t20 -1', '#98a85a', 1.6))) + [[318, 212], [428, 214]].map(([x, y]) => diya(x, y, .5)).join('') + plantain(-6, 256, 1) + plantain(486, 258, 1.05, DEEP) + fern(52, 256, .85) + spray(120, 262, 50, ['mb', 'fw', 'ma'], 16, 80) + spray(290, 262, 38, ['fw', 'fp', 'mb'], 18, 100) + spray(440, 262, 56, ['ma', 'fw'], 8, 34));

// ================= haldi
seed = 41; paint('haldi-far', 480, 340, fade('f', 60, 220, G('translate(0 60)', city(220, mist(HONEY, '#fbe6ad', .45)))));
{
  seed = 42; const c = HONEY; let o = ''; for (const [x, w, h] of [[42, 120, 250], [438, 120, 250]]) o += rect(x - w / 2, 400 - h, w, h, c.light) + P(hole(x, 270, 400, 40, 66, 11), '#b9743c', 'opacity=".85"') + S(cusp(x, 270, 44, 71, 11).replace('L', 'M') + `V400M${x - 44} 270V400`, c.trim, 3.4) + S(cusp(x, 270, 47, 74, 11).replace('L', 'M'), c.dark, .6) + P(`M${x - w / 2 - 6} ${400 - h - 6}h${w + 12}l5 8h${-w - 22}z`, c.trim, `stroke="${c.dark}" stroke-width=".5"`) + [...Array(16)].map((_, i) => rect(x - w / 2 + 3 + i * 7.6, 402 - h, 1.6, 4, c.dark, 'opacity=".6"')).join('') + rect(x - w / 2 + 4, 400 - h - 20, w - 8, 14, c.light, `stroke="${c.dark}" stroke-width=".4"`) + chhatri(x + (x < 240 ? -18 : 18), 400 - h - 21, 44, c) + [-46, 46].map(k => G(`translate(${x + k} 212)`, flower(6, c.trim, c.dark, c.gold, 8))).join('') + [-34, -22, -10, 2, 14, 26].map((k, i) => strand(x + k + 4, 222 + Math.abs(i - 2.5) * 6, 44 + Math.abs(i - 2.5) * 16, .42)).join('');
  o += rail(372, 20, c, 'r4', 98, 382) + rect(-5, 396, 490, 170, '#eac583') + S([...Array(26)].map((_, i) => `M${240 + (i - 12.5) * 24} 396L${240 + (i - 12.5) * 84} 560`).join('') + 'M0 408H480M0 426H480M0 454H480M0 496H480', '#c99a5c', .7, 'opacity=".8"');
  o += palmF(120, 392, 190, .8, mist3(GREEN, '#f3dc9c', .2)) + palmF(362, 392, 160, .75, mist3(GREEN, '#f3dc9c', .2), -16);
  paint('haldi-mid', 480, 560, o);
  seed = 43; const pot = (x, y, s, col) => at(x, y, `<ellipse cy="2" rx="30" ry="4" fill="#6d4a2a" opacity=".25"/>` + P(smooth([[-13, -54], [-11, -47], [-30, -28], [-22, -3], [0, 1], [22, -3], [30, -28], [11, -47], [13, -54]]), col, 'stroke="#7d5428" stroke-width=".5"') + `<ellipse cy="-54" rx="14" ry="3" fill="#f3e0b4" stroke="#7d5428" stroke-width=".5"/>` + S('M-28 -31Q0 -23 28 -31M-29 -22Q0 -13 29 -22', '#f3e0b4', 1.4) + S('M-28 -26.5Q0 -18 28 -26.5', '#fff8e4', 1.5, 'stroke-dasharray=".4 4"') + [-14, 0, 14].map(k => G(`translate(${k} -37)`, flower(3.4, '#f3e0b4', '#7d5428', col, 6))).join(''), s);
  let r = ''; for (const [q, id, m] of [[150, 'fw', 74], [138, 'ma', 66], [124, 'mb', 56], [106, 'fr', 44], [92, 'ma', 40], [74, 'fw', 30]]) for (let i = 0; i < m; i++) { const t = i / m * 6.283; r += use(id, Math.cos(t) * q, Math.sin(t) * q * .23, .62, i * 20); }
  paint('haldi-near', 480, 250, G('translate(240 186)', r) + brass(240, 190, 1.05, petals(56, 8, -29, ['ma', 'mb', 'ma', 'fr', 'mb', 'fw'], 60, .74)) + pot(60, 190, 1.05, '#b9674a') + pot(60, 133, .72, '#5f8f88') + pot(420, 190, 1.05, '#b9674a') + pot(420, 133, .72, '#c07a86') + [[128, 214], [352, 214], [180, 234], [300, 234]].map(([x, y]) => diya(x, y, .58)).join('') + plantain(-10, 250, .95) + plantain(492, 252, .95) + spray(36, 254, 44, ['mb', 'fw'], 9, 40) + spray(444, 254, 44, ['ma', 'fw'], 9, 40));
  for (const [nm, f] of [['strands-l', 0], ['strands-r', 1]]) { seed = 44 + f; let s = ''; for (let i = 0; i < 13; i++) { const x = 6 + i * 13.5, k = f ? 12 - i : i; s += strand(x, -6, 40 + 190 * Math.pow(1 - k / 13, 2.1) + (i % 2 ? 22 : 0), .56, i % 3 === 1 ? ['fw', 'fw', 'fw', 'mb'] : ['ma', 'ma', 'mb']); } paint(nm, 180, 290, s); }
}

// ================= night lake
{
  const c = mist(NIGHT, '#5a5688', .12), hill = (d, f) => P(d, f); seed = 51;
  const pal = G('translate(0 0)', city(210, c, { glow: '#ffd98a' }));
  paint('night-far', 480, 420, hill('M-5 170Q70 96 150 140T300 118T485 150V214H-5Z', '#4c4c7e') + hill('M-5 190Q90 140 190 172T485 172V214H-5Z', '#43447a') + pal + rect(-5, 209, 490, 4, '#6d6596') + `<defs>${grad('rf', [[0, '#fff', .55], [1, '#fff', 0]])}<mask id="rm2" maskUnits="userSpaceOnUse" x="-5" y="213" width="490" height="130"><rect x="-5" y="213" width="490" height="130" fill="url(#rf)"/></mask></defs>` + lake(213, 210, '#4d5a94', '#232c62', '#a9b4dd', 'ln') + `<g mask="url(#rm2)">${G('translate(0 425) scale(1 -1)', pal)}</g>` + S([...Array(90)].map(() => { const y = 218 + 120 * Math.pow(rnd(), 1.4); return `M${n(rnd(30, 450))} ${n(y)}h${n(rnd(3, 14))}`; }).join(''), '#ffd98a', 1, 'opacity=".5"'));
  seed = 52; const dg = [['#3d5f63', '#294549', '#6f9290'], ['#345257', '#223b40', '#5f8283']];
  paint('night-near', 480, 230, lotus(150, 120, .8) + lotus(338, 104, .62, ['#f4e4ea', '#b996b4', '#fff']) + lotus(286, 150, .95) + rail(182, 30, mist(NIGHT, '#8d7fa8', .3), 'r5') + rect(-5, 214, 490, 20, '#6d6596') + plantain(-6, 226, 1.1, dg[0]) + plantain(488, 226, 1.1, dg[0]) + fern(52, 224, .9, dg[1]) + fern(430, 224, .9, dg[1]) + [90, 180, 300, 390].map(x => diya(x, 178, .6)).join(''));
  seed = 53; paint('night-top', 480, 250, twigs({ x: -20, y: 20, h: 240, dir: 18, pal: dg, depth: 5, leafL: 17, leafW: 2.7, w: 8, open: .5, first: .23, droop: .5, bark: ['#3f3a55', '#2f2b45'], deco: (x, y) => use('fw', x, y, .5), rate: .3 }) + twigs({ x: 505, y: 0, h: 170, dir: 158, pal: dg, depth: 4, leafL: 16, leafW: 2.6, w: 6, open: .5, first: .25, droop: .5, bark: ['#3f3a55', '#2f2b45'] }));
  paint('diya', 60, 60, G('translate(30 48)', diya(0, 0, 1)), 3);
  paint('lantern', 60, 80, `<defs><radialGradient id="lg" cy=".7"><stop offset="0" stop-color="#fff0bd"/><stop offset=".6" stop-color="#f7b45c"/><stop offset="1" stop-color="#cf7a4a"/></radialGradient><radialGradient id="ha"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".5"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient></defs><ellipse cx="30" cy="42" rx="30" ry="36" fill="url(#ha)"/>` + P('M18 24Q30 14 42 24L39 56Q30 60 21 56Z', 'url(#lg)') + S('M25 20L26 57M35 20L34 57', '#cf7a4a', .6));
}

const worker = async () => { while (jobs.length) { const [cmd, args] = jobs.shift(); await new Promise((ok, no) => execFile(cmd, args, e => e ? no(e) : ok())); } };
await Promise.all(Array.from({ length: 5 }, worker));
