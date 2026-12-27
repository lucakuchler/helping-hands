/* Drawing kit: hand-inked brush lines, cel fills, painted washes. Everything is a spline, nothing is a primitive. */
const TAU = Math.PI * 2, INK = '#1d1526';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, seed = 0) => { const i = Math.floor(x), f = smooth(x - i); return lerp(hash(i + seed * 57.31), hash(i + 1 + seed * 57.31), f) * 2 - 1; };
/* seeded random for painted layers, so the picture is the same for everybody */
let RS = 7; const rnd = () => { RS = (RS * 16807) % 2147483647; return RS / 2147483647; };
const rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
let BOIL = 0; // which of the redraws of a line we are on

/* spline through points; a third value of 1 marks a sharp corner */
function spl(P, closed = true, step = 7) {
  const n = P.length, out = [], at = i => closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const m1 = b[2] ? [c[0] - b[0], c[1] - b[1]] : [(c[0] - a[0]) / 2, (c[1] - a[1]) / 2];
    const m2 = c[2] ? [c[0] - b[0], c[1] - b[1]] : [(d[0] - b[0]) / 2, (d[1] - b[1]) / 2];
    const k = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2; out.push([h0 * b[0] + h1 * m1[0] + h2 * c[0] + h3 * m2[0], h0 * b[1] + h1 * m1[1] + h2 * c[1] + h3 * m2[1]]); }
  }
  if (!closed) out.push([P[n - 1][0], P[n - 1][1]]);
  return out;
}
function trace(g, L, closed = true) { g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (closed) g.closePath(); }

/* brush line: swells on the side away from the light, tapers at open ends, wobbles a little on each redraw */
function ink(g, L, w = 4, o = {}) {
  const n = L.length; if (n < 2) return;
  const cl = !!o.closed, sd = (o.seed || 1) + BOIL * 31 * (o.still ? 0 : 1), A = [], B = [];
  let area = 0; if (cl) for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = area > 0 ? 1 : -1, m = cl ? n + 1 : n, j = o.j ?? .7, tp = o.taper ?? (cl ? 0 : 1); let s = 0;
  for (let q = 0; q < m; q++) {
    const i = q % n, p = L[i], a = cl ? L[(i - 1 + n) % n] : L[Math.max(0, i - 1)], b = cl ? L[(i + 1) % n] : L[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const nx = ty * sg, ny = -tx * sg; s = q / (m - 1);
    const e = cl ? Math.abs(s - .5) * 2 : 0, u = cl ? (e > .94 ? lerp(q * 6 * .02, 0, (e - .94) / .06) : q * .12) : q * .12;
    let hw = w / 2 * (cl ? .62 + .75 * Math.max(0, nx * .45 + ny * .85) : 1) * (1 + .22 * noise(u, sd));
    if (tp) hw *= lerp(1, Math.pow(Math.sin(Math.PI * clamp(s, .02, .98)), .6), tp);
    const ox = noise(u * .8, sd + 5) * j, oy = noise(u * .8, sd + 9) * j;
    A.push([p[0] + nx * hw + ox, p[1] + ny * hw + oy]); B.push([p[0] - nx * hw + ox, p[1] - ny * hw + oy]);
  }
  g.fillStyle = o.col || INK; g.beginPath();
  A.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
  if (cl) { g.closePath(); B.reverse().forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); }
  else for (let i = B.length - 1; i >= 0; i--) g.lineTo(B[i][0], B[i][1]);
  g.closePath(); g.fill();
}
const line = (g, P, w, o) => ink(g, spl(P, false, 5), w, o);

/* cel: flat paint, one drawn shadow shape, details clipped inside, ink on top */
function cel(g, P, col, o = {}) {
  const L = o.raw ? P : spl(P, true, o.step || 7);
  trace(g, L); g.fillStyle = o.sh ? o.sh[2] : col; g.fill();
  if (o.sh || o.in) {
    g.save(); trace(g, L); g.clip();
    if (o.sh) { g.save(); g.translate(-o.sh[0], -o.sh[1]); trace(g, L); g.fillStyle = col; g.fill(); g.restore(); }
    if (o.in) o.in(g, L); g.restore();
  }
  if (o.w !== 0) ink(g, L, o.w || 5, { closed: true, seed: o.seed, still: o.still, j: o.j, col: o.ink });
  return L;
}
/* soft limb around a centre line with radius r(t) */
function tubeOf(C, r, open) {
  const L = spl(C, false, 6), n = L.length, A = [], B = [];
  let t0, t1;
  for (let i = 0; i < n; i++) {
    const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, k = r(i / (n - 1));
    if (!i) t0 = Math.atan2(ty, tx); t1 = Math.atan2(ty, tx);
    A.push([L[i][0] + ty * k, L[i][1] - tx * k]); B.push([L[i][0] - ty * k, L[i][1] + tx * k]);
  }
  const cap = (p, an, k) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => { const a = an - Math.PI / 2 + i / 12 * Math.PI; return [p[0] + Math.cos(a) * k, p[1] + Math.sin(a) * k]; });
  return [...A, ...cap(L[n - 1], t1, r(1)), ...B.reverse(), ...(open ? [] : cap(L[0], t0 + Math.PI, r(0)))];
}
const limb = (g, C, r, col, o = {}) => cel(g, tubeOf(C, typeof r === 'function' ? r : () => r, o.open), col, { ...o, raw: true });

/* painted wash for backgrounds: no outline, pigment blooms, dry brush, darker wet edge */
const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const mix = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], k)).toString(16).padStart(2, '0')).join(''); };
const rgba = (c, a) => `rgba(${hex(c).join(',')},${a})`;
function pigment(g, x0, y0, x1, y1, lo, hi, n, a = .16) {
  for (let i = 0; i < n; i++) {
    const x = rr(x0, x1), y = rr(y0, y1), r = rr(.08, .3) * Math.min(400, Math.max(x1 - x0, y1 - y0)), c = rnd() < .5 ? lo : hi;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(c, a)); gr.addColorStop(.75, rgba(c, a * .8)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
function dryBrush(g, x0, y0, x1, y1, col, n, a = .1, slope = 0) {
  for (let i = 0; i < n; i++) { const x = rr(x0, x1), y = rr(y0, y1), l = rr(40, 180); g.globalAlpha = a * rr(.4, 1); ink(g, [[x, y], [x + l * .3, y + l * slope * .3 + rr(-2, 2)], [x + l * .7, y + l * slope * .7 + rr(-2, 2)], [x + l, y + l * slope]], rr(2, 9), { col, still: 1, seed: i }); }
  g.globalAlpha = 1;
}
function wash(g, P, col, lo, hi, o = {}) {
  const L = o.raw ? P : spl(P, true, 9); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  L.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
  g.save(); trace(g, L); g.fillStyle = col; g.fill(); g.clip();
  pigment(g, x0, y0, x1, y1, lo, hi, o.n ?? 10, o.a ?? .2); if (o.dry) dryBrush(g, x0, y0, x1, y1, hi, o.dry, .16, o.slope || 0);
  if (o.in) o.in(g, x0, y0, x1, y1);
  g.lineJoin = 'round'; for (const [w, a] of [[16, .1], [7, .14], [3, .2]]) { trace(g, L); g.strokeStyle = rgba(lo, a); g.lineWidth = w; g.stroke(); }
  g.restore();
}
function layer(w, h, k, f) { const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.scale(k, k); f(g); c.lw = w; c.lh = h; return c; }
