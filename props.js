/* More things to draw: the giant cat, trick doors, night lamps, chains, boxing glove, speech bubbles. Same kit as figures.js. */
function candelabra(g, x) {
  limb(g, [[x, 2], [x + 2, -50], [x, -104]], 7, '#6b577f', { still: 1, w: 4 }); cel(g, [[x - 34, -104], [x + 34, -106], [x + 24, -88], [x - 22, -87]], C.brass, { still: 1, w: 4, sh: [-3, 5, C.brassS] });
  [-20, 2, 22].forEach((d, i) => { const h = 26 + (i * 17 % 23); cel(g, [[x + d - 7, -104], [x + d - 7, -104 - h], [x + d + 6, -105 - h], [x + d + 7, -104]], C.wax, { still: 1, w: 3.4, sh: [-3, 0, C.waxS] }); cel(g, [[x + d, -138 - h, 1], [x + d + 8, -116 - h], [x + d, -106 - h], [x + d - 8, -117 - h]], '#fbb337', { still: 1, w: 3, ink: '#7d2418' }); });
}
function stool(g, x, c) {
  for (const s of [-1, 1]) limb(g, [[x + s * 40, 0], [x + s * 44, -30], [x + s * 38, -56]], 9, '#c98a5c', { still: 1, w: 4 });
  cel(g, [[x - 66, -54], [x - 30, -96], [x + 30, -98], [x + 64, -56], [x + 40, -40], [x - 40, -40]], c, { still: 1, w: 5, sh: [-8, 12, mix(c, '#2a1a48', .5)], in: () => { for (const d of [-34, 0, 34]) fillS(g, blob(x + d, -66, 7, 7, 1), '#f9eed2'); } });
}
function dormerWindow(g, x, y, sd) { cel(g, [[x - 24, y + 36, 1], [x - 25, y - 14], [x, y - 32], [x + 25, y - 14], [x + 24, y + 36, 1]], '#f9c75c', { still: 1, seed: sd, w: 5, in: () => { cel(g, [[x - 30, y + 40], [x - 30, y - 20], [x - 8, y - 26], [x - 14, y + 16]], '#e88e58', { w: 0 }); line(g, [[x, y - 30], [x, y + 40]], 4.4, { still: 1, taper: 0 }); line(g, [[x - 28, y + 4], [x + 28, y + 3]], 4.4, { still: 1, taper: 0 }); } }); }

