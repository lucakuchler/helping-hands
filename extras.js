/* ===== Helping Hands: help for beginners, and the replay that shows what he did not see ===== */

/* ---------- where hands belong (dashed outlines in the warm-up and in level 1, never on his screen) ---------- */
const teach = () => L() && LV && (L().warm || S.solo || L().n <= 1);
function gapNow() { let best = null; for (const r of LV.rooms) { for (const [a, b, n] of r.gaps || []) if (hero.dispX < b + .1 && (!best || a < best.a)) best = { a, b, n }; if (r.tower && hero.dispX < r.tower.b + .1 && (!best || r.tower.a < best.a)) best = { ...r.tower, up: 1 }; } return best && best.a - hero.dispX < 13 ? best : null; }
function spots() {
  const g = gapNow(); if (!g) return []; const out = [], free = (g.b - g.a - 2.24 * g.n) / (g.n + 1);
  for (let k = 0; k < g.n; k++) out.push(g.up ? { x: g.n % 2 ? g.a + 1.4 + k * 2.6 / Math.max(1, g.n - 1) : g.a + (k % 2 ? 3.9 : 1.5), y: 1.22 * (k + 1) - .33 } : { x: g.a + free * (k + 1) + 2.24 * k + 1.12, y: -.36 });
  return out.map(s => ({ ...s, used: Object.values(hands).some(h => h.fl && Math.hypot(h.dx - s.x, h.dy - s.y) < .75) }));
}
const chainNow = () => { const q = LV.gates.find(q => hero.dispX < q.x + .4 && q.x - hero.dispX < 14); return q ? { ...LV.handles[q.h], held: Object.values(hands).some(h => h.gb === q.h + 1) } : null; };
function drawGhosts(g) {
  if (!teach() || S.phase !== 'play' || amHero() && !S.solo || hero.done) return; const p = .5 + .35 * Math.sin(VIEW.t * 4);
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of spots()) if (!s.used) { const x = s.x * U, y = -(s.y + .2) * U; g.setLineDash([15, 12]); const P = [[x - 104, y - 8], [x - 40, y - 26], [x + 30, y - 30], [x + 96, y - 22], [x + 104, y + 6], [x + 40, y + 26], [x - 40, y + 20], [x - 100, y + 10]]; trace(g, spl(P)); g.globalAlpha = p * .35; g.fillStyle = '#fff3cf'; g.fill(); g.globalAlpha = Math.min(1, p + .25); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#fff3cf'; g.stroke(); }
  const c = chainNow(); if (c && !c.held) { g.setLineDash([]); g.globalAlpha = Math.min(1, p + .2); const x = c.x * U, y = -c.y * U, r = 44 + 8 * Math.sin(VIEW.t * 5); for (const [w, col] of [[11, INK], [6, '#ffd35a']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); } }
  g.restore();
}

