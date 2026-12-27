/* The sleepwalker and the giant hand, drawn as cels. Origin of the hero = between his feet, y up is negative. */
const C = { skin: '#f4d2a9', skinS: '#d8967c', shirt: '#f3e9cf', shirtS: '#aab9c4', stripe: '#4f7f9e', cap: '#cf4538', capS: '#8b2a3c', cream: '#f8ebc9', creamS: '#c9ab98', slip: '#e39a94', slipS: '#a9566a', brass: '#e8ad3e', brassS: '#a8632b', wax: '#f7e7bd', waxS: '#d3a06e' };
const rot = (g, x, y, a, f) => { g.save(); g.translate(x, y); g.rotate(a); f(); g.restore(); };

function slipper(g, x, y, a, ear, seed) {
  rot(g, x, y, a, () => {
    // far ear, then shoe, then near ear
    limb(g, [[14, -20], [6, -36], [-10 - ear, -44 + ear * .5]], t => 4 + 5 * Math.sin(t * 2.6), C.slipS, { w: 3.5, seed: seed + 1 });
    cel(g, [[-23, -3], [-26, -15], [-17, -24], [-2, -23], [12, -25], [29, -22], [41, -11], [39, -1], [14, 2], [-12, 2]], C.slip, { sh: [-2, 8, C.slipS], w: 4.5, seed, in: () => {
      g.fillStyle = C.cream; trace(g, spl([[-30, 3], [-28, -5], [0, -3], [30, -4], [46, -6], [46, 6], [0, 8]])); g.fill();
    } });
    line(g, [[20, -14], [25, -11], [30, -14]], 3, { seed }); // sleeping bunny eye
    cel(g, [[38, -14], [43, -13], [42, -8], [37, -9]], '#6b2f45', { w: 0 });
    limb(g, [[19, -21], [13, -40], [-4 - ear, -51 + ear * .6]], t => 4.5 + 5.5 * Math.sin(t * 2.6), C.slip, { w: 3.8, seed: seed + 2, in: () => { line(g, [[16, -27], [11, -40], [-2 - ear, -48 + ear * .6]], 5, { col: C.slipS, seed }); } });
    cel(g, [[-22, -22], [-19, -29], [-11, -27], [-5, -31], [1, -26], [7, -25], [6, -19], [-2, -18], [-12, -17], [-20, -17]], C.cream, { sh: [0, 4, C.creamS], w: 3.5, seed: seed + 4 });
  });
}

/* flame: three nested licks, redrawn on every boil */
function flame(g, x, y, s, t, lean = 0) {
  const f = (k, seed) => { const n = i => noise(t * 5 + i * 3.1, seed) * 5 * k, h = 62 * k, tip = lean * k + n(1) * 1.6; return [[0, 4], [-13 * k, -8 * k], [-15 * k + n(2) * .3, -24 * k], [-6 * k + n(3) * .5 + tip * .3, -40 * k], [tip, -h - n(4), 1], [7 * k + tip * .4, -38 * k + n(5)], [16 * k + n(6) * .3, -21 * k], [12 * k, -6 * k]]; };
  g.save(); g.translate(x, y); g.scale(s, s);
  cel(g, f(1, 3), '#f0702a', { w: 4, seed: 3, ink: '#7d2418' }); cel(g, f(.74, 7), '#fbb337', { w: 0 }); cel(g, f(.42, 9), '#fff6d2', { w: 0 });
  g.restore();
}
function zed(g, x, y, s, a, seed) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); for (const [w, c] of [[13, INK], [6.5, C.cream]]) for (const P of [[[-11, -12], [0, -11], [12, -13]], [[12, -13], [0, 0], [-12, 12]], [[-12, 12], [0, 11], [13, 12]]]) ink(g, spl(P, false, 4), w, { col: c, seed, taper: .25 }); g.restore(); }