/* door in the room "Drei Türen": origin at the middle of the sill. open = the trap has gone off */
function trickDoor(g, n, open) {
  cel(g, [[-82, 2, 1], [-80, -136], [-56, -206], [0, -236], [56, -206], [80, -136], [82, 2, 1]], '#6b4a86', { still: 1, seed: 520, w: 6.5, sh: [-12, 8, '#3b2860'] });
  cel(g, [[-58, 0, 1], [-57, -130], [-38, -182], [0, -202], [38, -182], [57, -130], [58, 0, 1]], open ? '#1c1030' : '#c9824e', { still: 1, seed: 521, w: 5.5, sh: open ? 0 : [-10, 6, '#8a4a44'], in: () => { if (!open) for (const d of [-30, 0, 30]) line(g, [[d, -205], [d + 2, -100], [d, 4]], 3.4, { still: 1, seed: 522 + d }); } });
  if (open) { cel(g, [[-58, 0, 1], [-57, -130], [-44, -176], [-74, -196, 1], [-104, -140], [-106, 12, 1]], '#a8604a', { still: 1, seed: 526, w: 5.5, sh: [-10, 6, '#6e3442'] }); return; }
  cel(g, blob(0, -132, 31, 31, 3, 14, .03), C.cream, { still: 1, w: 4.6, seed: 523, sh: [-4, 6, C.creamS] }); g.font = "46px Ranchers,'Lilita One',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText(n, 0, -129);
  cel(g, blob(38, -70, 8, 9, 4, 8, .04), C.brass, { still: 1, w: 3.6, seed: 524 });
}
/* k = 0..1 how far the glove is out of the door */
function glove(g, x, y, k) {
  const X = x - 30 - k * 170, n = 7, P = []; for (let i = 0; i <= n * 2; i++) P.push([lerp(x, X, i / n / 2), y + (i % 2 ? -17 : 17), 1]); line(g, P, 9, { seed: 530, taper: 0 }); line(g, P, 4, { col: '#cdd3da', seed: 530, taper: 0 });
  cel(g, [[X + 14, y - 26], [X + 24, y - 24], [X + 24, y + 26], [X + 12, y + 28]], C.cream, { w: 4.6, seed: 531 });
  cel(g, [[X + 14, y - 34], [X - 20, y - 50], [X - 58, y - 38], [X - 70, y - 4], [X - 56, y + 30], [X - 16, y + 40], [X + 14, y + 32]], C.cap, { sh: [-7, 10, C.capS], w: 6, seed: 532, in: () => line(g, [[X - 44, y - 26], [X - 28, y - 34], [X - 12, y - 33]], 6, { col: '#f2a08c', seed: 533 }) });
  limb(g, [[X + 4, y - 16], [X - 14, y - 26], [X - 34, y - 14]], 12, C.cap, { sh: [-3, 6, C.capS], w: 5, seed: 534 });
}
/* mushroom night lamp = checkpoint */
function lamp(g, on) {
  if (on) { const q = g.createRadialGradient(0, -62, 4, 0, -62, 62); q.addColorStop(0, 'rgba(255,214,120,.75)'); q.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = q; g.fillRect(-60, -122, 120, 120); }
  cel(g, [[-15, 1], [-12, -22], [-13, -48], [13, -48], [12, -22], [16, 1]], on ? '#fff0c4' : '#c9bfd0', { still: 1, w: 4.4, seed: 540, sh: [-6, 0, on ? '#f0bd6c' : '#8d83a4'] });
  cel(g, [[-46, -46], [-42, -72], [-18, -94], [14, -95], [40, -74], [47, -46], [20, -40], [-20, -40]], on ? '#f0704a' : '#7d6a94', { still: 1, w: 5, seed: 541, sh: [-6, 11, on ? '#b9403c' : '#4c3d6b'], in: () => { for (const [x, y, r] of [[-22, -66, 8], [6, -78, 9], [26, -60, 7], [-4, -54, 6]]) fillS(g, blob(x, y, r, r * .85, x, 9, .08), on ? '#fff3cf' : '#b7abc6'); } });
}
/* chain with a ring; pull 0..1 */
function chain(g, x, y0, y1, pull, col) {
  const y = y1 + pull * 22; for (let q = y0; q < y - 30; q += 24) cel(g, [[x - 6, q], [x, q - 3], [x + 6, q], [x + 6, q + 20], [x, q + 24], [x - 6, q + 20]], '#9aa3b8', { w: 3.4, seed: 550 + (q | 0) % 40, still: 1 });
  ink(g, spl(blob(x, y, 24, 25, 3, 12, .03)), 15, { closed: true, seed: 560, still: 1 }); ink(g, spl(blob(x, y, 24, 25, 3, 12, .03)), 8, { closed: true, seed: 560, col: col || C.brass, still: 1 });
}

