const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* ===== Helping Hands: rules =====
   The sleepwalker's own browser simulates him and every danger, each hand's browser simulates that hand, the host deals roles and counts.
   The most important rule: a hand is a stepping stone, never a taxi. While he stands on it, it cannot move at all,
   and once he has left it, it is tired for a moment. So nobody can be pushed across the level and one hand alone gets him nowhere. */
const MIN_PLAYERS = 3;
const most = (n, id) => (n[id] || 0) > 0 && Object.keys(n).every(k => k === id || n[k] < n[id]); // a race, open until the door
/* secret missions: s = short name, t = text, ok = done? (only counts if he reaches the door), need = only dealt if the level has it */
const has = (...k) => lv => lv.rooms.some(r => k.includes(r.key));
const MISSIONS = {
  last: { s: 'Letzte Hand', t: 'Sei die letzte Hand, auf der er landet, bevor er durch die Tür geht.', ok: (s, id) => s.last === id },
  carry: { s: 'Meiste Landungen', t: 'Er soll öfter auf deiner Hand landen als auf jeder anderen.', ok: (s, id) => most(s.lands, id) },
  block: { s: 'Meiste Pfeile', t: 'Fang mehr Pfeile als jede andere Hand.', ok: (s, id) => most(s.blocks, id), need: lv => lv.clocks.length > 0 },
  slap: { s: 'Meiste Klapse', t: 'Verpass den anderen Händen mehr Klapse als jede andere Hand.', ok: (s, id) => most(s.slaps, id) },
  low: { s: 'Fast leer', t: o => `Er soll mit höchstens ${Math.floor(o / 2)} Tropfen Öl durch die Tür gehen.`, ok: s => s.drops <= Math.floor(s.start / 2) },
  full: { s: 'Volle Kerze', t: o => `Er soll mit mindestens ${o - 1} Tropfen Öl durch die Tür gehen.`, ok: s => s.drops >= s.start - 1 },
  oil: { s: 'Flasche trinken', t: 'Er soll die Flasche trinken. Ob Öl oder Gift, ist egal.', ok: s => s.oil },
  nooil: { s: 'Flasche verhindern', t: 'Er darf die Flasche nicht trinken.', ok: s => !s.oil },
  fallme: { s: 'Butterfinger', t: 'Er soll mindestens einmal von deiner Hand abstürzen.', ok: (s, id) => (s.falls[id] || 0) > 0 },
  scape: { s: 'Sündenbock', t: 'Er soll abstürzen, aber nie von deiner Hand, nur von einer anderen.', ok: (s, id) => !s.falls[id] && Object.keys(s.falls).some(k => k !== '0') },
  flash: { s: 'Aufblitzen lassen', t: 'Bring ihn dazu, mindestens einmal aufzublitzen.', ok: s => s.flash > 0 },
  slam: { s: 'Gitter auf den Kopf', t: 'Ein Fallgitter soll ihm einmal auf den Kopf fallen.', ok: s => s.slam > 0 },
  wrong: { s: 'Falscher Tipp', t: 'Er soll durch eine falsche Tür gehen oder auf einem morschen Ziegel einbrechen.', ok: s => s.wrong > 0, need: has('tueren', 'ziegel') },
  cat: { s: 'Katze wecken', t: 'Die Riesenkatze soll ihn einmal erwischen.', ok: s => s.cat > 0, need: has('katze') },
  save: { s: 'Retter', t: 'Fang ihn mindestens einmal auf, wenn er schon unter die Kante fällt.', ok: (s, id) => (s.saves[id] || 0) > 0 },
  hold: { s: 'Klammeraffe', t: 'Er soll zusammen mindestens 6 Sekunden auf deiner Hand stehen.', ok: (s, id) => (s.hold[id] || 0) >= 6 },
  clean: { s: 'Saubere Weste', t: 'Er soll mindestens 3-mal auf dir landen und nie von dir abstürzen.', ok: (s, id) => (s.lands[id] || 0) >= 3 && !s.falls[id] },
  sear: { s: 'Heiße Finger', t: 'Bring ihn dazu, dass er dich mindestens einmal mit der Kerze ansengt.', ok: (s, id) => (s.sear[id] || 0) > 0 },
  traitor: { s: 'VERRÄTER', t: 'VERRÄTER: Er darf die Tür nie erreichen. Lass dich nicht erwischen.', ok: s => !s.door, evil: true },
};
const misText = k => { const t = MISSIONS[k].t; return typeof t === 'function' ? t(L().oil) : t; };
const CLASH = [['oil', 'nooil'], ['low', 'full'], ['wrong', 'full'], ['slap', 'slap'], ['carry', 'carry'], ['last', 'last'], ['block', 'block'], ['fallme', 'clean']]; // wishes that cannot both come true
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const SAY = [ // everything can be shouted at any time by anybody; what is offered on the keys 1 to 6 depends on the room
  ['Spring!', 'Stopp!', 'Lauf!', 'Vertrau mir!', 'Das war ich nicht!', 'Lügner!'],
  ['Nimm Tür 1!', 'Nimm Tür 2!', 'Nimm Tür 3!', 'Nimm Tür 4!', 'Vertrau mir!', 'Lügner!'],
  ['Wohin?', 'Soll ich springen?', 'Hilfe!', 'Wer war das?!', 'Ich glaub dir nicht!', 'Danke!'],
  ['Trink das!', 'Nicht trinken!', 'Das ist Gift!', 'Das ist Öl!', 'Vertrau mir!', 'Lügner!'],
  ['Da ist es sicher!', 'Der bricht!', 'Spring!', 'Stopp!', 'Vertrau mir!', 'Lügner!'],
];

/* ---------- state ---------- */
const S = { phase: 'menu', players: [], settings: { target: 20, oil: 6, warm: true }, lvl: null, myName: '', solo: false, t: 0 };
let LV = null, HS = null; // the level's geometry, and what only the host keeps
const DBG = { ctl: null, hero: null }; // automatic tests steer through this
const hands = {}, arrows = new Map(), bubbles = []; let arrowId = 0;
const hero = { x: 0, y: 0, vx: 0, vy: 0, f: 1, d: 6, dispX: 0, dispY: 0, an: 0 };
const SOLO = { act: null, park: {}, dark: false };
const me = () => NET.me, L = () => S.lvl, P = id => S.players.find(p => p.id === id);
const amHero = () => !!L() && L().heroId === me(), simHero = () => amHero(), isLocalHand = id => S.solo || id === me();
const colOf = id => COLS[L().col[id]], roomNow = () => LV && LV.rooms[hero.cp || 0];
const viewer = () => S.solo ? SOLO.act : me();          // whose secrets are on this screen
const iKnow = i => { const r = LV.rooms[i]; return !!r && r.know === viewer(); };

/* ---------- UI helpers ---------- */
const $$ = id => document.getElementById(id);
function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); }
function banner(t, sub = '', dur = 2.2, col = '#f6ead0') { const b = $$('banner'); $$('bnT').textContent = t; $$('bnT').style.color = col; $$('bnS').textContent = sub; b.classList.add('on'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('on'), dur * 1000); }
function chipHtml(id) { const c = L() && L().col[id] != null ? COLS[L().col[id]] : null, p = P(id); return `<span class="chip"><i style="background:${c ? c.css : '#ffd27a'}"></i>${esc(p ? p.name : '?')}</span>`; }