/* ---------- one short sentence about what to do next ---------- */
const DONE = {}; // what this player has already managed
function coach() {
  if (S.phase !== 'play' || !L().running || S.held) return ''; const warm = L().warm, T = teach(), h = hands[viewer()], H = amHero();
  if (H && !S.solo || S.solo && !Object.values(hands).some(q => !q.fl) || S.solo && hero.an) {
    if (hero.an) { DONE.on = 1; return T ? 'Weiter! Die Hand trägt dich nur kurz: <kbd>D</kbd> + <kbd>Leer</kbd>' : ''; }
    if (nearDoor()) return DONE.door ? '' : 'Vor einer Tür: <kbd>W</kbd> = reingehen';
    const x = hero.x + hero.f * .9, floor = LV.solids.some(s => x > s.x0 && x < s.x1 && s.y1 <= hero.y + .1 && s.y1 > hero.y - 1) || LV.tiles.some(t => !t.gone && x > t.x0 && x < t.x1);
    if (hero.gnd && !floor && T) return DONE.on ? 'Abgrund. Warte auf dein Zeichen, dann <kbd>Leer</kbd>' : 'Hier geht es runter! Warte, bis eine Hand da ist, dann spring: <kbd>Leer</kbd>';
    if (!DONE.walk) { if (hero.x > LV.rooms[0].cp + 1) DONE.walk = 1; return 'Halte <kbd>D</kbd> gedrückt, um loszulaufen'; } return '';
  }
  if (!h) return ''; if (S.solo) { const s = spots().find(s => !s.used); return s ? 'Klick in die gestrichelte Hand' : ''; }
  if (h.an) { DONE.carry = 1; return h.sk ? 'Deine Kraft ist leer!' : T ? 'Er steht auf dir. Maustaste gedrückt halten!' : ''; }
  if (h.lp) return T ? 'Deine Hand ist kurz müde' : ''; if (h.gb) { DONE.chain = 1; return T ? 'Gut so. Festhalten, bis er durch ist!' : ''; }
  if (!T) return ''; const c = chainNow(), all = spots(), s = all.filter(q => !q.used), others = Object.values(hands).filter(o => o !== h && o.fl).length;
  if (c && !c.held && Math.hypot(c.x - h.x, c.y - h.y) < 2.6) return '<b>Linke Maustaste halten</b> = Kette ziehen';
  if (h.fl) return all.some(q => q.used && Math.hypot(q.x - h.x, q.y - h.y) < .8) ? 'Perfekt. Ruf ihm zu, wann er springen soll: <kbd>1</kbd>' : s.length ? 'Leg dich genau in eine gestrichelte Hand' : '';
  if (s.length) return DONE.carry && !warm ? '' : 'Fahr in die gestrichelte Hand und <b>halte die linke Maustaste</b>'; if (c && !c.held && all.length <= others) return 'Zieh an der Kette mit dem gelben Ring'; return '';
}
let coachT = 0; function coachTick(dt) { if ((coachT -= dt) > 0) return; coachT = .15; const t = coach(), e = $$('coach'); if (e._t !== t) { e._t = t; e.innerHTML = t; e.classList.toggle('on', !!t); } if (t) e.style.bottom = $$('hudBL').offsetHeight + 30 + 'px'; }

/* ---------- memory of the last seconds; every browser records for itself ---------- */
const REC = { t: 0, acc: 0, a: [], ev: [], want: [], clips: {} };
function recReset() { Object.assign(REC, { t: 0, acc: 0, a: [], ev: [], want: [], clips: {} }); }
function recEv(e) { if (S.phase === 'play') { REC.ev.push({ ...e, at: REC.t }); if (REC.ev.length > 60) REC.ev.shift(); } }
function clipAt(n, later) { if (n && S.phase === 'play' && !L().warm) REC.want.push({ n, due: REC.t + later }); }
function record(dt) {
  REC.t += dt; if ((REC.acc += dt) < .05) return; REC.acc = 0;
  REC.a.push({ t: REC.t, x: hero.dispX, y: hero.dispY, f: hero.f, an: hero.an, g: hero.gnd, d: hero.d, w: hero.w, hz: hero.hz, fl: VIEW.t - (HV.fl ?? -9), hs: Object.values(hands).map(h => [h.id, h.dx, h.dy, h.fl, h.pt, h.lp, h.sk, h.gb, h.ar]), q: LV.gates.map(q => q.o), c: LV.cats.map(c => [c.w, c.t]), ar: [...arrows.values()].filter(a => !(a.dl > 0)).map(a => [a.id, a.x, a.y]), tg: LV.tiles.filter(t => t.gone).map(t => t.i), du: LV.doors.map(d => d.used ? VIEW.t - (d.bt ?? -9) : -1) });
  if (REC.a.length > 96) REC.a.shift();
  REC.want = REC.want.filter(w => { if (REC.t < w.due) return true; const a = REC.a.filter(s => s.t > w.due - 3.9); if (a.length > 12) REC.clips[w.n] = { a, ev: REC.ev.filter(e => e.at > a[0].t) }; return false; });
}