/* s: ph walk phase, walk 0..1, air, vy, awake 0..1, cx/cy cap swing, oil 0..3, t */
function drawHero(g, s) {
  const { ph, walk, t, awake: aw } = s, open = aw > .05, br = Math.sin(t * 2.1);
  const bob = s.air ? -2 : -Math.abs(Math.sin(ph)) * 6 * walk + br * 1.2, lean = s.air ? clamp(s.vy * .012, -6, 10) : 3 * walk;
  const foot = k => { const a = ph + k * Math.PI; if (s.air) return [k ? 20 : -18, k ? -16 : -6, k ? -.35 : .5]; const c = Math.cos(a) * walk, up = Math.max(0, -Math.sin(a)) * walk; return [(k ? 13 : -9) + c * 32, -up * 21, up * .55 * (c < 0 ? 1 : -.7)]; };
  const leg = (k, far) => { const [x, y, a] = foot(k), hx = k ? 9 : -10, hy = -56 + bob; limb(g, [[hx, hy], [(hx + x) / 2 + 7, (hy + y - 18) / 2 + 2], [x - 6, y - 22]], 7, far ? C.skinS : C.skin, { sh: far ? 0 : [-2, 2, C.skinS], w: 4, seed: 20 + k }); slipper(g, x, y, a, 6 * Math.sin(ph * 2 + k) * walk + (s.air ? s.vy * .02 : 0), 24 + k * 6); };
  leg(1, true); leg(0, false);
  g.save(); g.translate(0, bob);
  const reach = Math.sin(t * 1.6) * 3 + Math.sin(ph) * 3 * walk, shy = -119;
  // far arm: sleepwalker reach, limp hand
  const fx = 82 + reach, fy = -116 - reach + (open ? -26 : 0);
  limb(g, [[12, shy], [44, shy - 2], [fx - 10, fy]], k => 11 - k * 2, C.shirtS, { w: 4, seed: 31 });
  cel(g, [[fx - 14, fy - 10], [fx + 2, fy - 13], [fx + 16, fy - 7], [fx + 24, fy + 5], [fx + 19, fy + 11], [fx + 12, fy + 5], [fx + 12, fy + 14], [fx + 5, fy + 16], [fx + 1, fy + 7], [fx - 4, fy + 14], [fx - 11, fy + 9]], C.skinS, { w: 4, seed: 32 });
  // nightshirt: pear shape, hem swings against the step
  const sw = Math.sin(ph) * 7 * walk + lean, h2 = Math.cos(ph) * 5 * walk, fl = s.air ? -clamp(s.vy * .02, -6, 14) : 0;
  const hem = [[-58 - sw, -45 + h2 + fl, 1], [-34 - sw * .6, -34 - h2 * .5 + fl * .4], [-6, -41 + h2 * .4], [22 - sw * .4, -33 + h2 * .5], [54 - sw * .5, -45 - h2 + fl, 1]];
  const neckL = [-19, -132], neckR = [19, -131];
  cel(g, [neckL, [-35, -110], [-43, -82], [-49 - sw * .5, -62], ...hem, [43 - sw * .2, -72], [35, -100], neckR], C.shirt, { sh: [-9, 5, C.shirtS], seed: 35, w: 5.5, in: () => {
    for (let i = 0; i < 7; i++) { const k = (i + .5) / 7, hx = lerp(-58 - sw, 54 - sw * .5, k), nx = lerp(-19, 19, k), mx = lerp(-46, 41, k) + Math.sin(i * 2.3) * 2; line(g, [[nx, -136], [lerp(nx, mx, .75), -104], [mx - sw * .25, -74], [hx, -26]], 5.5, { col: C.stripe, seed: 40 + i, taper: .1 }); }
    line(g, [[-30, -40], [-26, -58], [-31, -76]], 3.4, { seed: 48 }); line(g, [[24, -39], [18, -56], [22, -70]], 3, { seed: 49 });
    cel(g, [[-23, -62, 1], [-4, -65, 1], [-2, -48, 1], [-21, -46, 1]], '#d9a13c', { w: 3, seed: 50 }); // patch
    [[-24, -57], [-3, -59], [-13, -66], [-11, -45]].forEach(([x, y], i) => line(g, i < 2 ? [[x - 4, y], [x + 4, y]] : [[x, y - 4], [x, y + 4]], 2.4, { seed: 51 + i }));
  } });
  // head
  const nod = open ? -.1 : Math.sin(t * 2.1) * .035 + .05 + Math.sin(ph * 2) * .02 * walk;
  rot(g, 0, -130, nod, () => { g.translate(0, 130); drawHead(g, s, open); });
  // collar over the chin line
  cel(g, [[-24, -131], [-10, -125], [6, -124], [23, -130], [27, -121], [15, -110, 1], [5, -118], [-6, -109, 1], [-18, -114], [-28, -121]], C.cream, { sh: [0, 4, C.creamS], w: 4, seed: 60 });
  cel(g, [[3, -103], [8, -104], [9, -98], [4, -97]], C.cap, { w: 2.6, seed: 61 }); cel(g, [[5, -84], [10, -85], [11, -79], [6, -78]], C.cap, { w: 2.6, seed: 62 });
  // near arm + candle
  const hx = 74 - reach, hy = -100 + reach * .6;
  candle(g, hx + 9, hy + 2, s);
  limb(g, [[-8, shy + 6], [22, shy + 25], [hx - 16, hy + 5]], k => 13 - Math.sin(k * 3) * 2 + k * 4, C.shirt, { sh: [-2, 6, C.shirtS], w: 5, seed: 64, in: () => { for (let i = 0; i < 5; i++) { const k = i / 5 + .1, x = lerp(-8, hx - 14, k), y = shy + 6 + Math.sin(k * 3) * 17; line(g, [[x + 4, y - 18], [x + 1, y], [x + 5, y + 20]], 4.5, { col: C.stripe, seed: 65 + i, taper: 0 }); } } });
  // hand curled around the loop of the candlestick
  cel(g, [[hx - 12, hy - 6], [hx - 2, hy - 12], [hx + 10, hy - 10], [hx + 14, hy - 2], [hx + 11, hy + 10], [hx, hy + 16], [hx - 11, hy + 11]], C.skin, { sh: [-2, 5, C.skinS], w: 4.4, seed: 70 });
  line(g, [[hx + 13, hy - 3], [hx + 4, hy - 1], [hx - 1, hy - 4]], 3, { seed: 71 }); line(g, [[hx + 12, hy + 5], [hx + 4, hy + 7], [hx - 1, hy + 4]], 3, { seed: 72 });
  g.restore();
  if (!open) for (let i = 0; i < 3; i++) { const k = (t * .32 + i / 3) % 1; g.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * 1.6); zed(g, 40 - k * 60 + Math.sin(k * 7 + i) * 9, -272 - k * 96, .45 + k * .75, Math.sin(k * 5 + i) * .25, 80 + i); g.globalAlpha = 1; }
}
function drawHead(g, s, open) {
  const t = s.t, br = Math.sin(t * 2.1), pf = open ? 0 : Math.max(0, br) * 3; // cheek puffs with the snore
  // hair at the neck
  cel(g, [[-34, -178], [-50, -170], [-46, -160, 1], [-57, -150], [-45, -145, 1], [-48, -132], [-30, -134], [-22, -160]], '#7c4630', { sh: [-2, 5, '#4c2734'], w: 4, seed: 90 });
  // skull with brow, puffy cheek and small chin
  cel(g, [[-40, -186], [-20, -210], [14, -212], [38, -200], [44, -184], [49 + pf, -168], [51 + pf, -150], [40 + pf * .5, -134], [18, -126], [-6, -125], [-28, -133], [-42, -154]], C.skin, { sh: [-8, 7, C.skinS], w: 5.5, seed: 91, in: () => {
    g.globalAlpha = .55; cel(g, [[2, -152], [16, -157], [27 + pf, -149], [22, -139], [7, -138]], '#ee8f7b', { w: 0 }); g.globalAlpha = 1;
    [0, 1, 2].forEach(i => line(g, [[8 + i * 6, -143], [12 + i * 6, -151]], 2.2, { col: '#b4584f', seed: 92 + i }));
  } });
  // ear
  cel(g, [[-26, -172], [-14, -178], [-6, -168], [-10, -154], [-20, -148], [-28, -156]], C.skin, { sh: [-3, 4, C.skinS], w: 3.2, seed: 96, ink: '#8a4a48' });
  line(g, [[-20, -168], [-13, -168], [-13, -160]], 2.4, { seed: 97, col: '#a8615a' });
  if (!open) {
    // heavy lids with a soft crease and one confident lash line
    cel(g, [[35, -186], [45, -183], [48, -172], [40, -168], [33, -174]], '#e3ac93', { w: 0 }); line(g, [[33, -174], [40, -168], [48, -171]], 4.6, { seed: 98 });
    cel(g, [[3, -180], [14, -190], [26, -186], [30, -174], [18, -167], [6, -171]], '#e3ac93', { w: 0 }); line(g, [[1, -178], [9, -169], [19, -167], [31, -175]], 5.6, { seed: 99 });
    line(g, [[4, -185], [14, -192], [25, -188]], 2.4, { seed: 100, col: '#a8615a' });
    line(g, [[0, -197], [12, -203], [25, -199]], 4.6, { seed: 101, col: '#5a2f2c' });
    // open snoring mouth
    const m = 3 + Math.max(0, br) * 4; cel(g, [[27, -141], [35, -146 - m * .3], [43, -141], [41, -135 + m * .4], [33, -133 + m * .6]], '#6d2436', { w: 3.8, seed: 102 });
    line(g, [[22, -140], [25, -144], [24, -148]], 2.6, { seed: 103 });
  } else {
    const L = noise(t * 9, 4) * 1.5;
    line(g, [[-2, -216], [10, -226], [25, -218]], 5, { seed: 101, col: '#5a2f2c' }); line(g, [[38, -216], [47, -222], [54, -214]], 4.4, { seed: 104, col: '#5a2f2c' });
    const eye = (x, y, w, h, sd) => { cel(g, [[x, y - h], [x + w * .8, y - h * .6], [x + w, y + h * .1], [x + w * .6, y + h * .85], [x - w * .1, y + h], [x - w * .85, y + h * .5], [x - w, y - h * .2], [x - w * .6, y - h * .85]], '#fffaf0', { w: 4.6, seed: sd, sh: [-2, -5, '#cfd3da'] });
      const p = spl([[x + 4 + L, y - h * .42], [x + w * .62 + L, y - h * .1], [x + w * .5 + L, y + h * .42], [x + 2 + L, y + h * .5], [x - w * .3 + L, y + h * .1]]); trace(g, p); g.fillStyle = INK; g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(x + 3 + L, y + 1); g.lineTo(x + w * .9 + L, y - h * .42); g.lineTo(x + w * .3 + L, y - h * .62); g.fill(); };
    eye(44, -181, 11, 19, 105); eye(16, -180, 17, 25, 106);
    cel(g, [[16, -146], [30, -151], [44, -146], [45, -134], [35, -122], [22, -124], [15, -134]], '#6d2436', { w: 4.6, seed: 107, in: () => { cel(g, [[18, -128], [28, -136], [42, -131], [42, -116], [20, -116]], '#d9695f', { w: 0 }); } });
  }
  // nose: a droopy potato, overlapping the far eye
  cel(g, [[36, -170], [47, -176], [62, -174], [71, -163], [68, -151], [55, -147], [42, -152]], '#f0a488', { sh: [-5, 7, '#c4665f'], w: 5, seed: 110, in: () => { g.globalAlpha = .8; cel(g, [[50, -170], [59, -170], [60, -164], [52, -164]], '#ffe3cd', { w: 0 }); g.globalAlpha = 1; } });
  if (!open) { const r = 5 + (br + 1) * 7; const bx = 68 + r * .8, by = -147 + r * .5; g.globalAlpha = .42; cel(g, [[bx - r, by], [bx - r * .5, by - r * .9], [bx + r * .6, by - r * .85], [bx + r, by + r * .1], [bx + r * .4, by + r], [bx - r * .6, by + r * .85]], '#cfeaf0', { w: 0 }); g.globalAlpha = 1; ink(g, spl([[bx - r, by], [bx - r * .5, by - r * .9], [bx + r * .6, by - r * .85], [bx + r, by + r * .1], [bx + r * .4, by + r], [bx - r * .6, by + r * .85]]), 2.6, { closed: true, seed: 111 }); line(g, [[bx - r * .1, by - r * .6], [bx + r * .45, by - r * .5], [bx + r * .65, by - r * .05]], 3, { col: '#ffffff', seed: 112 }); }
  // nightcap: long cone that flops behind him, or shoots up when he wakes
  const tx = open ? -14 + s.cx * .3 : -86 + s.cx, ty = open ? -338 : -196 + s.cy, mx = open ? -4 : -50 + s.cx * .4, my = open ? -276 : -262 + s.cy * .2;
  const cc = open ? [[2, -204], [2, -238], [mx, my], [tx, ty]] : [[2, -203], [-6, -240], [mx, my], [-80 + s.cx * .7, -238 + s.cy * .5], [tx, ty]];
  limb(g, cc, k => lerp(42, 8, Math.pow(k, .72)), C.cap, { open: 1, sh: [-7, 8, C.capS], w: 5.5, seed: 114, in: (_, L) => {
    const cl = spl(cc, false, 6), n = cl.length; for (let b = 0; b < 4; b++) { const i0 = Math.floor(n * (.16 + b * .22)); const i = clamp(i0, 1, n - 2), p = cl[i], q = cl[i + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]), w = lerp(46, 14, i / n); g.save(); g.translate(p[0], p[1]); g.rotate(a); cel(g, [[-1, -w], [8 - b, -w], [15 - b * 1.6, 0], [8 - b, w], [-1, w], [6 - b * .4, 0]], C.cream, { w: 0 }); g.restore(); }
    line(g, [[-26, -222], [-28, -238], [-38, -250]], 3.2, { seed: 115 }); line(g, [[18, -222], [14, -236]], 3, { seed: 116 });
  } });
  const pm = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + s.cx * .02, b = a + TAU / 18; pm.push([tx + Math.cos(a) * 17, ty + (open ? -8 : 8) + Math.sin(a) * 17], [tx + Math.cos(b) * 21, ty + (open ? -8 : 8) + Math.sin(b) * 21]); }
  cel(g, pm, C.cream, { sh: [-4, 6, C.creamS], w: 4.4, seed: 117 });
  // rolled fur brim, tilted over one brow
  cel(g, [[-49, -190], [-46, -206], [-24, -211], [4, -216], [30, -217], [48, -211], [53, -199], [44, -190], [20, -193], [-6, -190], [-28, -182], [-43, -179]], C.cream, { sh: [-3, 8, C.creamS], w: 5.2, seed: 118, in: () => { [[-34, -196], [-14, -201], [10, -204], [32, -205]].forEach(([x, y], i) => line(g, [[x, y - 5], [x + 5, y], [x + 1, y + 6]], 2.4, { col: '#a98579', seed: 119 + i })); } });
}

