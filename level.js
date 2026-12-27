/* A level is a chain of rooms. Every room is one small problem that the group solves together, then the next lamp is lit.
   All players build the same level from the same seed. World unit = 90 px, y up. No drawing in here. */
const PH = { run: 4.8, jump: 9.6, g: 27, coyote: .09 };          // one jump covers about 3.4 units, at most 4.4 from edge to edge
const HANDW = 1.12, GATE_H = 2.4, WALL_H = 14;                    // half width of a flat hand; opening of a gate
const CARRY = [2.2, 3.4], REST = 2.2, SLIP = .38;                 // a hand carries this long (only its player knows), rests, and shakes before it lets go
const BURN = [70, 35];                                             // seconds until a room costs a drop, and then every further one
const GRIP = [6, 9], ARROWS_MAX = 3;                              // holding a chain or a door; arrows a hand takes before it goes limp
/* Gap that really needs n hands: with n-1 perfectly placed hands and perfect jumps it stays out of reach. */
const gapFor = (n, d) => [0, 6.1, 11, 17, 23][n] + (d > 2 ? .4 : 0);
function rng(seed) { let s = (seed * 2654435761 >>> 0) || 7; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/* n = name, h = what the hands are told, s = what the sleepwalker is told, k = one hand alone knows the truth here */
const ROOMS = {
  start: { n: 'Erste Schritte', h: 'Halte die linke Maustaste, dann wird deine Hand zum Trittstein. Eine reicht hier.', s: 'D = laufen, Leertaste = springen. Eine Hand hilft dir rüber.' },
  ziel: { n: 'Die Tür', h: 'Geschafft! Er muss nur noch durch die Tür.', s: 'Lauf einfach weiter bis zur Tür.' },
  abgrund: { n: 'Der Abgrund', h: 'Legt euch als Trittsteine hin. Springt er ab, ist die Hand kurz müde.', s: 'Zu weit zum Springen. Spring von Hand zu Hand und bleib nicht stehen.' },
  ziegel: { n: 'Morsche Ziegel', k: 1, h: 'Manche Ziegel brechen. Genau eine Hand sieht, welche.', s: 'Manche Ziegel brechen. Genau eine Hand sieht, welche. Die Frage ist nur, welche Hand.' },
  tueren: { n: 'Drei Türen', k: 1, h: 'Eine Tür stimmt, die anderen boxen. Genau eine Hand kennt die richtige.', s: 'Eine Tür stimmt, die anderen boxen. Genau eine Hand kennt die richtige. W = reingehen.' },
  uhren: { n: 'Die Kuckucksuhr', h: 'Hängende Hände fangen Pfeile. Nach 3 Pfeilen erschlafft die Hand, also wechselt euch ab.', s: 'Kuckuck heißt: Pfeil! Lass dich abschirmen oder spring drüber.' },
  katze: { n: 'Die Riesenkatze', h: 'Eine Hand streichelt den Kopf (hin und her wischen), sonst wacht sie auf. Der Rest trägt.', s: 'Hier schnurrt etwas sehr Großes. Leise und schnell rüber.' },
  einsturz: { n: 'Alles stürzt ein', h: 'Nach der Druckplatte bricht alles weg. Jede Hand deckt ein Loch, bevor er losläuft.', s: 'Tritt auf die Druckplatte, wenn alle bereit sind. Dann renn.' },
  turm: { n: 'Der Turm', h: 'Baut ihm eine Treppe nach oben, Hand für Hand.', s: 'Hier geht es nach oben. Von Hand zu Hand.' },
  gitter: { n: 'Das Fallgitter', h: 'Eine Hand hält die Kette, dann ist das Gitter offen. Eine andere trägt ihn durch.', s: 'Hinter dem Abgrund ist ein Gitter. Spring erst, wenn eine Hand die Kette hält.' },
  finale: { n: 'Alle Hände!', h: 'Kette halten, tragen und Pfeile fangen, alles gleichzeitig.', s: 'Letzter Raum. Jetzt brauchst du wirklich alle.' },
};
const POOL = Object.keys(ROOMS).filter(k => !['finale', 'start', 'ziel'].includes(k));

/* spec: { seed, rooms, d (1..3), G (number of hands), know (hand id per room) } */
function makeLevel(spec) {
  const R = rng(spec.seed), rr_ = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rr_(a, b + 1)), { d, G } = spec;
  const L = { spec, d, G, ground: [], solids: [], plats: [], tiles: [], gates: [], clocks: [], doors: [], handles: [], cats: [], wave: null, rooms: [], busy: [], oil: null, start: -2, end: 0, door: 0 };
  const ground = (a, b, y = 0) => { const p = L.ground[L.ground.length - 1]; if (p && Math.abs(p[1] - a) < .01 && p[2] === y) p[1] = b; else L.ground.push([a, b, y]); };
  const wall = (x0, x1, y0, y1, kind) => L.solids.push({ x0, x1, y0, y1, kind });
  const handle = (x, y, type, ref) => { L.handles.push({ x, y, type, ref }); return L.handles.length - 1; };
  const gate = (x, hx, hy, flush) => { const g = { x, o: 0, i: L.gates.length, flush }; L.gates.push(g); wall(x - .42, x + .4, GATE_H, WALL_H, 'gate'); g.h = handle(hx, hy, 'gate', g.i); L.busy.push([x - .8, x + .8]); return g; };
  const clock = (x, end, from, o) => { L.clocks.push({ x, end, from, per: 1.5, pat: [.5, .5, 1.12], n: 0, t: .8, ...o }); L.busy.push([x - 1, x + 1]); };
  const tile = (x0, x1, kind) => L.tiles.push({ x0, x1, kind, gone: 0, i: L.tiles.length });
  const B = {
    start(x) { const g = gapFor(1, d) - .7; ground(x, x + 4.6); ground(x + 4.6 + g, x + 7.4 + g); return { x1: x + 7.4 + g, gaps: [[x + 4.6, x + 4.6 + g, 1]] }; },
    ziel(x) { ground(x, x + 7); return { x1: x + 7, end: x + 5.4 }; },
    abgrund(x) { const n = G < 3 || d === 1 ? 2 : 3, g = gapFor(n, d); ground(x, x + 3.6); ground(x + 3.6 + g, x + 6.4 + g); return { x1: x + 6.4 + g, n, gaps: [[x + 3.6, x + 3.6 + g, n]] }; },
    ziegel(x) {
      const a = x + 3.6, W = 1.2, kinds = ['ok', 'ok']; let last = 2; const runs = 2 + d;
      for (let r = 0; r < runs; r++) { const k = r === 1 && d > 1 || R() < .35 ? 2 : 1; for (let i = 0; i < k; i++) kinds.push('rot'); const s = ri(2, 3); for (let i = 0; i < s; i++) kinds.push('ok'); }
      ground(x, a); kinds.forEach((k, i) => tile(a + i * W, a + (i + 1) * W, k)); const e = a + kinds.length * W; ground(e, e + 2.8); return { x1: e + 2.8 };
    },
    tueren(x) {
      const n = d > 2 ? 4 : 3, ok = ri(0, n - 1), w = x + 3 + n * 2.5; for (let i = 0; i < n; i++) { const D = { x: x + 3.4 + i * 2.5, ok: i === ok, used: false, n: i + 1, i: L.doors.length }; D.h = handle(D.x, 1.05, 'door', D.i); L.doors.push(D); L.busy.push([D.x - .9, D.x + .9]); }
      ground(x, w + 4.2); wall(w, w + 1, 0, WALL_H, 'wall'); L.busy.push([w - .4, w + 1.4]); return { x1: w + 4.2, exit: w + 1.9 };
    },
    uhren(x) { const n = G > 2 && d > 1 ? 2 : 1, g = gapFor(n, d), a = x + 5.2, b = a + g, c = b + 6.4; ground(x, a); ground(b, c + 1.8); clock(c, x + 1.2, x + 2, { per: d > 2 ? 1.25 : 1.5 }); return { x1: c + 1.8, gaps: [[a, b, n]] }; },
    katze(x) { const n = clamp(G - 1, 1, d > 1 ? 3 : 2), g = gapFor(n, d); ground(x, x + 3.8); ground(x + 3.8 + g, x + 6.6 + g); L.cats.push({ x0: x + 3, x1: x + 4.6 + g, hx: x + 3.8 + g / 2 - 1.1, hy: 3.25, w: .2, t: 0, i: L.cats.length }); return { x1: x + 6.6 + g, gaps: [[x + 3.8, x + 3.8 + g, n]] }; },
    einsturz(x) {
      const m = Math.min(G, d > 1 ? 3 : 2), g = gapFor(1, d); let c = x + 5.2; ground(x, c); L.wave = { plate: x + 3.2, x0: c, x1: 0, v: 2.6 + d * .2 }; L.busy.push([x + 2.6, x + 3.8]); const gaps = [];
      for (let i = 0; i <= m; i++) { for (let k = 0; k < 3; k++) tile(c + k, c + k + 1, 'wave'); c += 3; if (i < m) { gaps.push([c, c + g, 1]); c += g; } }
      L.wave.x1 = c; ground(c, c + 2.8); return { x1: c + 2.8, gaps };
    },
    turm(x) { const n = clamp(d === 1 ? Math.min(G, 3) : d === 2 ? G : G + 1, 2, 4), h = +(1.27 * (n + 1)).toFixed(2); ground(x, x + 3.6); ground(x + 9, x + 12, h); ground(x + 12, x + 15.4); L.solids.push({ x0: x + 9, x1: x + 12, y0: -16, y1: h, kind: 'ground' }); return { x1: x + 15.4, gaps: [], tower: { a: x + 3.6, b: x + 9, h, n } }; },
    gitter(x) { // the gate stands right behind the gap: one carries while another one pulls
      const g = gapFor(1, d); let a = x + 4.4; if (d > 1) { gate(x + 4.6, x + 1.9, 3.7); a = x + 8.4; } const b = a + g; ground(x, a); ground(b, b + 4.6); gate(b + .42, b + 3.1, 3.7, 1); return { x1: b + 4.6, gaps: [[a, b, 1]] };
    },
    finale(x) { const n = G > 3 ? 2 : 1, g = gapFor(n, d), a = x + 4.4, b = a + g; ground(x, a); ground(b, b + 8.4); gate(b + .42, b + 3.3, 3.8, 1); if (G > 2) clock(b + 5, x + 1, a - 1.2, { per: G > 4 ? 1.15 : 1.45, aim: 1, t: .5 }); return { x1: b + 8.4, gaps: [[a, b, n]], end: b + 7.3 }; },
  };
  let x = 1; ground(-8, x); wall(-9, -8, 0, WALL_H, 'end');
  spec.rooms.forEach((key, i) => {
    if (!spec.warm && i === Math.min(2, spec.rooms.length - 1)) { // a rest with the bottle on a ledge: one hand as a step gets him up there
      ground(x, x + 7.4); L.oil = { x: x + 4.2, y: 3.05, room: i }; L.plats.push({ x0: x + 3, x1: x + 5.4, y: 3 }); L.busy.push([x + 2.6, x + 5.8]); x += 7.4;
    }
    const r = B[key](x); L.busy.push([x + .2, x + 1.6]);
    L.rooms.push({ key, i, x0: x, cp: x + .9, know: spec.know[i], ...r }); x = r.x1;
  });
  const f = L.rooms[L.rooms.length - 1]; L.door = f.end; L.busy.push([L.door - 1, L.door + 1.6]); L.end = x; wall(x, x + 1, 0, WALL_H, 'end');
  L.ground.sort((a, b) => a[0] - b[0]); L.ground.forEach(([a, b, y]) => { if (!y) L.solids.push({ x0: a, x1: b, y0: -16, y1: 0, kind: 'ground' }); });
  return L;
}
/* Which rooms come tonight: always one where a single hand knows the truth, never the same room twice, and no quick repeats. */
function pickRooms(n, G, recent = []) {
  const d = n <= 1 ? 1 : n <= 3 ? 2 : 3, count = n <= 1 ? 4 : 5, sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fresh = k => recent.indexOf(k); let pool = sh(POOL).sort((a, b) => fresh(a) - fresh(b)); // unseen (-1) first, then the longest ago
  const lie = pool.find(k => ROOMS[k].k); pool = [lie, ...pool.filter(k => k !== lie)].slice(0, count - 1); let mid = sh(pool);
  if (n <= 1) mid = ['abgrund', ...sh(mid.filter(k => k !== 'abgrund')).sort((a, b) => (ROOMS[b].k || 0) - (ROOMS[a].k || 0)).slice(0, count - 2)];
  return { d, rooms: [...mid, 'finale'] };
}
if (typeof module !== 'undefined') module.exports = { makeLevel, pickRooms, ROOMS };