/* ================= LEVEL (everybody) ================= */
NET.on('level', m => {
  if (!NET.isHost) S.players = m.players; S.offline = false; onHold([]); if (S.replay) S.replay = null; S.lvl = { key: m.key, n: m.n, warm: !!m.warm, target: m.target, heroId: m.heroId, gods: m.gods, col: m.col, mission: m.mission, spec: m.spec, oil: m.oil, t: 0, running: false, over: false }; S.phase = 'role';
  LV = makeLevel(m.spec); buildDream(themeFor(m.warm ? 3 : m.n), LV); resetLevel(); setTimeout(() => warmChunks(DREAM), 60);
  const H = amHero(), th = DREAM.th; $$('roleBadge').textContent = S.solo ? 'SOLO-PROBE' : H ? 'DU BIST DER SCHLAFWANDLER' : 'DU BIST DIE HAND ' + colOf(me()).n.toUpperCase(); $$('roleBadge').style.background = H ? '#ffd27a' : colOf(me()).css;
  const mis = !S.solo && m.mission ? MISSIONS[m.mission] : null, rooms = m.spec.rooms.length;
  $$('roleText').innerHTML = `<p><b>${m.warm ? 'Aufwärmen' : 'Level ' + m.n}: ${th.name}</b> · ${rooms} Räume bis zur Tür</p>` + (S.solo
    ? '<p>Du spielst alles gleichzeitig: links die Tastatur für den Schlafwandler, rechts die Maus für die Hände.</p><ul><li><b>Klick</b> in eine gestrichelte Hand, dann bleibt deine Hand dort liegen.</li><li>Lauf mit <b>D</b> los und spring mit der <b>Leertaste</b> drauf. Und gleich weiter.</li></ul>'
    : m.warm ? H ? '<ul><li>Du schläfst und siehst fast nichts. Die anderen sind deine Hände und sagen dir, wohin.</li><li>Lauf los und spring auf die Hände. Beim Üben kann dir nichts passieren.</li></ul>' : '<ul><li>Du siehst alles, der Schlafwandler fast nichts. Hilf ihm durch die vier Räume.</li><li><b>Halte die linke Maustaste</b>, dann wird deine Hand zum Trittstein.</li><li>Hier wird nur geübt, noch ohne Geheimnisse und ohne Punkte.</li></ul>'
    : H ? '<ul><li>Du siehst fast nichts, und <b>jede Hand will heimlich etwas anderes</b>. Vielleicht ist eine der Verräter.</li><li>Jeder Sturz kostet Öl. Ist es leer, ist das Level verloren. Zu langsam sein kostet auch Öl.</li><li>Lügt dich eine Hand an, seng sie mit deiner Kerze an: <kbd>Q</kbd></li></ul>'
      : '<ul><li>Bring ihn durch die Tür und schaff dabei <b>heimlich</b> deinen Auftrag.</li><li>Loslassen sieht für alle genauso aus wie leere Kraft. Ausreden sind erlaubt.</li><li>Manchmal kennst <b>nur du</b> die Wahrheit. Dann steht es gelb oben links.</li></ul>');
  $$('roleMission').style.display = mis ? '' : 'none'; if (mis) { $$('roleMission').innerHTML = `<div class="mk">${mis.evil ? 'Geheimer Auftrag (böse)' : 'Geheimer Auftrag'}</div>${esc(misText(m.mission))}${mis.evil ? '' : '<div class="small">Zählt nur, wenn er am Ende durch die Tür kommt.</div>'}`; $$('roleMission').classList.toggle('evil', !!mis.evil); }
  $$('roleKeys').innerHTML = keyHelp(true); $$('readyBtn').disabled = false; $$('readyBtn').textContent = S.solo ? "Los geht's" : 'Bereit'; $$('roleSecret').style.display = S.solo || m.warm ? 'none' : ''; show('role');
});
function keyHelp(full) {
  const k = (...a) => a.map(x => `<kbd>${x}</kbd>`).join('');
  if (S.solo) return `${k('A', 'D')} laufen · ${k('Leer')} springen · ${k('W')} Tür · ${k('F')} aufblitzen<br><b>Klick</b> Hand ablegen · <b>Rechtsklick</b> alle Hände lösen · ${k('1', '2', '3')} Hand holen · ${k('Q')} Klaps · ${k('N')} seine Sicht · ${k('Esc')} Menü`;
  if (amHero()) return `${k('A', 'D')} laufen · ${k('Leer')} springen · ${k('W')} Tür · ${k('F')} aufblitzen${full ? ' (−1 Tropfen, du siehst kurz alles)' : ''} · ${k('Q')} Hand ansengen${full ? ' · ' + k('1') + ' bis ' + k('6') + ' rufen' : ''}`;
  return `<b>Maus</b> bewegen · <b>Links halten</b> Trittstein machen, Kette und Tür festhalten · <b>Rechts</b> zeigen · ${k('Leer')} Klaps${full ? ' für die nächste Hand' : ''}${full ? ' · ' + k('1') + ' bis ' + k('6') + ' rufen' : ''}`;
}
function clearLevel() { for (const id in hands) delete hands[id]; arrows.clear(); bubbles.length = 0; $$('hud').style.display = 'none'; SND.playing = false; }
function resetLevel() {
  clearLevel(); const x = LV.rooms[0].cp - 2.6;
  Object.assign(hero, { x, y: 0, vx: 0, vy: 0, f: 1, an: 0, ax: 0, ay: 0, d: L().oil, gnd: true, inv: 0, coyote: 0, jbuf: 0, up: 0, lastOn: 0, lastOnT: 0, cp: 0, flash: 0, oil: false, w: -99, hz: false, frz: 0, done: false, dispX: x, dispY: 0, rest: {}, mv: 0, on: 0, held: 0, burn: BURN[0], hot: 0, ln: 0 }); recReset();
  VIEW.x = x + 3; VIEW.y = 1.9; SOLO.park = {}; SOLO.act = L().gods[0]; SOLO.dark = false;
  L().gods.forEach((id, i) => { const hx = x + 4 + i * 2.2; hands[id] = { id, i, x: hx, y: 3, dx: hx, dy: 3, fl: 0, pt: 0, lp: 0, gb: 0, sk: 0, ar: 0, limpT: 0, slip: 0, sendT: 0, cd: 0, kx: 0, spd: 0, sw_: 0 }; });
}
function onGo() { S.phase = 'play'; L().running = true; L().t = 0; show(''); $$('hud').style.display = 'block'; SND.playing = true; SND.tempo = 1; refreshHud(); roomBanner(0); }
function roomBanner(i) { const r = LV.rooms[i], R = ROOMS[r.key], H = amHero() && !S.solo; banner(R.n, '', 1.9); sfx(i ? 'lamp' : 'click'); refreshHud(); SND.tempo = 1; }
function refreshHud() {
  if (!L() || !LV) return; const H = amHero() && !S.solo, v = viewer(), i = hero.cp || 0, R = ROOMS[LV.rooms[i].key];
  $$('hudBadge').textContent = H ? 'SCHLAFWANDLER' : v ? 'HAND ' + colOf(v).n.toUpperCase() : 'ALLE HÄNDE BELEGT'; $$('hudBadge').style.background = H || !v ? '#ffd27a' : colOf(v).css;
  const mk = S.solo ? v && HS && HS.mis[v] : L().mission, mis = mk ? MISSIONS[mk] : null; $$('hudMission').style.display = mis ? '' : 'none'; if (mis) { $$('hudMission').textContent = misText(mk); $$('hudMission').classList.toggle('evil', !!mis.evil); }
  const secret = H || !v ? '' : R.k && iKnow(i) ? 'Nur du siehst hier die Wahrheit. Verrat sie. Oder nicht.' : R.k ? 'Hier kennt eine andere Hand die Wahrheit. Du kannst trotzdem so tun.' : LV.oil && LV.oil.room === i && !hero.oil && L().spec.nose === v ? 'Nur du riechst, was in der Flasche ist.' : '';
  $$('hudSecret').textContent = secret; $$('hudSecret').style.display = secret ? '' : 'none'; $$('hudSecret').classList.toggle('know', !!(R.k ? iKnow(i) : secret));
  $$('hudRoom').textContent = R.n; $$('hudHint').textContent = H ? R.s : R.h; $$('hudDots').innerHTML = LV.rooms.map((r, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join('');
  $$('hudPlayers').innerHTML = S.solo ? '' : `<div class="hp"><span>Held</span> ${chipHtml(L().heroId)}</div>` + L().gods.map(g => `<div class="hp">${chipHtml(g)}</div>`).join('');
  $$('kraftBox').style.display = H ? 'none' : ''; $$('hudKeys').innerHTML = keyHelp(false); $$('hudSay').innerHTML = S.solo ? '' : sayList().map(([a, i], k) => `<span><kbd>${k + 1}</kbd> ${SAY[a][i]}</span>`).join('');
}
/* [kind, number] behind each of the keys 1 to 6 */
const nearOil = () => LV.oil && !hero.oil && hero.dispX > LV.oil.x - 5.5 && hero.dispX < LV.oil.x + 2;
function sayList() { const key = LV.rooms[hero.cp || 0].key, k = amHero() ? 2 : L().warm ? 0 : nearOil() ? 3 : key === 'tueren' ? 1 : key === 'ziegel' ? 4 : 0; return SAY[k].map((s, i) => [k, i]).filter(([a, i]) => (a !== 1 || i !== 3 || LV.doors.length > 3) && (!L().warm || a !== 0 || i < 3)); }

/* ================= INPUT ================= */
const keys = {}, mouse = { x: 0, y: 0, l: false, r: false, slap: false, seen: false }; let sayT = 0;
addEventListener('keydown', e => {
  if (/INPUT|SELECT/.test(e.target.tagName)) return; keys[e.code] = true; if (e.code === 'KeyM' && !e.repeat) $$('muteBtn').click();
  if (S.phase !== 'play') return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return;
  if (e.code === 'Escape') { $$('pause').classList.toggle('on'); $$('stopBtn').style.display = NET.isHost && !S.solo ? '' : 'none'; return; }
  if (amHero()) { if (e.code === 'Space') hero.jbuf = .13; if (['KeyW', 'ArrowUp', 'KeyE'].includes(e.code)) { if (nearDoor()) hero.up = .15; else if (e.code !== 'KeyE') hero.jbuf = .13; } if (e.code === 'KeyF') tryFlash(); if (e.code === 'KeyQ' && !S.solo) trySear(); }
  else if (e.code === 'Space' || e.code === 'KeyQ') mouse.slap = true;
  const n = /^Digit([1-6])$/.exec(e.code);
  if (S.solo) { if (e.code === 'KeyN') SOLO.dark = !SOLO.dark; if (e.code === 'KeyQ') mouse.slap = true; const id = n && L().gods[+n[1] - 1]; if (id) { delete SOLO.park[id]; SOLO.act = id; refreshHud(); } if (e.code === 'Tab') soloNext(); }
  else if (n && S.t > sayT) { const s = sayList()[+n[1] - 1]; if (s) { sayT = S.t + .7; emit({ k: 'say', by: me(), d: s[0], s: s[1] }); } }
});
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; });
cv.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; });
cv.addEventListener('mousedown', e => { e.preventDefault(); mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; if (S.solo && S.phase === 'play') { if (e.button === 0) soloClick(); if (e.button === 2) { SOLO.park = {}; if (!SOLO.act) SOLO.act = L().gods[0]; refreshHud(); } return; } if (e.button === 0) mouse.l = true; if (e.button === 2) mouse.r = true; });
addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; }); cv.addEventListener('contextmenu', e => e.preventDefault());
/* solo: the clicked hand stays where it is, the next free one jumps to the mouse */
const soloFree = () => { const g = L().gods, i = g.indexOf(SOLO.act), o = g.map((_, k) => g[(Math.max(i, 0) + 1 + k) % g.length]).filter(id => !SOLO.park[id]); return o.sort((a, b) => hands[a].limpT - hands[b].limpT)[0] || null; };
function soloClick() { const a = SOLO.act; if (!a || hands[a].lp) return; const p = mouseWorld(); SOLO.park[a] = { x: p.x, y: p.y }; SOLO.act = null; SOLO.act = soloFree(); refreshHud(); }
function soloNext() { const g = L().gods, i = g.indexOf(SOLO.act); SOLO.act = g[(i + 1) % g.length]; delete SOLO.park[SOLO.act]; refreshHud(); }
function ctlOf(id) {
  if (DBG.ctl && DBG.ctl[id]) return DBG.ctl[id]; const p = mouse.seen ? mouseWorld() : { x: hero.dispX + 3, y: 3.2 }, slap = mouse.slap; const h = hands[id];
  if (!S.solo) { mouse.slap = false; return { x: p.x, y: p.y, dn: mouse.l, pt: mouse.r, slap }; }
  if (id === SOLO.act) { mouse.slap = false; return { x: p.x, y: p.y, dn: false, slap }; } if (SOLO.park[id]) return { ...SOLO.park[id], dn: true };
  return { x: hero.x + 1.4 + h.i * 1.9, y: Math.max(5.3, hero.y + 4.4), dn: false };
}