function candle(g, x, y, s) {
  const h = 20 + s.oil * 13;
  // dish with a rolled lip and a loop handle
  limb(g, [[x - 12, y + 2], [x - 20, y - 8], [x - 10, y - 14], [x + 2, y - 4]], 3.4, C.brass, { w: 3.4, seed: 130 });
  cel(g, [[x - 11, y - 6], [x - 13, y - h * .5], [x - 11, y - h], [x - 5, y - h - 5], [x + 6, y - h - 3], [x + 12, y - h + 2], [x + 12, y - h * .5], [x + 13, y - 6]], C.wax, { sh: [-6, 0, C.waxS], w: 4.4, seed: 131, in: () => { line(g, [[x - 4, y - h + 6], [x - 5, y - h * .5]], 4, { col: '#fffbe8', seed: 132 }); } });
  cel(g, [[x + 3, y - h - 3], [x + 14, y - h - 3], [x + 18, y - h + 8], [x + 16, y - h + 20], [x + 11, y - h + 22], [x + 9, y - h + 10]], C.wax, { sh: [-3, 2, C.waxS], w: 3.8, seed: 133 });
  cel(g, [[x - 32, y - 8], [x - 14, y - 5], [x + 14, y - 5], [x + 33, y - 9], [x + 30, y + 1], [x + 14, y + 8], [x - 12, y + 8], [x - 28, y + 1]], C.brass, { sh: [-3, 5, C.brassS], w: 4.6, seed: 134, in: () => line(g, [[x - 22, y - 2], [x - 6, y + 1], [x + 8, y]], 3, { col: '#fff0b8', seed: 135 }) });
  line(g, [[x, y - h - 2], [x + 1, y - h - 9], [x + 3, y - h - 13]], 3.6, { seed: 136, taper: .3 });
  if (s.oil > 0) flame(g, x + 2, y - h - 10, .72 + s.awake * .75 + s.oil * .06, s.t, -s.lean * 1.2);
}

