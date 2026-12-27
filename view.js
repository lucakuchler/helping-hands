/* Drawing the running game. All rules live in game.js; this file only looks at its state. */
const cv = document.getElementById('c'), G2 = cv.getContext('2d'); let SC = 1, VW = 1600, QUAL = 1, slowT = 0;
const VIEW = { x: 0, y: 0, t: 0, fx: [], stars: [] }; const canvasOf = () => document.createElement('canvas');
const BL = canvasOf(), BLG = BL.getContext('2d'), HL = canvasOf(), HLG = HL.getContext('2d'), HC = canvasOf(), HCG = HC.getContext('2d'), KC = canvasOf(), KCG = KC.getContext('2d');
const GRAIN = layer(512, 512, 1, g => { const d = g.createImageData(512, 512); for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (rnd() - .5) * 70; d.data[i] = v; d.data[i + 1] = v * .985; d.data[i + 2] = v * .95; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); });
function resize() {
  const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio || 1, 1920 / w, 1200 / h) * QUAL; cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  SC = Math.max(cv.height / H, cv.width / 2240); VW = cv.width / SC; VIEW.vh = cv.height / SC;
  BL.width = Math.round(cv.width / 2); BL.height = Math.round(cv.height / 2); HL.width = cv.width; HL.height = cv.height; HC.key = KC.key = '';
}
addEventListener('resize', resize); resize();
const HS_ = .64, HANDK = .74; // drawing scale of hero and hands
const camPx = () => [VIEW.x * U - VW / 2, -VIEW.y * U - VIEW.vh * .5];
function mouseWorld() { const [cx, cy] = camPx(), k = cv.width / innerWidth / SC; return { x: (mouse.x * k + cx) / U, y: -(mouse.y * k + cy) / U }; }
function puffAt(x, y) { VIEW.fx.push({ x: x * U, y: -y * U, t0: VIEW.t, s: Math.random() * 9 }); }
function flashFx() { const f = document.getElementById('flashOv'); f.style.transition = 'none'; f.style.opacity = .8; requestAnimationFrame(() => { f.style.transition = 'opacity .9s'; f.style.opacity = 0; }); }