/* ================= HERO (simulated in his own browser) ================= */
const HWD = .28, HHT = 1.3, handTop = h => h.dy + .33, handSolid = h => h.fl && !h.lp;
function emit(ev) { handleEv(ev, true); NET.broadcast({ t: 'ev', ...ev }); }
const nearDoor = () => LV && LV.doors.find(d => Math.abs(hero.x - d.x) < .75 && hero.gnd && !d.used);
/* he loses a drop; back = he wakes up at the last lamp */
function lose(ev, back = true) { if (!L().warm) hero.d = Math.max(0, hero.d - 1); ev.n = ++hero.ln; hero.inv = back ? 2 : 1.5; emit({ ...ev, d: hero.d, r: hero.cp }); if (hero.d <= 0) { hero.done = true; emit({ k: 'fail' }); } else if (back) { hero.frz = .85; hero.back = true; hero.gnd = false; hero.an = 0; hero.fling = ev.k !== 'fall'; if (hero.fling) { hero.vx = -11; hero.vy = 8; } } }
function respawn() { const r = LV.rooms[hero.cp]; Object.assign(hero, { x: r.cp, y: .02, vx: 0, vy: 0, an: 0, on: 0, back: false, fling: false, hz: false, w: -99, f: 1, lastOnT: 0, rest: {} }); LV.cats.forEach(c => { c.w = .2; c.t = 0; }); LV.clocks.forEach(c => c.t = .9); }
function tryFlash() { if (S.phase !== 'play' || S.held || S.offline || hero.done || hero.flash > 0 || hero.frz > 0) return; if (hero.d <= 1) { banner('Zu wenig Öl zum Aufblitzen', '', 1.4); return; } if (!L().warm) hero.d--; hero.flash = 1.8; emit({ k: 'flash', d: hero.d }); }
/* his only revenge: he holds the candle to the nearest hand. If he stands on it, that is his problem */
function trySear() { if (S.phase !== 'play' || S.held || hero.done || hero.frz > 0 || S.t < hero.hot) return; let to = null, best = 2.7; for (const id in hands) { const h = hands[id], q = Math.hypot(h.dx - hero.x, h.dy - hero.y - .6); if (q < best && !h.lp) { best = q; to = h; } } hero.hot = S.t + (to ? 7 : 1); emit({ k: 'sear', to: to ? to.id : 0, dir: to ? Math.sign(to.dx - hero.x) || 1 : 1 }); }
function solidsNow() { const out = LV.solids.slice(); for (const t of LV.tiles) if (!t.gone) out.push({ x0: t.x0, x1: t.x1, y0: -.7, y1: 0, tile: t }); for (const q of LV.gates) if (q.o < 1.5) out.push({ x0: q.x - (q.flush ? .42 : .15), x1: q.x + .15, y0: q.o, y1: GATE_H, gate: true }); return out; }
function heroStep(dt) {
  if (hero.done || S.held || S.offline) return; if (!L().warm && !S.solo && (hero.burn -= dt) <= 0) { hero.burn = BURN[1]; lose({ k: 'burn' }, false); if (hero.done) return; } hero.flash -= dt; hero.inv -= dt;
  if (hero.frz > 0) { hero.frz -= dt; if (hero.fling) { hero.vy -= PH.g * dt; hero.x += hero.vx * dt; hero.y += hero.vy * dt; } else hero.vx = hero.vy = 0; if (hero.frz <= 0 && hero.back) respawn(); return; }
  const inp = DBG.hero, ax = inp ? inp.ax : (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); if (inp && inp.jump) { hero.jbuf = .1; inp.jump = false; } if (inp && inp.up) { hero.up = .1; inp.up = false; }
  hero.vx += (ax * PH.run - hero.vx) * Math.min(1, dt * (hero.gnd ? 15 : 7)); if (ax) hero.f = ax; hero.vy = Math.max(-20, hero.vy - PH.g * dt);
  hero.jbuf -= dt; hero.coyote -= dt; hero.lastOnT -= dt; hero.up -= dt; for (const id in hero.rest) if ((hero.rest[id] -= dt) <= 0) delete hero.rest[id];
  const leave = () => { if (hero.an) { hero.rest[hero.an] = REST; hero.an = 0; } }; // a hand he has left cannot catch him again right away
  if (hero.jbuf > 0 && (hero.gnd || hero.coyote > 0)) { hero.vy = PH.jump; hero.jbuf = hero.coyote = 0; hero.gnd = false; leave(); sfx('jump'); }
  if (hero.an) { const h = hands[hero.an]; if (!(h && handSolid(h) && Math.abs(hero.x - hero.ax) < HANDW + .05)) leave(); }
  const sols = solidsNow(); hero.x += hero.vx * dt;
  for (const s of sols) if (hero.x + HWD > s.x0 && hero.x - HWD < s.x1 && hero.y + HHT > s.y0 && hero.y < s.y1 - .001) { if (s.y1 - hero.y < .3 && hero.vy <= 0 && !s.gate) { hero.y = s.y1; continue; } const left = hero.vx ? hero.vx > 0 : hero.x < (s.x0 + s.x1) / 2; hero.x = left ? s.x0 - HWD : s.x1 + HWD; hero.vx = 0; }
  const py = hero.y, was = hero.gnd, vy = hero.vy; hero.y += hero.vy * dt; hero.gnd = false; let tile = null;
  for (const s of sols) if (hero.x + HWD > s.x0 && hero.x - HWD < s.x1 && hero.y + HHT > s.y0 && hero.y < s.y1) { if (hero.vy <= 0 && py >= s.y1 - .05) { hero.y = s.y1; hero.vy = 0; hero.gnd = true; if (s.tile) tile = s.tile; } else if (hero.vy > 0) { hero.y = s.y0 - HHT; hero.vy = 0; } }
  for (const p of LV.plats) if (hero.vy <= 0 && hero.x + HWD > p.x0 && hero.x - HWD < p.x1 && py >= p.y - .02 && hero.y <= p.y) { hero.y = p.y; hero.vy = 0; hero.gnd = true; }
  if (hero.gnd) { if (hero.an) leave(); hero.rest = {}; }
  else if (hero.vy <= 0) for (const id in hands) { const h = hands[id]; if (!handSolid(h) || hero.rest[id]) continue; const top = hero.an === id ? hero.ay + .33 : handTop(h), hx = hero.an === id ? hero.ax : h.dx;
    if (Math.abs(hero.x - hx) < HANDW && py >= top - .14 && hero.y <= top + .02) { hero.y = top; hero.vy = 0; hero.gnd = true; if (hero.an !== id) { hero.an = id; hero.ax = h.dx; hero.ay = h.dy; const saved = top < -.9; emit({ k: 'land', by: id, r: hero.cp, sv: saved ? 1 : 0 }); if (vy < -5) sfx('land'); } break; } }
  if (hero.an && hero.gnd) { hero.lastOn = hero.an; hero.lastOnT = 1.7; } hero.on = hero.an; if (!was && hero.gnd && !hero.an && vy < -6) sfx('land'); if (was && !hero.gnd && hero.vy <= 0) hero.coyote = PH.coyote;
  // rooms: solid ground behind the next lamp means the last room is solved
  LV.rooms.forEach((r, i) => { if (i > hero.cp && hero.gnd && !hero.an && !tile && hero.x > r.cp - .5) { hero.cp = i; emit({ k: 'room', i }); } });
  if (tile && tile.kind === 'rot') { tile.tc = (tile.tc || 0) + dt; if (tile.tc > .07) emit({ k: 'crack', i: tile.i, r: hero.cp }); }
  dangers(dt);
  if (hero.y < -8.5 && !hero.done) lose({ k: 'fall', by: hero.lastOnT > -1.2 ? hero.lastOn : 0 });
  if (hero.x > LV.door - .3 && hero.gnd && !hero.done) { hero.done = true; emit({ k: 'door', d: hero.d }); }
}
function dangers(dt) {
  const inX = (a, b) => hero.x > a && hero.x < b, o = LV.oil;
  if (o && !hero.oil && Math.abs(hero.x - o.x) < .7 && Math.abs(hero.y - o.y) < .9) { hero.oil = true; const p = L().spec.poison; hero.d = p ? Math.max(1, hero.d - 1) : Math.min(L().oil + 1, hero.d + 2); emit({ k: 'oil', p: p ? 1 : 0, d: hero.d }); }
  // trick doors
  if (hero.up > 0) { const d = nearDoor(); if (d) { hero.up = 0; const held = Object.values(hands).find(h => h.gb === d.h + 1); if (held) { if (S.t > (hero.held || 0)) { hero.held = S.t + 1; emit({ k: 'held', by: held.id, i: d.i }); } } else if (d.ok) { hero.x = LV.rooms.find(r => r.key === 'tueren').exit; hero.y = .02; hero.vx = 0; emit({ k: 'dok', i: d.i }); } else lose({ k: 'dbad', i: d.i }); } }
  if (hero.frz > 0) return;
  // everything collapses behind him
  const W = LV.wave; if (W) { if (!hero.hz && hero.gnd && Math.abs(hero.x - W.plate) < .45 && hero.w < W.x1) { hero.hz = true; hero.w = W.x0 - 5.5; emit({ k: 'hetz' }); } if (hero.hz) { hero.w += dt * W.v; if (hero.w > W.x1 + 1) hero.hz = false; } }
  // cuckoo clocks: the call comes first, the arrow half a second later
  LV.clocks.forEach((c, i) => { if (!inX(c.from, c.x - .9)) { c.t = Math.max(c.t, .5); return; } if ((c.t -= dt) <= 0) { c.t = c.per; const y = c.aim ? clamp(hero.y + (c.n % 2 ? .6 : 1), .35, 1.95) : c.pat[c.n % c.pat.length]; c.n++; emit({ k: 'arrow', id: ++arrowId, c: i, y: +y.toFixed(2) }); } });
  arrows.forEach((a, id) => {
    if (a.dead || a.dl > 0) return; const g = LV.gates.find(q => Math.abs(a.x - q.x) < .3 && a.y > q.o - .08); if (g) { emit({ k: 'block', id, by: 0 }); return; }
    for (const hid in hands) { const h = hands[hid]; if (!h.lp && h.gb === 0 && !h.fl && Math.abs(a.x - h.dx) < .5 && a.y > h.dy - 1.25 && a.y < h.dy + .75) { emit({ k: 'block', id, by: hid }); return; } }
    if (hero.inv <= 0 && Math.abs(a.x - hero.x) < .42 && a.y > hero.y && a.y < hero.y + HHT) lose({ k: 'hit', id }, false);
  });
  // gates fall when nobody pulls the chain
  LV.gates.forEach(q => { if (q.v < -2 && q.o < HHT && q.o > .05 && hero.inv <= 0 && Math.abs(hero.x - q.x) < .43 && hero.y < q.o + .1) { hero.x = q.x + (q.flush || hero.x >= q.x - .15 ? .5 : -.5); lose({ k: 'slam', by: q.by || 0 }, false); } });
  // the cat
  LV.cats.forEach(c => { const near = inX(c.x0, c.x1); let pet = 0; for (const id in hands) { const h = hands[id]; if (!h.lp && Math.hypot(h.dx - c.hx, h.dy - c.hy - .8) < 1.9) pet += clamp((h.spd - 1.5) / 4, 0, 1); }
    if (c.t > 0) { c.t -= dt; if (c.t <= 0) { c.w = .3; if (near) lose({ k: 'cat', i: c.i }); } return; }
    c.w = clamp(c.w + dt * (near ? .3 + (Math.abs(hero.vx) > 1 ? .08 : 0) : -.12) - dt * Math.min(1.2, pet) * .95, 0, 1); if (c.w >= 1) { c.t = .6; emit({ k: 'meow', i: c.i }); } });
}