/* the giant cat on her pillow. o: t time, w 0..1 how awake, s 0..1 swipe, p petting 0..1. Origin = chin. */
const CATC = '#e39a52', CATS = '#a65a45', CATL = '#fbe3bb', CATD = '#b4632f';
function giantCat(g, o) {
  const { t, w } = o, br = Math.sin(t * 1.5), wake = w >= .98 || o.s > 0;
  // pillow
  cel(g, [[-250, 26, 1], [-120, 8], [80, 14], [260, 4], [470, 20, 1], [440, 74], [474, 132, 1], [260, 122], [60, 136], [-130, 122], [-262, 134, 1], [-226, 76]], '#c9d3e2', { seed: 570, w: 7, sh: [-10, 26, '#8290b8'], in: () => { for (const [a, b] of [[-200, 40], [420, 36], [-210, 116], [420, 118]]) line(g, [[a, b], [a + (a < 0 ? 44 : -44), 72 + (b - 76) * .3]], 5, { col: '#8290b8', seed: 571 + a }); } });
  // tail over the edge
  limb(g, [[390, -40], [452, 0], [462, 90], [430 + Math.sin(t * .9) * 16, 176], [462 + Math.sin(t * .9) * 26, 232]], k => 27 - k * 8, CATC, { seed: 580, w: 6.5, sh: [-8, 4, CATS], in: () => { for (const [a, b] of [[460, 60], [452, 120], [446, 178]]) line(g, [[a - 34, b - 4], [a, b + 4], [a + 34, b - 2]], 13, { col: CATD, seed: b }); } });
  // body
  const h = -232 - br * 7; cel(g, [[40, 40], [36, -90], [110, h + 30], [230, h], [350, h + 38], [430, -90], [436, 10], [380, 52], [200, 58]], CATC, { seed: 581, w: 7.5, sh: [-16, 24, CATS], in: () => { for (const x of [170, 240, 310]) line(g, [[x, h - 20], [x + 14, h + 50], [x + 4, h + 104]], 20, { col: CATD, seed: x }); } });
  // resting paw
  limb(g, [[120, -6], [90, 34], [70, 54]], 34, CATC, { seed: 583, w: 6.5, sh: [-6, 8, CATS] }); for (const d of [-12, 6]) line(g, [[52 + d, 66], [50 + d, 78]], 5, { seed: 584 + d });
  // head
  g.save(); g.translate(0, wake ? -18 : br * 3); g.rotate(wake ? -.06 : Math.sin(t * 6) * .02 * (o.p || 0) - .02 * (o.p || 0));
  for (const s of [-1, 1]) cel(g, [[s * 48 - 6, -150], [s * 110, -232 + (wake && s > 0 ? 14 : 0), 1], [s * 132, -110]], CATC, { seed: 585 + s, w: 6.5, sh: [-5, 8, CATS], in: () => cel(g, [[s * 66, -150], [s * 104, -206, 1], [s * 116, -124]], '#d98a7c', { w: 0 }) });
  cel(g, [[-150, -70], [-138, -128], [-84, -168], [0, -176], [86, -168], [140, -126], [152, -66], [118, -16], [44, 8], [-46, 8], [-120, -18]], CATC, { seed: 586, w: 7.5, sh: [-13, 16, CATS], in: () => { for (const x of [-34, 0, 34]) line(g, [[x, -190], [x * .8, -150], [x * .7, -124]], 14, { col: CATD, seed: 590 + x }); for (const s of [-1, 1]) for (const y of [-70, -40]) line(g, [[s * 160, y - 8], [s * 122, y], [s * 104, y + 2]], 12, { col: CATD, seed: y * s }); cel(g, [[-60, -44], [-30, -66], [0, -58], [30, -66], [62, -44], [44, 2], [0, 14], [-44, 2]], CATL, { w: 0 }); } });
  const e = clamp((w - .42) / .5, 0, 1); // eyes open bit by bit, everybody can see it coming
  for (const s of [-1, 1]) { const x = s * 66, y = -88;
    if (e < .06) line(g, [[x - 28, y - 4], [x, y + 11], [x + 28, y - 4]], 8, { seed: 600 + s });
    else { const H = wake ? 32 : 5 + e * 14; cel(g, [[x - 32, y], [x - 12, y - H], [x + 14, y - H], [x + 32, y], [x + 12, y + H * .7], [x - 12, y + H * .7]], '#f6e26a', { w: 6.5, seed: 602 + s, in: () => cel(g, [[x - 4 - (wake ? 0 : 2), y - 30], [x + 6, y - 30], [x + 7, y + 30], [x - 5, y + 30]], INK, { w: 0 }) }); if (!wake) line(g, [[x - 34, y - H - 2], [x, y - H - 9], [x + 34, y - H - 2]], 7, { seed: 604 + s }); else line(g, [[x - s * 30, y - 34], [x + s * 26, y - 54]], 10, { seed: 606 + s }); } }
  cel(g, [[-13, -58], [13, -58], [0, -42, 1]], '#c4575a', { w: 4.6, seed: 610 });
  if (wake) cel(g, [[-34, -34], [0, -40], [34, -34], [24, 0], [-24, 0]], '#6d2436', { w: 5.5, seed: 611, in: () => { for (const s of [-1, 1]) cel(g, [[s * 24, -40, 1], [s * 14, -40, 1], [s * 18, -18, 1]], '#fffaf0', { w: 0 }); } });
  else { line(g, [[0, -42], [-10, -26], [-28, -28]], 5.5, { seed: 612 }); line(g, [[0, -42], [10, -26], [28, -28]], 5.5, { seed: 613 }); }
  for (const s of [-1, 1]) for (const d of [-10, 4]) line(g, [[s * 48, -36 + d], [s * 110, -40 + d * 2], [s * 168, -34 + d * 3]], 3.4, { seed: 614 + s * 3 + d });
  g.restore();
  // the paw comes down
  if (o.s > 0) { const k = smooth(clamp(o.s, 0, 1)), px = lerp(120, -60, k), py = lerp(-250, 250, k); limb(g, [[150, -40], [lerp(210, 100, k), lerp(-200, 60, k)], [px, py]], q => 36 + q * 12, CATC, { seed: 620, w: 7, sh: [-8, 8, CATS] }); for (const d of [-26, 0, 26]) { cel(g, [[px + d - 9, py + 30, 1], [px + d + 9, py + 30, 1], [px + d - 3, py + 66, 1]], '#fffaf0', { w: 4.4, seed: 622 + d }); } }
}