/* swinging nightcap, walk phase, wake-up: cosmetic state only */
const HV = { ph: 0, walk: 0, cx: 0, cy: 0, vcx: 0, vcy: 0, aw: 0, px: 0, py: 0, vx: 0, vy: 0, jolt: 0 };
function heroAnim(dt) {
  const x = hero.dispX * U, y = -hero.dispY * U; let dx = x - HV.px, dy = y - HV.py; if (Math.abs(dx) > 200 || Math.abs(dy) > 260) dx = dy = 0; HV.px = x; HV.py = y;
  const d = Math.max(dt, .004), s = 1 - Math.exp(-dt * 16); HV.vx = lerp(HV.vx, dx / d, s); HV.vy = lerp(HV.vy, dy / d, s);
  const moving = hero.gnd && (simHero() ? Math.abs(hero.vx) > .5 : hero.mv); HV.walk = lerp(HV.walk, moving ? 1 : 0, 1 - Math.exp(-dt * 12)); if (moving) HV.ph += dt * 12;
  const wx = -Math.min(34, Math.abs(HV.vx) * .06), wy = clamp(-HV.vy * .08, -60, 50) - Math.abs(Math.sin(HV.ph)) * 7 * HV.walk; HV.vcx += ((wx - HV.cx) * 70 - HV.vcx * 7) * dt; HV.vcy += ((wy - HV.cy) * 90 - HV.vcy * 7) * dt; HV.cx += HV.vcx * dt; HV.cy += HV.vcy * dt;
  HV.jolt = Math.max(0, HV.jolt - dt); const falling = !hero.gnd && hero.dispY < -1.2; HV.aw = lerp(HV.aw, hero.flash > 0 || falling || HV.jolt > 0 || hero.frz > 0 ? 1 : 0, 1 - Math.exp(-dt * 18));
}
function heroSprite() { // redrawn on twos (15 per second), like film cartoons
  const q = Math.floor(VIEW.t * 15), key = q + '|' + hero.d + '|' + SC; if (HC.key === key) return; HC.key = key; const k = SC * HS_, w = 420, h = 470; HC.width = w * k; HC.height = h * k; HCG.setTransform(k, 0, 0, k, 190 * k, 420 * k);
  drawHero(HCG, { t: q / 15, ph: HV.ph, walk: HV.walk, air: !hero.gnd && !hero.on, vy: clamp(HV.vy, -700, 700), awake: HV.aw > .3 ? HV.aw : 0, cx: HV.cx, cy: HV.cy, oil: Math.max(0, Math.min(5, hero.d) * .7), lean: hero.f * clamp(HV.vx, -500, 500) * .02 });
}
const STUCK = [[34, -30, .06], [30, 8, -.05], [36, 44, .1]];
function drawHands(g) {
  for (const id in hands) { const h = hands[id], c = COLS[L().col[id]], sw = VIEW.t - (h.sw_ || -9), k = sw < .28 ? Math.sin(sw / .28 * Math.PI) : 0;
    const o = { x: 0, y: 0, a: h.va, p: h.vp, load: h.load, idle: Math.sin(VIEW.t * 2.4 + h.i * 2.1) * 3, sx: h.sw + k * (h.sdir || 1) * 60, col: c.css, colS: c.s, shake: h.sk ? 9 : 0, rot: (h.lp ? Math.sin(VIEW.t * 7) * .14 : 0) + k * (h.sdir || 1) * -.9, stuck: STUCK.slice(0, h.ar), stuckA: 1 - (h.va || 0) };
    const oy = -(h.dy + .33 * h.va) * U; g.save(); g.translate(h.dx * U + k * (h.sdir || 1) * 70, oy); g.scale(HANDK, HANDK); if (h.lp) g.globalAlpha = .86; drawHandAt(g, o, oy); g.restore(); }
}
/* the arm has to reach the top of the picture wherever the hand is */
function drawHandAt(g, o, oy) { const top = camPx()[1], lift = (oy - top) / HANDK; g.save(); g.translate(0, -lift); o.y = lift; drawHand(g, o); g.restore(); }
/* hands scout: the further the mouse goes to the edge, the further the picture moves along the level */
function lookAhead() { if (S.phase !== 'play' || !mouse.seen || (amHero() && !S.solo)) return 2.6; const m = clamp(mouse.x / innerWidth * 2 - 1, -1, 1); return S.solo ? 3.4 + (m > .5 ? (m - .5) * 9 : 0) : 3.6 + (m > 0 ? 13 * m * m : -8 * m * m); }
function viewStep(dt) {
  VIEW.t += dt; S.t_ = VIEW.t; BOIL = Math.floor(VIEW.t * 7) % 3; const E = LV.end + .6;
  if (L()) { const fy = hero.frz > 0 && hero.back ? LV.rooms[hero.cp].cp : hero.dispX, ty = hero.frz > 0 && hero.back ? 0 : hero.dispY; VIEW.x += (fy + lookAhead() - VIEW.x) * Math.min(1, dt * 3.4); VIEW.y += (clamp(ty, -3, 7.2) + 1.9 - VIEW.y) * Math.min(1, dt * 3.6); VIEW.x = clamp(VIEW.x, -9.6 + VW / U / 2, E - VW / U / 2); heroAnim(dt);
    for (const id in hands) { const h = hands[id], k = 1 - Math.exp(-dt * 17); h.va = lerp(h.va ?? 0, h.fl || h.pt ? 1 : 0, k); h.vp = lerp(h.vp ?? 0, h.pt ? 1 : 0, k); h.load = lerp(h.load ?? 0, hero.an === id || h.gb ? 1 : 0, 1 - Math.exp(-dt * 12)); const v = (h.dx - (h.lx ?? h.dx)) / Math.max(dt, .004); h.lx = h.dx; h.sw = lerp(h.sw ?? 0, clamp(-v * 9, -110, 110), 1 - Math.exp(-dt * 6)); }
  } else { VIEW.x = 7 + Math.sin(VIEW.t / 5) * 4; VIEW.y = 2.2; }
  VIEW.fx = VIEW.fx.filter(f => VIEW.t - f.t0 < .45); VIEW.stars = VIEW.stars.filter(f => VIEW.t - f.t0 < .5); for (let i = bubbles.length; i--;) if (VIEW.t - bubbles[i].t0 > 2.4) bubbles.splice(i, 1);
}
/* where would he land if he jumped right now? Only hands see this */
function jumpArc() {
  const P = [], dt = 1 / 40, air = !hero.gnd; let x = hero.dispX, y = hero.dispY, vx = simHero() ? hero.vx : hero.mv ? hero.f * PH.run : 0, vy = air ? (simHero() ? hero.vy : -HV.vy / U) : PH.jump;
  for (let i = 0; i < 90 && y > -4; i++) { vx += (hero.f * PH.run - vx) * dt * 7; vy -= PH.g * dt; x += vx * dt; y += vy * dt; if (i % 3 === 2) P.push([x, y]); if (vy < 0 && LV.solids.some(s => s.kind === 'ground' && x > s.x0 - .2 && x < s.x1 + .2 && y < s.y1 && y > s.y1 - .7)) break; } return P;
}
function render() {
  const g = G2, [cx, cy] = camPx(), D = DREAM, playing = L() && S.phase !== 'menu', blind = playing && amHero() && !S.replay && (!S.solo || SOLO.dark) && !(hero.flash > 0), vh = VIEW.vh, seen = (a, b) => b > cx - 60 && a < cx + VW + 60;
  g.setTransform(SC, 0, 0, SC, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  { const p0 = -9 * U; for (const [l, kx, ky] of D.back) { const x = -(((cx - p0) * kx) % Math.max(1, l.lw - VW)), y = Math.max(vh - l.lh, (-1.9 * U - vh * .5 - cy) * ky); g.drawImage(l, x, Math.min(0, y), l.lw, l.lh); }
    const hz = g.createLinearGradient(0, vh * .55, 0, vh); hz.addColorStop(0, rgba(D.th.haze, 0)); hz.addColorStop(1, rgba(D.th.haze, .36)); g.fillStyle = hz; g.fillRect(0, 0, VW, vh); }
  g.save(); g.translate(-cx, -cy);
  if (playing) for (const c of LV.cats) if (seen((c.hx - 4) * U, (c.hx + 5) * U)) drawCat(g, c);
  for (const q of LV.gates) if (seen(q.x * U - 100, q.x * U + 100)) g.drawImage(D.gateBars, q.x * U - 60, -q.o * U - 250, 120, 260);
  D.chunks.forEach(([x], i) => { if (x < cx + VW && x + CH > cx) { const c = chunk(D, i); g.drawImage(c, x, YT, c.lw, c.lh); } });
  for (const q of LV.gates) { if (!seen(q.x * U - 100, q.x * U + 100)) continue; g.drawImage(D.gateWall, q.x * U - 100, -GATE_H * U - 960, 200, 960); }
  for (const q of LV.gates) { const h = LV.handles[q.h]; if (seen(h.x * U - 40, h.x * U + 40)) chain(g, h.x * U, -5.6 * U + 14, -h.y * U, q.pull || 0); }
  LV.rooms.forEach((r, i) => { const x = (r.cp - .62) * U; if (seen(x - 60, x + 60)) g.drawImage(playing && i <= hero.cp ? D.lampOn : D.lampOff, x - 60, -122, 120, 130); });
  LV.doors.forEach(d => { const x = d.x * U; if (seen(x - 110, x + 110)) { g.drawImage(d.used ? D.doorBad : D.doors[d.n - 1], x - 110 * .8, -260 * .8, 220 * .8, 270 * .8); } });
  const know = playing && LV.rooms.map((r, i) => (!amHero() || S.solo || S.replay) && ROOMS[r.key].k ? (r.know === viewer() || S.replay ? 2 : 1) : 0), kr = key => { const i = LV.rooms.findIndex(r => r.key === key); return i < 0 || !know ? 0 : know[i]; };
  for (const t of LV.tiles) { const w = (t.x1 - t.x0) * U, x = (t.x0 + t.x1) / 2 * U, y = t.gone ? t.y : 0; if (y > 900 || !seen(x - 80, x + 80)) continue; g.save(); g.translate(x, 32 + y); if (t.gone) g.rotate(t.a); g.drawImage(D.tiles[t.i % 3], -w * .55, -50, w * 1.1, 100);
    if (t.kind === 'rot' && kr('ziegel') === 2 && !t.gone) { line(g, [[-w * .3, -26], [-8, -12], [6, -4], [-4, 14], [10, 28]], 5, { seed: 5 }); line(g, [[6, -4], [w * .28, -14]], 4, { seed: 6 }); line(g, [[-8, -12], [-w * .3, 8]], 4, { seed: 7 }); g.globalAlpha = .28 + .16 * Math.sin(VIEW.t * 6); fillS2(g, [[-w * .5, -30], [0, -34], [w * .5, -30], [w * .48, 26], [0, 34], [-w * .48, 26]], '#ff3b30'); g.globalAlpha = 1; } g.restore(); if (t.gone) dust(g, x, 10, (VIEW.t - t.t0) / .5, t.i); }
  if (LV.wave) { const W = LV.wave, x = W.plate * U, dn = playing && hero.hz ? -4 : -13; cel(g, [[x - 44, 2], [x - 36, dn], [x + 36, dn], [x + 44, 2]], C.brass, { sh: [-3, 5, C.brassS], w: 4.4, seed: 88 }); }
  LV.clocks.forEach(c => { const a = VIEW.t - (c.bt ?? -9), k = clamp(Math.min(a / .2, (.8 - a) / .25), 0, 1); if (k > 0) clockBird(g, c.x * U, -(c.by || .5) * U, k); });
  if (playing) {
    if (kr('tueren')) LV.doors.forEach(d => { if (!d.used) { const kn = kr('tueren') === 2; label(g, kn ? d.ok ? 'Richtig' : 'Falle' : '?', d.x * U, -2.55 * U, kn ? d.ok ? '#9be86a' : '#ff8a7a' : '#f8ebc9', kn ? 34 : 46); } });
    if (LV.oil && !hero.oil) flask2(g);
    if (!amHero() || S.solo) { if (!hero.done && !(hero.frz > 0) && S.phase === 'play') jumpArc().forEach(([x, y], i, P) => { const r = 7.5 - i * .14; g.globalAlpha = .95 * (1 - i / (P.length + 6)); fillS2(g, [[x * U - r, -y * U], [x * U, -y * U - r], [x * U + r, -y * U], [x * U, -y * U + r]], '#fff3cf'); g.globalAlpha = 1; }); }
    LV.doors.forEach(d => { const a = VIEW.t - (d.bt ?? -9); if (d.used && a < .7) glove(g, d.x * U, -.85 * U, a < .1 ? a / .1 : 1 - (a - .1) / .6); });
    drawGhosts(g); drawHands(g); if (!S.replay) drawTimers(g);
    if (!(hero.inv > 0 && !(hero.frz > 0) && Math.floor(VIEW.t * 12) % 2)) { const x = hero.dispX * U, y = -hero.dispY * U; heroSprite(); if (hero.gnd) { g.globalAlpha = .28; fillS2(g, [[x - 32, y + 2], [x, y - 4], [x + 34, y + 2], [x, y + 7]], '#1a0c26'); g.globalAlpha = 1; }
      g.save(); g.translate(x, y); { const a = VIEW.t - (HV.fl ?? -9); if (a >= 0 && a < .85) { g.translate(0, -50); g.rotate(-a * 9); g.translate(0, 50); } } g.scale((hero.f > 0 ? 1 : -1) * HS_, HS_); g.drawImage(HC, -190, -420, 420, 470); g.restore();
      const lx = x + hero.f * 56, ly = y - 108, gl = g.createRadialGradient(lx, ly, 5, lx, ly, 150); gl.addColorStop(0, 'rgba(255,196,96,.4)'); gl.addColorStop(.35, 'rgba(255,170,80,.15)'); gl.addColorStop(1, 'rgba(255,150,60,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gl; g.fillRect(lx - 150, ly - 150, 300, 300); g.globalCompositeOperation = 'source-over'; }
    arrows.forEach(a => { if (a.dl > 0) return; g.save(); g.translate(a.x * U, -a.y * U); g.scale(.7, .7); arrow(g, -10, 0); g.restore(); });
  }
  VIEW.fx.forEach(f => dust(g, f.x, f.y, (VIEW.t - f.t0) / .45, f.s)); VIEW.stars.forEach(f => { const k = (VIEW.t - f.t0) / .5; for (let i = 0; i < 5; i++) { const a = i * 1.26 + .4; g.globalAlpha = 1 - k * k; star(g, f.x + Math.cos(a) * 95 * Math.sqrt(k), f.y + Math.sin(a) * 80 * Math.sqrt(k), 17 * (1 - k * .4), k * 3 + i, '#ffd35a', 700 + i); g.globalAlpha = 1; } }); g.restore();
  if (blind) blindView(g, cx, cy);
  if (playing) { g.save(); g.translate(-cx, -cy); for (const b of bubbles) { const h = hands[b.by], x = (h ? h.dx : hero.dispX) * U, y = h ? -(h.dy + .5) * U : -(hero.dispY + 2) * U, bx = clamp(x + (h ? -70 : 0), cx + 150, cx + VW - 150), by = clamp(y - 90, cy + 130, cy + vh - 150); g.globalAlpha = clamp((2.4 - (VIEW.t - b.t0)) / .25, 0, 1); bubble(g, b.s, bx, by, VIEW.t - b.t0, x, y, h ? COLS[L().col[b.by]].s : INK); g.globalAlpha = 1; } g.restore(); }
  const fr = Math.floor(VIEW.t * 10); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .5; for (let x = -(hash(fr) * 512 | 0); x < VW; x += 512) for (let y = -(hash(fr + 9) * 512 | 0); y < vh; y += 512) g.drawImage(GRAIN, x, y, 512, 512); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const vg = g.createRadialGradient(VW / 2, vh / 2, vh * .55, VW / 2, vh / 2, VW * .66); vg.addColorStop(0, 'rgba(12,8,28,0)'); vg.addColorStop(1, 'rgba(12,8,28,.6)'); g.fillStyle = vg; g.fillRect(0, 0, VW, vh);
}
const fillS2 = (g, P, c) => { trace(g, spl(P)); g.fillStyle = c; g.fill(); };
function label(g, s, x, y, col, size = 40) { g.font = size + "px Ranchers,'Lilita One',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * .24; g.strokeStyle = INK; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); }
/* the owner of a hand (and only he) sees how much longer it holds */
function drawTimers(g) { const h = hands[viewer()]; if (!h) return; if (S.solo && h.id === SOLO.act && !h.lp) { g.globalAlpha = .9; star(g, h.dx * U, -(h.dy + 1.45) * U + Math.sin(VIEW.t * 5) * 4, 11, 0, '#ffd35a', 720); g.globalAlpha = 1; } for (const id in hands) { const q = hands[id]; if (!isLocalHand(id) || !(q.an || q.gb)) continue; const x = q.dx * U + 104, y = -(q.dy + (q.gb ? .2 : -.55)) * U; g.lineCap = 'round'; g.lineWidth = 17; g.strokeStyle = INK; g.beginPath(); g.arc(x, y, 21, 0, TAU); g.stroke(); g.lineWidth = 9; g.strokeStyle = q.K < .35 ? '#ff5b4d' : '#ffd35a'; g.beginPath(); g.arc(x, y, 21, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(.02, q.K)); g.stroke(); } }
function drawCat(g, c) { // cached and redrawn ten times a second
  const q = Math.floor(VIEW.t * 10), key = q + '|' + SC + '|' + c.i, k = SC * .72, X = 290, Y = 300, w = 800, h = 640; if (KC.key !== key) { KC.key = key; KC.width = w * k; KC.height = h * k; KCG.setTransform(k, 0, 0, k, X * k, Y * k); let p = 0; for (const id in hands) { const o = hands[id]; if (Math.hypot(o.dx - c.hx, o.dy - c.hy - .8) < 1.9 && o.spd > 1.5) p = 1; } c.p = p; giantCat(KCG, { t: q / 10, w: c.w, s: c.t > 0 ? 1 - c.t / .6 : 0, p }); if (p && q % 3 === 0) sfx('purr'); }
  g.drawImage(KC, c.hx * U - X * .72, -c.hy * U - Y * .72, w * .72, h * .72);
  if (c.p) for (let i = 0; i < 3; i++) { const a = (VIEW.t * .7 + i / 3) % 1, x = c.hx * U - 40 + i * 44, y = -(c.hy + 2) * U - a * 80; g.globalAlpha = Math.sin(a * Math.PI); cel(g, [[x, y + 14, 1], [x - 17, y - 3], [x - 9, y - 15], [x, y - 7, 1], [x + 9, y - 15], [x + 17, y - 3]], '#e9604a', { w: 3.6, seed: 730 + i }); g.globalAlpha = 1; }
}
const flaskKind = () => S.replay ? L().spec.poison ? 'poison' : 'oil' : (!S.solo && amHero()) || L().spec.nose !== viewer() ? 'unknown' : L().spec.poison ? 'poison' : 'oil';
function flask2(g) { // only the hand with the fine nose sees what is inside
  const k = flaskKind(), x = LV.oil.x * U, y = -(LV.oil.y) * U; if (x < camPx()[0] - 100 || x > camPx()[0] + VW + 100) return; g.save(); g.translate(x, y + Math.sin(VIEW.t * 2) * 3); g.scale(.72, .72); flask(g, 0, 0, VIEW.t, k); g.restore(); label(g, { oil: 'Öl', poison: 'Gift!', unknown: '?' }[k], x, y - 92, { oil: '#ffd27a', poison: '#b6ea6a', unknown: '#f8ebc9' }[k], 40);
}
/* the sleepwalker's own screen: solid black, his candlelight, and the hands as faint shapes */
function blindView(g, cx, cy) {
  const k = BLG, s = SC / 2, x = hero.dispX * U - cx + hero.f * 12, y = -hero.dispY * U - cy - 58, R = 52 + Math.max(0, hero.d) * 19;
  k.setTransform(s, 0, 0, s, 0, 0); k.globalCompositeOperation = 'source-over'; k.globalAlpha = 1; k.fillStyle = '#07060f'; k.fillRect(-2, -2, VW + 4, VIEW.vh + 4); k.globalCompositeOperation = 'destination-out';
  for (const [m, a] of [[1.09, .4], [1, 1]]) { const P = []; for (let i = 0; i < 18; i++) { const an = i / 18 * TAU, r = R * m * (1 + noise(i * 1.3, BOIL * 9 + 2) * .05); P.push([x + Math.cos(an) * r, y + Math.sin(an) * r * .95]); } k.globalAlpha = a; trace(k, spl(P)); k.fillStyle = '#000'; k.fill(); }
  k.globalAlpha = 1; g.drawImage(BL, 0, 0, VW, VIEW.vh);
  HLG.setTransform(1, 0, 0, 1, 0, 0); HLG.clearRect(0, 0, HL.width, HL.height); HLG.setTransform(SC, 0, 0, SC, -cx * SC, -cy * SC); drawHands(HLG);
  // keep the part inside the candlelight as it is, show the rest dimmed
  HLG.setTransform(SC, 0, 0, SC, 0, 0); HLG.globalCompositeOperation = 'destination-out'; const P = []; for (let i = 0; i < 18; i++) { const an = i / 18 * TAU, r = R * (1 + noise(i * 1.3, BOIL * 9 + 2) * .05); P.push([x + Math.cos(an) * r, y + Math.sin(an) * r * .95]); } trace(HLG, spl(P)); HLG.fill(); HLG.globalCompositeOperation = 'source-over';
  g.globalAlpha = .5; g.drawImage(HL, 0, 0, VW, VIEW.vh); g.globalAlpha = 1;
}
/* slow computer: lower the picture resolution step by step instead of stuttering */
function watchSpeed(ms) { if (document.hidden || ms > 400 || ms < 0) return; slowT = Math.max(0, slowT + (ms > 24 ? 1 : -1.5)); if (slowT > 70 && QUAL > .5) { QUAL -= .17; slowT = 0; resize(); } }