/* ================= EVENTS (everybody sees them; the host also counts) ================= */
const hn = id => id && L().col[id] != null ? colOf(id).n : null;
function handleEv(e, local) {
  if (!L() || !LV) return; const st = HS && HS.stats, c = id => id && L().col[id] != null ? COLS[L().col[id]] : null, bad = '#ff8a8a', log = (t, w = 0) => { if (HS && !L().warm) { HS.log.push([e.r ?? hero.cp, t]); if (e.n && w) HS.truth.push([e.n, t, w]); } }, plus = (o, id) => { if (st && id) o[id] = (o[id] || 0) + 1; }; if (e.d != null && !local && e.k !== 'say') hero.d = e.d;
  switch (e.k) {
    case 'land': if (st) { plus(st.lands, e.by); st.last = e.by; if (e.sv) plus(st.saves, e.by); } if (e.sv) { banner('Gerettet!', c(e.by).n + ' hat ihn gerade noch gefangen', 1.7, '#8ff0b4'); sfx('save'); puffAt(hero.x, hero.y); } break;
    case 'slip': if (HS) HS.slip[e.by] = { c: e.c, t: S.t, o: e.o }; break; // only the host's memory for the truth at the end; nothing is shown
    case 'fall': { clipAt(e.n, .3); HV.jolt = 1; sfx('fall'); if (st) st.falls[e.by || 0] = (st.falls[e.by || 0] || 0) + 1; const w = c(e.by); banner('Absturz!', w ? `Zuletzt stand er auf ${w.n}` : 'Ganz ohne Hand gefallen', 2.4, bad); if (HS) { const s = HS.slip[e.by], q = s && S.t - s.t < 4 ? s : null, k = HS.crackT && S.t - HS.crackT < 4; said = w && HS.said[e.by] && S.t - HS.said[e.by].t < 5 && (HS.said[e.by].s === 'Vertrau mir!' || HS.said[e.by].s === 'Spring!') ? HS.said[e.by].s : '', let_ = q && q.c === 'let', kn = LV.rooms[e.r].know, tip = k && HS.said[kn] && S.t - HS.said[kn].t < 6 && ['Da ist es sicher!', 'Spring!'].includes(HS.said[kn].s) ? HS.said[kn].s : '';
      if (st && let_) { plus(st.let, e.by); if (said) plus(st.lied, e.by); } if (st && tip) plus(st.lied, kn);
      log(k ? `Er ist auf einen morschen Ziegel getreten. Nur ${hn(kn) || 'eine Hand'} wusste Bescheid${tip ? ` und rief trotzdem „${tip}“` : ''}.` : !w ? 'Er ist ganz allein runtergefallen.' : !q ? said ? `${w.n} rief „${said}“, aber da war keine Hand.` : `Er ist von ${w.n} abgesprungen und keiner war da.` : let_ ? said ? `${w.n} rief „${said}“ und hat dann losgelassen. Die Kraft war nicht leer.` : `${w.n} hat losgelassen. Die Kraft war nicht leer.` : q.c === 'slap' ? q.o === L().heroId ? `Er hat ${w.n} angesengt, während er draufstand. Selbst schuld.` : `${hn(q.o)} hat ${w.n} weggeklapst, als er draufstand.` : `Bei ${w.n} war die Kraft wirklich leer.`, k ? tip ? 9 : 3 : !w ? 1 : let_ ? said ? 10 : 7 : q && q.c === 'slap' ? 8 : said ? 6 : 2); } break; }
    case 'hit': { HV.jolt = .8; if (st) st.hits++; arrows.delete(e.id); banner('Pfeiltreffer!', '', 1.3, bad); sfx('hit'); break; }
    case 'slam': { clipAt(e.n, .9); HV.jolt = .9; if (st) st.slam++; const w = c(e.by), s = HS && HS.slip[e.by]; banner('Rumms!', w ? `${w.n} hatte die Kette` : 'Das Gitter fällt ihm auf den Kopf', 1.9, bad); sfx('slam'); if (HS) log(w ? s && s.c === 'tired' ? `Das Gitter fiel auf ihn. Bei ${w.n} war die Kraft wirklich leer.` : `Das Gitter fiel auf ihn, weil ${w.n} losgelassen hat.` : 'Das Gitter fiel auf ihn.', w && !(s && s.c === 'tired') ? 7 : 3); break; }
    case 'block': { if (e.by) plus(st && st.blocks, e.by); const a = arrows.get(e.id); if (a) { puffAt(a.x - .4, a.y); arrows.delete(e.id); } sfx('block'); const h = hands[e.by]; if (h) { h.ar++; if (isLocalHand(e.by) && h.ar >= ARROWS_MAX) { h.limpT = Math.max(h.limpT, 2.4); h.fl = 0; delete SOLO.park[e.by]; if (e.by === viewer()) banner('Aua!', 'Drei Pfeile sind zu viel. Deine Hand braucht kurz.', 1.5, bad); } } break; }
    case 'arrow': { const k = LV.clocks[e.c]; if (!k) break; arrows.set(e.id, { id: e.id, x: k.x - .5, y: e.y, end: k.end, dl: .45 }); k.bt = VIEW.t; k.by = e.y; sfx('cuckoo'); break; }
    case 'oil': hero.oil = true; if (st) st.oil = true; if (e.p) { banner('Gift!', 'Minus 1 Tropfen. Wer hat das empfohlen?', 2.6, '#b6ea6a'); HV.jolt = 1.4; sfx('poison'); } else { banner('Es war Öl!', 'Plus 2 Tropfen', 2, '#ffd27a'); sfx('drink'); } { const n = L().spec.nose, q0 = HS && HS.tip[n], q = SAY[3].includes(q0) ? q0 : ''; if (st && q && e.p && q !== 'Nicht trinken!' && q !== 'Das ist Gift!') plus(st.lied, n); log(`In der Flasche war ${e.p ? 'Gift' : 'Öl'}. Nur ${hn(n)} konnte es riechen${q ? ` und rief „${q}“` : ' und hat nichts gesagt'}.`); } refreshHud(); break;
    case 'flash': if (st) st.flash++; flashFx(); sfx('flash'); if (!local) hero.flash = 1.8; break;
    case 'crack': { const t = LV.tiles[e.i]; if (t && !t.gone) { t.gone = 1; t.t0 = VIEW.t; t.y = 0; t.vy = 60; t.a = 0; } if (st) st.wrong++; if (HS) HS.crackT = S.t; HV.jolt = .6; sfx('crack'); break; }
    case 'hetz': banner('Es bricht alles weg!', amHero() && !S.solo ? 'Lauf!' : 'Hände raus!', 1.6, '#ffb13b'); sfx('rumble'); SND.tempo = 1.7; hero.hz = true; break;
    case 'dok': banner('Richtige Tür!', '', 1.6, '#8ff0b4'); sfx('door'); LV.doors[e.i].good = 1; break;
    case 'burn': if (st) st.burn++; banner('Die Kerze brennt runter!', 'Zu langsam. Minus 1 Tropfen', 2, bad); sfx('hit'); HV.jolt = .5; break;
    case 'sear': { if (st && e.to) plus(st.sear, e.to); const h = hands[e.to]; if (!h) { sfx('whiff'); break; } sfx('poison'); puffAt(h.dx, h.dy + .3); puffAt(h.dx + .4, h.dy + .7); VIEW.stars.push({ x: h.dx * U, y: -(h.dy + .3) * U, t0: VIEW.t }); if (isLocalHand(e.to)) slapped(h, { by: L().heroId, dir: e.dir }); break; }
    case 'dbad': { clipAt(e.n, .9); HV.fl = VIEW.t; const D = LV.doors[e.i]; D.used = true; D.bt = VIEW.t; HV.jolt = 1; if (st) st.wrong++; banner('BOING!', 'Das war die falsche Tür', 2.2, bad); sfx('punch'); if (HS) { const kn = LV.rooms[e.r].know, t = HS.tip[kn], okT = t && LV.doors.some(q => q.ok && t === `Nimm Tür ${q.n}!`), fools = L().gods.filter(g => g !== kn && HS.tip[g] === `Nimm Tür ${D.n}!`); if (t && !okT && st) plus(st.lied, kn);
      log(`Tür ${D.n} war falsch. Die richtige kannte nur ${hn(kn)}${t ? okT ? ' und hat sie sogar verraten' : ` und rief trotzdem „${t}“` : ''}.${fools.length ? ` ${andList(fools.map(hn))} ${fools.length > 1 ? 'hatten' : 'hatte'} keine Ahnung und rief${fools.length > 1 ? 'en' : ''} „Nimm Tür ${D.n}!“.` : ''}`, t && !okT ? 9 : fools.length ? 6 : 4); } break; }
    case 'held': banner('Zugehalten!', c(e.by) ? c(e.by).n + ' hält die Tür zu' : '', 1.5, '#ffd27a'); sfx('gate'); break;
    case 'meow': { const k = LV.cats[e.i]; k.t0 = VIEW.t; if (!local) k.t = .6; banner('MIAU!', 'Weg da!', 1.1, '#ffb13b'); sfx('meow'); break; }
    case 'cat': clipAt(e.n, .9); HV.fl = VIEW.t; HV.jolt = 1; if (st) st.cat++; banner('Erwischt!', 'Die Katze war wach', 2, bad); sfx('hit'); log('Die Katze ist aufgewacht und hat ihn erwischt.', 5); break;
    case 'slap': { if (st) { plus(st.slaps, e.by); } const a = hands[e.by], h = hands[e.to]; if (a) { a.sw_ = VIEW.t; a.sdir = e.dir; } if (!h) { sfx('whiff'); break; } sfx('slap'); VIEW.stars.push({ x: (a ? (a.dx + h.dx) / 2 : h.dx) * U, y: -(h.dy + .3) * U, t0: VIEW.t }); recEv(e); if (isLocalHand(e.to)) slapped(h, e); break; }
    case 'say': { const s = (SAY[e.d] || [])[e.s]; if (!s) break; recEv({ ...e, txt: s }); if (HS) { plus(st.said, e.by); HS.said[e.by] = { s, t: S.t }; if (e.d === 1 && e.s < 4 || e.d === 3 && e.s < 4) HS.tip[e.by] = s; } const old = bubbles.findIndex(b => b.by === e.by); if (old >= 0) bubbles.splice(old, 1); bubbles.push({ by: e.by, s, t0: VIEW.t }); const i = L().gods.indexOf(e.by); babble(s, i < 0 ? 340 : [150, 205, 118, 250, 180][i % 5]); break; }
    case 'room': hero.cp = e.i; hero.burn = BURN[0]; if (HS) HS.tip = {}; roomBanner(e.i); break;
    case 'door': if (st) { st.door = true; st.drops = e.d; } levelOver(true, e.d); break;
    case 'fail': levelOver(false, 0); break;
  }
}
NET.on('ev', m => handleEv(m, false));
function levelOver(win, d) {
  if (L().over) return; L().over = true; L().running = false; SND.playing = false; sfx(win ? 'win' : 'lose'); banner(win ? 'Geschafft!' : 'Licht aus!', win ? L().warm ? 'Das war die Übung' : `Durch die Tür mit ${d} Tropfen Öl` : 'Das Öl ist leer', 3, win ? '#8ff0b4' : '#ff8a8a');
  if (NET.isHost) { const h = HS; setTimeout(() => { if (HS === h && S.lvl) { clearTimeout(S.holdT); if (S.held) { NET.broadcast({ t: 'hold', names: [] }); onHold([]); } hostAfter(); } }, 3000); }
}