/* speech bubble in world pixels, tail towards (tx, ty); k = age in seconds */
function bubble(g, s, x, y, k, tx, ty, col, size = 34) {
  const e = k < .3 ? 1 + 1.7 * Math.pow(k / .3 - 1, 3) + .7 * Math.pow(k / .3 - 1, 2) * 1.2 : 1; if (e <= 0) return;
  g.save(); g.font = size + "px Ranchers,'Lilita One',sans-serif"; const w = g.measureText(s).width / 2 + 24, h = size * .52 + 17; g.translate(x, y); g.scale(e, e);
  const dx = tx - x, dy = ty - y, l = Math.hypot(dx, dy) || 1, q = Math.min(1, (h + 46) / l), bx = clamp(dx * .3, -w * .5, w * .5), by = Math.sign(dy || 1) * h * .7;
  cel(g, [[bx - 17, by, 1], [dx * q, dy * q, 1], [bx + 17, by, 1]], '#fbf1d3', { w: 5, seed: 360 });
  cel(g, [[-w, -h * .5], [-w * .8, -h], [0, -h - 4], [w * .8, -h], [w, -h * .5], [w + 4, h * .45], [w * .82, h], [0, h + 4], [-w * .82, h], [-w - 4, h * .45]], '#fbf1d3', { sh: [-4, 7, '#dcc09b'], w: 5, seed: 361 });
  g.beginPath(); g.moveTo(bx - 12, by * .85); g.lineTo(bx + 12, by * .85); g.lineTo(bx + 5, by * 1.32); g.lineTo(bx - 5, by * 1.32); g.fillStyle = '#fbf1d3'; g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, 0, 2); g.restore();
}
function star(g, x, y, r, a, col, sd) { const P = []; for (let q = 0; q < 10; q++) { const b = q / 10 * TAU + a, R = q % 2 ? r * .45 : r; P.push([x + Math.cos(b) * R, y + Math.sin(b) * R, 1]); } cel(g, P, col, { w: 3.6, seed: sd }); }