/* ---------- playing them back, a little slower, with the light on and the truth below ---------- */
function playClips(list, done) { // list: [number, caption]
  const l = list.filter(([n]) => REC.clips[n]); if (!l.length) return false;
  S.replay = { l, i: -1, t: 0, done }; show('replay'); nextClip(); return true;
}
function nextClip() {
  const R = S.replay; if (!R) return; if (++R.i >= R.l.length) return endClips(); const [n, text] = R.l[R.i]; R.c = REC.clips[n]; R.t = R.c.a[0].t; R.k = 0; R.e = 0; R.wait = 1.6; bubbles.length = 0;
  $$('repText').textContent = text; $$('repNo').textContent = R.l.length > 1 ? `${R.i + 1} von ${R.l.length}` : ''; const s = R.c.a[0]; VIEW.x = s.x + 2.6; VIEW.y = 1.9; sfx('cuckoo');
}
function endClips() { const R = S.replay; S.replay = null; bubbles.length = 0; if (R) R.done(); }
function replayStep(dt) {
  const R = S.replay, A = R.c.a; R.t += dt * .75; while (R.k < A.length - 2 && A[R.k + 1].t <= R.t) R.k++; const p = A[R.k], q = A[R.k + 1], u = clamp((R.t - p.t) / Math.max(.001, q.t - p.t), 0, 1), far = Math.hypot(q.x - p.x, q.y - p.y) > 2.5, m = (a, b) => far ? a : lerp(a, b, u);
  hero.x = hero.dispX = m(p.x, q.x); hero.y = hero.dispY = m(p.y, q.y); hero.vx = far ? 0 : (q.x - p.x) / .05; hero.mv = Math.abs(hero.vx) > .5 ? 1 : 0; hero.f = p.f; hero.gnd = p.g; hero.an = p.an; hero.on = p.an; hero.d = p.d; hero.w = p.w; hero.hz = p.hz; hero.frz = 0; hero.inv = 0; hero.flash = 0; hero.done = false; HV.fl = VIEW.t - p.fl;
  p.hs.forEach((s, i) => { const h = hands[s[0]], e = q.hs[i]; if (!h || !e) return; h.x = h.dx = lerp(s[1], e[1], u); h.y = h.dy = lerp(s[2], e[2], u); h.fl = s[3]; h.pt = s[4]; h.lp = s[5]; h.sk = s[6]; h.gb = s[7]; h.ar = s[8]; h.an = 0; });
  LV.gates.forEach((g, i) => { g.o = lerp(p.q[i], q.q[i], u); }); LV.cats.forEach((c, i) => { [c.w, c.t] = p.c[i]; });
  arrows.clear(); p.ar.forEach(([id, x, y]) => arrows.set(id, { id, x: x - u * .37, y, end: -99, dl: 0 }));
  LV.tiles.forEach(t => { const g = p.tg.includes(t.i); if (g && !t.gone) { t.gone = 1; t.t0 = VIEW.t; t.y = 0; t.vy = 60; t.a = 0; } else if (!g && t.gone) { t.gone = 0; t.y = 0; } }); LV.doors.forEach((d, i) => { d.used = p.du[i] >= 0; if (d.used) d.bt = VIEW.t - p.du[i]; });
  while (R.e < R.c.ev.length && R.c.ev[R.e].at <= R.t) { const e = R.c.ev[R.e++]; if (e.k === 'say') { const o = bubbles.findIndex(b => b.by === e.by); if (o >= 0) bubbles.splice(o, 1); bubbles.push({ by: e.by, s: e.txt, t0: VIEW.t }); babble(e.txt, 180); } else if (e.k === 'slap' && hands[e.by]) { const a = hands[e.by], h = hands[e.to]; a.sw_ = VIEW.t; a.sdir = e.dir; if (h) { VIEW.stars.push({ x: (a.dx + h.dx) / 2 * U, y: -(h.dy + .3) * U, t0: VIEW.t }); sfx('slap'); } } }
  if (R.t >= A[A.length - 1].t) { if (R.wait === 1.6) sfx('fall'); if ((R.wait -= dt) <= 0) nextClip(); }
}
$$('repSkip').onclick = endClips;