/* ================= HANDS (each simulated by its own player) ================= */
function tire(h, t) { h.limpT = Math.max(h.limpT, t); h.fl = 0; h.gb = 0; h.sk = 0; h.slip = 0; h.lp = 1; if (S.solo) { delete SOLO.park[h.id]; if (!SOLO.act) SOLO.act = h.id; refreshHud(); } }
function slapped(h, e) { h.kx = e.dir * 15; if (h.an) { if (!h.slip || h.why !== 'slap') { h.why = 'slap'; h.o = e.by; h.slip = SLIP; } } else { if (h.gb) emit({ k: 'slip', by: h.id, c: 'slap', o: e.by }); tire(h, .9); } if (h.id === viewer() && !S.solo) { if (e.by === L().heroId) banner('Autsch!', 'Er hat dich angesengt', 1.3, '#ffb13b'); else banner('Patsch!', 'Klaps von ' + hn(e.by), 1.1, colOf(e.by).css); } }
function handStep(h, dt) {
  const c = ctlOf(h.id), edge = c.dn && !h.dn0; h.dn0 = c.dn; h.cd = Math.max(0, h.cd - dt); if (h.limpT > 0 && (h.limpT -= dt) <= 0) { h.limpT = 0; h.ar = 0; } h.lp = h.limpT > 0 ? 1 : 0;
  const carry = hero.an === h.id && !hero.done;
  if (carry && !h.lp) { // he stands on this hand: it cannot move at all
    if (!h.an) { h.an = 1; h.ct = 0; h.max = CARRY[0] + Math.random() * (CARRY[1] - CARRY[0]); h.slip = 0; h.why = ''; } h.ct += dt; h.x = hero.ax; h.y = hero.ay; h.fl = 1;
    if (!h.slip) { if (!c.dn) { h.slip = SLIP; h.why = 'let'; } else if (h.ct > h.max - SLIP) { h.slip = SLIP; h.why = 'tired'; } if (h.slip && (S.solo || h.id === me())) sfx('slip'); }
    else if (h.why === 'let' && c.dn && edge) h.slip = 0; else if ((h.slip -= dt) <= 0) { emit({ k: 'slip', by: h.id, c: h.why, o: h.o }); h.an = 0; tire(h, REST); }
    h.sk = h.slip > 0 ? 1 : 0; h.K = clamp(1 - h.ct / h.max, 0, 1);
  } else {
    if (h.an) { h.an = 0; h.sk = 0; tire(h, REST); }
    if (h.gb) { const q = LV.handles[h.gb - 1]; h.x = q.x; h.y = q.y; h.ct += dt; h.sk = h.ct > h.max - .7 ? 1 : 0; h.K = clamp(1 - h.ct / h.max, 0, 1); if (!c.dn) { emit({ k: 'slip', by: h.id, c: 'let' }); tire(h, .6); } else if (h.ct > h.max) { emit({ k: 'slip', by: h.id, c: 'tired' }); tire(h, 3); } }
    else {
      const sp = (h.lp ? 9 : c.dn ? 13 : 18) * dt, tx = (DBG.ctl ? c.x : clamp(c.x, VIEW.x - 13, VIEW.x + 13)) - h.x, ty = clamp(c.y, -6, 11) - h.y, l = Math.hypot(tx, ty); if (l > sp) { h.x += tx / l * sp; h.y += ty / l * sp; } else { h.x += tx; h.y += ty; }
      if (h.kx) { h.x += h.kx * dt; h.kx *= Math.exp(-dt * 6); if (Math.abs(h.kx) < .5) h.kx = 0; }
      h.fl = c.dn && !h.lp ? 1 : 0; h.pt = c.pt && !h.fl && !h.lp ? 1 : 0; h.sk = 0; h.K = h.lp ? 1 - h.limpT / 3 : 1;
      if (h.fl) for (const id in hands) { const o = hands[id]; if (o === h || !o.fl || o.gb) continue; const ox = h.x - o.dx, oy = h.y - o.dy; if (Math.abs(ox) < 2.1 && Math.abs(oy) < .8) h.x += Math.sign(ox || 1) * Math.min(2.1 - Math.abs(ox), 24 * dt); } // flat hands push each other apart, no bridges
      if (edge && !h.lp) { const i = LV.handles.findIndex((q, k) => Math.hypot(q.x - h.x, q.y - h.y) < 1 && !(q.type === 'door' && LV.doors[q.ref].used) && !Object.values(hands).some(o => o.gb === k + 1)); if (i >= 0) { h.gb = i + 1; h.fl = 0; h.ct = 0; h.max = GRIP[0] + Math.random() * (GRIP[1] - GRIP[0]); sfx('gate'); } }
      if (c.slap && !h.lp && !h.cd) { let to = null, best = 2.5; for (const id in hands) if (id !== h.id) { const o = hands[id], q = Math.hypot(o.dx - h.x, o.dy - h.y); if (q < best) { best = q; to = o; } } h.cd = to ? 6 : 1; emit({ k: 'slap', by: h.id, to: to ? to.id : 0, dir: to ? Math.sign(to.dx - h.x) || 1 : 1 }); }
    }
  }
  h.lp = h.limpT > 0 ? 1 : 0; h.dx = h.x; h.dy = h.y;
  h.sendT -= dt; if (h.sendT <= 0 && !S.solo) { h.sendT = 1 / 30; NET.state({ t: 'hd', l: L().key, id: h.id, x: +h.x.toFixed(3), y: +h.y.toFixed(3), fl: h.fl, pt: h.pt, lp: h.lp, gb: h.gb, sk: h.sk }); }
}
NET.on('hd', m => { if (!L() || m.l !== L().key) return; const h = hands[m.id]; if (!h || m.id === me()) return; if (h.lp && !m.lp) h.ar = 0; h.x = m.x; h.y = m.y; h.fl = m.fl; h.pt = m.pt; h.lp = m.lp; h.gb = m.gb; h.sk = m.sk; });
NET.on('hs', m => { if (amHero() || !LV || !L() || m.l !== L().key) return; const h = hero; h.x = m.x; h.y = m.y; h.f = m.f; h.an = m.an; h.ax = m.ax; h.ay = m.ay; h.d = m.d; h.w = m.w; h.mv = m.mv; h.gnd = !!m.gn; h.frz = m.z; h.on = m.an; h.burn = m.b; if (m.c != null && LV.cats[0]) LV.cats[0].w = m.c; });