/* ---------- giant hand on a rubber-hose arm from the sky. One drawing, morphed: a = 1 flat (he stands on y = 0) .. 0 hanging loose, p = pointing ---------- */
const GL = '#f8f0da', GLS = '#a9a3bd';
function drawHand(g, h) { const HX = h.hx ?? 29;
  const a = h.a ?? (h.pose === 'hang' ? 0 : 1), p = h.p ?? (h.pose === 'point' ? 1 : 0), c = (h.load || 0) * 9 * a, w = h.idle || 0, sx = h.sx || 0;
  g.save(); g.translate(h.x, h.y); if (h.flip) g.scale(-1, 1); g.translate(0, 0); if (h.shake) g.translate(noise(S.t_ * 22, 3) * h.shake, noise(S.t_ * 22, 8) * h.shake);
  // wrist: beside the palm when flat, above it when the hand hangs
  const e = smooth(a), wx = lerp(8, 132 + HX, e) - (h.rec || 0), wy = lerp(-92, 42, e), an = lerp(-1.5, 0, e) + sx * .0022 * (1 - e) + (h.rot || 0);
  const top = Math.min(-h.y - 240, wy - 260), dx = Math.cos(an), dy = Math.sin(an), k = lerp(26, 62, e);
  const A = [[wx + 60 * e + sx * 2.6, top], [wx + 70 * e + sx * 2.2 + 12 * (1 - e), lerp(top, wy, .4)], [wx + 92 * e + sx * 1.2 - 8 * (1 - e), lerp(top, wy, .72)], [wx + 108 * e + sx * .4, wy - lerp(70, 104, e)], [wx + 98 * e + dx * k * (1 - e), wy + dy * k * .8 * (1 - e) - 46 * e], [wx + lerp(dx * 14, 58, e), wy + lerp(dy * 14, -6, e)], [wx + dx * 6, wy + dy * 6]];
  limb(g, A, q => 27 + 8 * Math.pow(1 - q, 2) + (q > .9 ? (q - .9) * 40 : 0), h.col, { sh: [-12, 7, h.colS], w: 7, seed: 140, in: () => { const L = spl(A, false, 6); for (let i = 5; i < L.length - 14; i += 14) { const P = L[i], Q = L[i + 1], r = Math.atan2(Q[1] - P[1], Q[0] - P[0]); g.save(); g.translate(P[0], P[1]); g.rotate(r); cel(g, [[-8, -46], [8, -46], [15, 0], [7, 46], [-9, 46], [-1, 0]], h.colS, { w: 0 }); g.restore(); } } });
  g.translate(wx, wy); g.rotate(an); g.translate(-132, -42);
  // long fingers; loose ones fan out a little, pointing curls all but the first
  const F = (dy, tip, up, fan, curl, sd) => { const q = p * curl, f = (1 - a) * fan; limb(g, [[44, 20 + dy], [lerp(-30, 2, q), lerp(19 + dy + c * .4 + f * .35, 22 + dy, q)], [lerp(-96, -18, q), lerp(17 + dy + c + f, 34 + dy, q)], [lerp(tip, 16, q), lerp(9 + dy + c - up * a + w + f * 1.5, 42 + dy, q)]], t => 19 - Math.sin(t * 3.1) * 2.5 + (t > .8 ? 1.5 : 0), GL, { sh: [-3, 10, GLS], w: 6.5, seed: sd }); };
  F(0, -150, 12 - c, -17, 0, 141); F(12, -170, 8 - c, 2, 1, 143); F(27, -146, 6 - c * .6, 18, 1, 145);
  cel(g, [[-16, 10], [18, 1], [62, 0], [104, 2], [128, 12], [136, 44], [122, 74], [84, 88], [36, 86], [-2, 72], [-24, 44]], GL, { sh: [-6, 18, GLS], w: 7, seed: 147 });
  [[18, 0], [44, 5], [70, 4]].forEach(([x, d], i) => line(g, [[x, 82 + d], [x - 5, 68 + d], [x - 4, 57 + d]], 7, { seed: 148 + i })); // the classic glove darts
  const tl = 1 - a; limb(g, [[92, 56], [58, 50 + c * .5], [lerp(26, 34, tl), 36 + c * .5 + tl * 14], [lerp(2, 2, tl), 15 + c * .6 + tl * 34 + w * .5]], t => 19 - t * 3 + Math.sin(t * 3.1) * 2, GL, { sh: [-3, 10, GLS], w: 6.5, seed: 156 }); line(g, [[64, 64], [76, 68], [90, 65]], 4, { seed: 157 });
  cel(g, [[116, -8], [134, -15], [152, -6], [161, 30], [158, 68], [144, 92], [124, 92], [115, 76], [124, 42]], GL, { sh: [-8, 6, GLS], w: 7, seed: 152 }); line(g, [[137, -4], [146, 30], [140, 74]], 4, { seed: 153 });
  cel(g, [[126, 34], [138, 30], [143, 41], [135, 50], [125, 46]], h.col, { w: 4, seed: 154 });
  g.restore();
  if (h.stuck && h.stuck.length && (h.stuckA ?? 1) > .5) { g.save(); g.translate(h.x, h.y); h.stuck.forEach(q => arrow(g, q[0], q[1], q[2])); g.restore(); }
}