/* ================= LOOP ================= */
let last = performance.now(), heroSendT = 0;
function tick(dt) {
  S.t += dt; const playing = S.phase === 'play' && L() && L().running;
  if (L() && LV) {
    L().t += dt;
    for (const id in hands) { const h = hands[id]; h._px = h.dx; h._py = h.dy; if (playing && isLocalHand(id) && !(amHero() && !S.solo)) handStep(h, dt); else if (hero.an === id && simHero()) { h.dx = hero.ax; h.dy = hero.ay; } else { const k = 1 - Math.exp(-dt * 20); h.dx += (h.x - h.dx) * k; h.dy += (h.y - h.dy) * k; } h.spd = lerp(h.spd, Math.hypot(h.dx - h._px, h.dy - h._py) / Math.max(dt, .004), 1 - Math.exp(-dt * 7)); }
    LV.gates.forEach(q => { const h = Object.values(hands).find(o => o.gb === q.h + 1); if (h) q.by = h.id; const o0 = q.o; q.o = h ? Math.min(GATE_H, q.o + dt * 5.5) : Math.max(0, q.o - dt * 13); q.v = (q.o - o0) / Math.max(dt, .001); if (o0 > .3 && q.o === 0) sfx('gate'); q.pull = lerp(q.pull || 0, h ? 1 : 0, 1 - Math.exp(-dt * 14)); });
    if (playing && simHero()) { heroStep(dt); heroSendT -= dt; if (heroSendT <= 0 && !S.solo) { heroSendT = 1 / 30; const c = LV.cats[0]; NET.state({ t: 'hs', l: L().key, x: +hero.x.toFixed(3), y: +hero.y.toFixed(3), f: hero.f, an: hero.an, ax: +(hero.ax || 0).toFixed(3), ay: +(hero.ay || 0).toFixed(3), d: hero.d, w: +hero.w.toFixed(2), mv: Math.abs(hero.vx) > .5 ? 1 : 0, gn: hero.gnd ? 1 : 0, z: hero.frz > 0 ? 1 : 0, b: Math.round(hero.burn), c: c ? +c.w.toFixed(2) : null }); } }
    if (simHero()) { hero.dispX = hero.x; hero.dispY = hero.y; } else { const k = 1 - Math.exp(-dt * 17); hero.dispX += (hero.x - hero.dispX) * k; hero.dispY += (hero.y - hero.dispY) * k; if (Math.abs(hero.x - hero.dispX) > 3.5) { hero.dispX = hero.x; hero.dispY = hero.y; } if (hero.flash > 0) hero.flash -= dt; LV.cats.forEach(c => { if (c.t > 0) c.t -= dt; }); }
    if (HS && playing && hero.an) HS.stats.hold[hero.an] = (HS.stats.hold[hero.an] || 0) + dt;
    if (!S.held && !S.replay) arrows.forEach((a, id) => { if (a.dl > 0) { a.dl -= dt; return; } a.x -= dt * 7.5; if (a.x < a.end) arrows.delete(id); });
    LV.tiles.forEach((t, i) => { if (t.kind === 'wave') { const f = hero.w > t.x1 - .2; if (f && !t.gone) { t.gone = 1; t.vy = 40; t.y = 0; t.a = 0; t.t0 = VIEW.t; if (i % 2) sfx('crack'); } else if (!f && t.gone) { t.gone = 0; t.y = 0; } } if (t.gone && t.y < 1200) { t.vy += 1800 * dt; t.y += t.vy * dt; t.a += (i % 2 ? 2.2 : -1.9) * dt; } });
    if (S.replay) replayStep(dt); if (S.phase === 'play') { record(dt); hudTick(dt); }
  }
  if (Math.floor(S.t * 10) !== Math.floor((S.t - dt) * 10)) musicTick(); viewStep(dt);
}
let hud12 = 0; // the candle as it was a moment ago
function hudTick(dt) {
  const warm = L().warm, top = Math.max(L().oil, hero.d), f = warm || S.solo ? 1 : clamp(hero.burn / BURN[0], .06, 1), k = top + '/' + hero.d + amHero() + Math.round(f * 25); coachTick(dt);
  if ($$('drops')._k !== k) { $$('drops')._k = k; $$('drops').innerHTML = warm ? '<b>Übung: endlos</b>' : Array.from({ length: top }, (_, i) => `<i class="${i < hero.d ? 'on' : ''}"${i === hero.d - 1 && f < 1 ? ` style="background:linear-gradient(to top,#ffb13b ${f * 100}%,#3a2e48 ${f * 100}%)"` : ''}></i>`).join(''); $$('dropsLabel').textContent = amHero() ? 'Dein Öl' : 'Sein Öl'; $$('flashKey').style.display = amHero() ? '' : 'none'; $$('oilBox').classList.toggle('low', !warm && !S.solo && hero.burn < 12); }
  if (!warm && !S.solo && hero.burn < 12 && (hud12 || 99) >= 12) banner('Beeilt euch!', 'Seine Kerze flackert', 1.5, '#ffb13b'); hud12 = hero.burn;
  const h = hands[viewer()]; if (h) { const f = $$('kraftFill'), v = h.K ?? 1; f.style.width = v * 100 + '%'; f.style.background = h.lp ? '#7d7290' : v < .35 ? '#ff6b6b' : colOf(h.id).css; const s = h.lp ? 'Hand ist müde' : h.an ? 'Er steht auf dir!' : h.gb ? 'Du hältst fest' : 'Deine Kraft · nur du siehst sie'; if ($$('kraftLabel').textContent !== s) $$('kraftLabel').textContent = s; $$('slapFill').style.width = (1 - h.cd / 6) * 100 + '%'; }
}
/* the picture follows the screen, the game follows the clock: it goes on when this window is in the background, otherwise one tab change would stop it for everybody */
function advance(now, most_) { let dt = Math.min(most_, (now - last) / 1000); last = now; if (S.solo && $$('pause').classList.contains('on')) return; for (; dt > .0004; dt -= .02) tick(Math.min(dt, .02)); }
function frame(now) { if (window.__stop) return; requestAnimationFrame(frame); watchSpeed(now - last); advance(now, .25); render(); }
const inBack = () => { const n = performance.now(); if (!window.__stop && n - last > 180) advance(n, 1.3); };
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' }))); w.onmessage = () => { inBack(); NET.beat(); }; w.onerror = () => { }; } catch (e) { } setInterval(inBack, 200);
addEventListener('blur', () => { if (S.phase === 'play') $$('focusPill').classList.add('on'); }); for (const k of ['focus', 'mousedown', 'keydown']) addEventListener(k, () => $$('focusPill').classList.remove('on'), true);
LV = makeLevel({ seed: 5, rooms: ['abgrund', 'finale'], d: 1, G: 3, know: [0, 0] }); buildDream(THEMES[0], LV); last = performance.now(); requestAnimationFrame(frame);