/* ---------- props ---------- */
function arrow(g, x, y, a = 0) { rot(g, x, y, a, () => {
  limb(g, [[-6, 0], [30, 1], [70, 0]], 4, '#b9794a', { w: 3.6, seed: 401 }); cel(g, [[-30, 0, 1], [-6, -12, 1], [-9, 0], [-6, 12, 1]], '#cdd3da', { sh: [0, -4, '#7f879c'], w: 4, seed: 402 });
  cel(g, [[56, -2, 1], [70, -14, 1], [92, -13, 1], [82, 0, 1], [92, 13, 1], [70, 14, 1], [56, 2, 1]], C.cap, { sh: [0, -5, C.capS], w: 4, seed: 403 }); }); }
/* kind: oil, poison, or unknown for everyone without the fine nose */
function flask(g, x, y, t, kind = 'oil') {
  const [gc, lq] = { oil: ['255,200,90', '#fbb337'], poison: ['150,230,90', '#86c440'], unknown: ['190,150,240', '#a987d6'] }[kind];
  const gl = g.createRadialGradient(x, y - 30, 4, x, y - 30, 120); gl.addColorStop(0, `rgba(${gc},.6)`); gl.addColorStop(1, `rgba(${gc},0)`); g.fillStyle = gl; g.fillRect(x - 120, y - 150, 240, 240);
  cel(g, [[x - 11, y - 74], [x + 11, y - 75], [x + 10, y - 54], [x + 30, y - 34], [x + 31, y - 10], [x + 16, y + 1], [x - 16, y + 1], [x - 31, y - 10], [x - 30, y - 35], [x - 10, y - 54]], '#cfe9e2', { sh: [-5, 6, '#7fa9b4'], w: 5, seed: 410, in: () => { const n = i => Math.sin(t * 3 + i) * 2; cel(g, [[x - 40, y - 32 + n(0)], [x, y - 36 + n(2)], [x + 40, y - 31 + n(4)], [x + 40, y + 10], [x - 40, y + 10]], lq, { w: 0 }); line(g, [[x - 20, y - 34], [x - 23, y - 20], [x - 18, y - 9]], 5, { col: '#fff6d2', seed: 411 }); } });
  cel(g, [[x - 13, y - 90], [x + 12, y - 91], [x + 10, y - 72], [x - 10, y - 72]], '#a8632b', { w: 4.4, seed: 412 });
}
/* cuckoo clock that spits arrows; k = how far the bird is out */
function cuckoo(g, x, y, k) {
  limb(g, [[x + 6, y], [x - 2, y - 40], [x + 3, y - 74]], 15, '#8a4a3c', { sh: [-7, 0, '#54283c'], w: 6, seed: 420 });
  cel(g, [[x - 66, y - 70, 1], [x - 60, y - 180, 1], [x + 62, y - 184, 1], [x + 68, y - 68, 1]], '#a35a41', { sh: [-14, -10, '#64304a'], w: 7, seed: 421, in: () => { for (const d of [-36, 2, 36]) line(g, [[x + d, y - 190], [x + d + 3, y - 120], [x + d, y - 60]], 3, { seed: 422 + d }); } });
  cel(g, [[x - 96, y - 164, 1], [x - 50, y - 214], [x, y - 252, 1], [x + 52, y - 212], [x + 98, y - 166, 1], [x + 50, y - 178], [x, y - 206], [x - 48, y - 178]], '#3f8a6b', { sh: [-6, 12, '#235548'], w: 7, seed: 430 });
  cel(g, [[x - 62, y - 126], [x - 60, y - 72, 1], [x - 26, y - 72, 1], [x - 24, y - 126], [x - 43, y - 142]], '#2a1730', { w: 5.5, seed: 431 });
  cel(g, [[x + 2, y - 124], [x + 26, y - 138], [x + 50, y - 122], [x + 50, y - 96], [x + 27, y - 82], [x + 3, y - 96]], C.cream, { sh: [-4, 5, C.creamS], w: 5, seed: 432 }); line(g, [[x + 27, y - 126], [x + 26, y - 110], [x + 38, y - 104]], 4.4, { seed: 433, taper: 0 });
  if (k > .02) { const bx = x - 42 - k * 46, by = y - 100; limb(g, [[x - 34, by + 8], [bx + 10, by + 8]], 5, '#c9c3cf', { w: 3.6, seed: 434 });
    cel(g, [[bx - 24, by - 12], [bx - 8, by - 28], [bx + 14, by - 22], [bx + 28, by - 4], [bx + 18, by + 14], [bx - 8, by + 18], [bx - 24, by + 6]], '#e8ad3e', { sh: [-4, 7, '#b56a2f'], w: 5, seed: 435 });
    cel(g, [[bx - 20, by - 14], [bx - 48, by - 16, 1], [bx - 30, by - 3, 1], [bx - 46, by + 12, 1], [bx - 18, by + 5]], '#e0603f', { w: 4, seed: 436 });
    line(g, [[bx - 18, by - 22], [bx - 6, by - 15]], 5, { seed: 437 }); cel(g, [[bx - 11, by - 13], [bx - 5, by - 14], [bx - 5, by - 6], [bx - 11, by - 6]], INK, { w: 0 }); }
}
function gateFrame(g, x, y) {
  for (const d of [-104, 104]) cel(g, [[x + d - 26, y + 4, 1], [x + d - 22, y - 190], [x + d - 27, y - 392, 1], [x + d + 25, y - 396, 1], [x + d + 21, y - 180], [x + d + 27, y + 4, 1]], '#7c6a94', { still: 1, sh: [-14, 0, '#43365f'], w: 7, seed: 440 + d, in: () => { for (let i = 0; i < 7; i++) line(g, [[x + d - 30, y - 50 - i * 52], [x + d, y - 47 - i * 52], [x + d + 30, y - 51 - i * 52]], 4, { still: 1, seed: i, taper: .2 }); } });
}
function gateTop(g, x, y) { cel(g, [[x - 150, y - 384, 1], [x - 142, y - 440], [x, y - 476], [x + 142, y - 442], [x + 152, y - 386, 1], [x + 78, y - 392], [x, y - 408], [x - 78, y - 392]], '#8d79a6', { still: 1, sh: [-8, 14, '#4c3d6b'], w: 7.5, seed: 450 }); }
function gateBars(g, x, y, lift) { const b = y - lift;
  for (let i = -2; i <= 2; i++) limb(g, [[x + i * 34, b - 232], [x + i * 34 + 1, b - 110], [x + i * 34, b - 16]], 7.5, '#59647c', { sh: [-4, 0, '#2c3047'], w: 5, seed: 460 + i });
  for (const d of [-60, -150]) limb(g, [[x - 80, b + d], [x, b + d + 2], [x + 80, b + d]], 7.5, '#6b778f', { sh: [0, 5, '#343a55'], w: 5, seed: 466 - d });
  for (let i = -2; i <= 2; i++) cel(g, [[x + i * 34 - 12, b - 20, 1], [x + i * 34 + 12, b - 20, 1], [x + i * 34, b + 6, 1]], '#8a96ab', { w: 4.4, seed: 470 + i }); }
function loose(g, x, y, a, i) { rot(g, x + 30, y + 24, a, () => cel(g, [[-31, -24], [-16, -28], [20, -27], [31, -21], [30, 8], [12, 25], [-10, 27], [-31, 10]], ['#d4714d', '#c9634a', '#dc7f55'][i % 3], { still: 1, sh: [-4, 10, '#8a3542'], w: 5.5, seed: 480 + i, in: () => line(g, [[-20, -18], [-4, -20], [12, -18]], 3.4, { col: '#f5b27c', still: 1 }) })); }
function dust(g, x, y, k, s) { if (k <= 0 || k >= 1) return; g.globalAlpha = 1 - k; for (let i = 0; i < 4; i++) { const a = i * 1.7 + s, r = (13 + i * 3) * (.5 + k), X = x + Math.cos(a) * 46 * k, Y = y - Math.abs(Math.sin(a)) * 40 * k; cel(g, [[X - r, Y], [X - r * .4, Y - r], [X + r * .7, Y - r * .8], [X + r, Y + r * .2], [X, Y + r * .8]], '#ead9b6', { w: 3.4, seed: 490 + i }); } g.globalAlpha = 1; }

function clockBody(g, x, y) {
  cel(g, [[x - 58, y + 4, 1], [x - 52, y - 30, 1], [x - 44, y - 34, 1], [x - 42, y - 186, 1], [x + 44, y - 190, 1], [x + 47, y - 34, 1], [x + 56, y - 30, 1], [x + 60, y + 4, 1]], '#a35a41', { still: 1, sh: [-13, -6, '#64304a'], w: 5.5, seed: 421, in: () => { for (const d of [-22, 8, 32]) line(g, [[x + d, y - 190], [x + d + 3, y - 90], [x + d, y]], 2.6, { still: 1, seed: 422 + d }); } });
  cel(g, [[x - 74, y - 176, 1], [x - 44, y - 218], [x, y - 250, 1], [x + 46, y - 216], [x + 78, y - 178, 1], [x + 40, y - 190], [x, y - 210], [x - 38, y - 189]], '#3f8a6b', { still: 1, sh: [-6, 11, '#235548'], w: 5.5, seed: 430 });
  cel(g, [[x - 40, y - 132], [x - 40, y - 18, 1], [x - 4, y - 17, 1], [x - 3, y - 130], [x - 21, y - 146]], '#2a1730', { still: 1, w: 4.6, seed: 431 });
  cel(g, [[x + 6, y - 146], [x + 22, y - 160], [x + 39, y - 146], [x + 39, y - 126], [x + 23, y - 113], [x + 7, y - 126]], C.cream, { still: 1, sh: [-3, 4, C.creamS], w: 4, seed: 432 }); line(g, [[x + 23, y - 151], [x + 22, y - 137], [x + 31, y - 131]], 3.6, { still: 1, seed: 433, taper: 0 });
  limb(g, [[x + 23, y - 100], [x + 25, y - 70], [x + 21, y - 46]], 2.4, C.brass, { still: 1, w: 2.6, seed: 438 }); cel(g, [[x + 11, y - 44], [x + 21, y - 54], [x + 33, y - 44], [x + 31, y - 32], [x + 20, y - 26], [x + 11, y - 33]], C.brass, { still: 1, sh: [-3, 4, C.brassS], w: 3.8, seed: 439 });
}
function clockBird(g, x, y, k) { // k 0..1 how far out, y = height of the beak
  if (k < .03) return; const bx = x - 18 - k * 40, by = y; limb(g, [[x - 14, by + 6], [bx + 8, by + 6]], 4, '#c9c3cf', { w: 3, seed: 434 });
  g.save(); g.translate(bx, by); g.scale(.82, .82); cel(g, [[-24, -12], [-8, -28], [14, -22], [28, -4], [18, 14], [-8, 18], [-24, 6]], '#e8ad3e', { sh: [-4, 7, '#b56a2f'], w: 5, seed: 435 });
  cel(g, [[-20, -14], [-48, -16, 1], [-30, -3, 1], [-46, 12, 1], [-18, 5]], '#e0603f', { w: 4, seed: 436 }); line(g, [[-18, -22], [-6, -15]], 5, { seed: 437 }); cel(g, [[-11, -13], [-5, -14], [-5, -6], [-11, -6]], INK, { w: 0 }); g.restore();
}
/* narrow portcullis seen in the wall opening, bottom edge at y */
function bars(g, x, y) {
  for (const d of [-26, 0, 26]) limb(g, [[x + d, y - 236], [x + d + 1, y - 110], [x + d, y - 12]], 5.6, '#7b879d', { still: 1, sh: [-3, 0, '#3a4058'], w: 4, seed: 460 + d });
  for (const d of [-44, -104, -164]) limb(g, [[x - 36, y + d], [x, y + d + 1], [x + 36, y + d]], 5.4, '#8a96ab', { still: 1, sh: [0, 4, '#444b66'], w: 4, seed: 466 - d });
  for (const d of [-26, 0, 26]) cel(g, [[x + d - 10, y - 16, 1], [x + d + 10, y - 16, 1], [x + d, y + 5, 1]], '#a9b4c6', { still: 1, w: 3.6, seed: 470 + d });
}
