/* Helping Hands network layer. One player's browser is the host and decides everything that is not the hero's or a hand's own movement.
   Two ways to connect, same calls for the game:
   - claude: everyone who has the claude.ai page open, through the page's `room`. Everybody hears everybody.
   - star:   everybody talks to the host over a "line". A line is PeerJS / WebRTC, or a relay if the router blocks that, or a BroadcastChannel in test mode.
   Players keep their id when the connection drops or the page is reloaded, and if the host is gone for good somebody else takes over. */
const NET = (() => {
  const h = {}, now = () => performance.now(), sleep = ms => new Promise(r => setTimeout(r, ms)), rid = () => Math.random().toString(36).slice(2, 8);
  const store = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { } } };
  const reloaded = (() => { try { return performance.getEntriesByType('navigation')[0].type === 'reload'; } catch (e) { return false; } })(); // a duplicated tab must not get the same id
  let me = reloaded && store.get('hh_uid') || 'u' + rid(); store.set('hh_uid', me);
  let host = false, gen = 0, code = '', mode = 'none', hostId = null, onLeave = () => { };
  const fire = (m, from) => { const f = h[m.t]; if (f) try { f(m, from); } catch (e) { console.error(e); } };
  const genCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
  const RELAY = new Set(['hs', 'hd', 'ev']), SILENT = 6500; // a line without a sign of life for this long is dead

  /* ================= claude room =================
     Only presence is used, because everyone may set it and the platform sends it again after a hiccup.
     Moving things are one field that is simply overwritten. Everything else is a numbered outbox that stays in the presence until everybody here has confirmed it. */
  const claudeRoom = (async () => { try { return window.claude && window.claude.use ? await window.claude.use('room') : null; } catch (e) { return null; } })();
  let R = null, okT = 0, down = false; const box = { q: [], n: Math.floor((Date.now() - 1.75e12) / 20), ack: {}, seen: {} }, known = new Map(); // numbers go on rising after a reload
  const others = () => { const u = new Map(); for (const p of R ? R.peers() : []) { const s = p.presence; if (p.sameTab || p.kind === 'agent' || !s || s.v !== 2 || s.u === me) continue; const o = u.get(s.u); if (!o || o.updatedAt < p.updatedAt) u.set(s.u, p); } return u; };
  function flush() {
    const O = others(), t = now(); while (box.q.length && (t - box.q[0].t > 40000 || O.size && [...known.keys()].every(u => O.has(u)) && [...O.values()].every(p => ((p.presence.a || {})[me] || 0) >= box.q[0].i) || !O.size && t - box.q[0].t > 8000)) box.q.shift();
    const out = []; let size = 0; for (const { i, to, m } of box.q) { const e = { i, to, m }; size += JSON.stringify(e).length * 1.15; if (out.length && size > 2600) break; out.push(e); }
    R.presence({ v: 2, u: me, h: host ? gen + 1 : 0, b: box.q.length ? box.q[0].i : box.n + 1, o: out, a: box.ack }).catch(e => console.warn('room', e && e.code));
  }
  function push(to, m) { box.q.push({ i: ++box.n, to, m, t: now() }); flush(); }
  function hear(p) {
    const s = p.presence; if (p.sameTab || p.kind === 'agent' || !s || s.v !== 2 || !s.u || s.u === me) return; const id = s.u; let dirty = false;
    if (s.h) {
      if (host && (s.h > gen + 1 || s.h === gen + 1 && id < me)) { host = false; gen = s.h - 1; hostId = id; dirty = true; setTimeout(() => fire({ t: '_net', ok: true }), 0); } // two hosts after a broken connection: the newer one stays
      else if (!host && (hostId == null || s.h > gen + 1)) { const first = hostId == null; hostId = id; gen = s.h - 1; if (!first) setTimeout(() => fire({ t: '_net', ok: true }), 0); }
    }
    if (box.ack[id] == null) { box.ack[id] = (s.b || 1) - 1; dirty = true; }
    for (const e of s.o || []) if (e.i > box.ack[id]) { box.ack[id] = e.i; dirty = true; if (e.to === '*' || e.to === me || (e.to === 'host' && host)) fire(e.m, id); }
    if (s.s && box.seen[p.peer] !== s.s) { box.seen[p.peer] = s.s; fire(s.s, id); }
    if (dirty || box.q.length) flush();
  }
  function watchRoom() { // a short gap is normal, only a longer one counts
    if (!R) return; const t = now(), up = R.connected(); if (up) okT = t; if (!up && t - okT > 2500 && !down) { down = true; fire({ t: '_net', ok: false }); } if (up && down) { down = false; for (const u of known.keys()) known.set(u, t); fire({ t: '_net', ok: true }); } if (!up) return;
    const O = others(); for (const u of O.keys()) known.set(u, t);
    for (const [u, last] of known) if (t - last > 4500) { known.delete(u); if (host) onLeave(u); else if (u === hostId) fire({ t: '_hostgone' }); }
    if (box.q.length) flush();
  }
  async function enter(c) {
    const root = await Promise.race([claudeRoom, sleep(9000).then(() => null)]); if (!root) return false;
    R = await root.join('hh-' + c.toLowerCase()); mode = 'claude'; okT = now(); known.clear();
    R.onPeers(ch => ch.peers.forEach(hear), async e => { if (!e || e.code !== 'upstream_error') return fire({ t: '_lost' }); R = null; try { await sleep(800); await enter(c); fire({ t: '_net', ok: true }); } catch (x) { fire({ t: '_lost' }); } });
    flush(); return true;
  }
  /* rooms that are open right now, so that nobody has to type a code */
  async function offer(info) { const root = await claudeRoom; if (root && mode === 'claude') root.presence({ hh: host && info ? { c: code, ...info } : null }).catch(() => { }); }
  async function openRooms() { const root = await Promise.race([claudeRoom, sleep(300).then(() => null)]); return root ? root.peers().filter(p => !p.sameTab && p.kind !== 'agent' && p.presence && p.presence.hh && /^[A-Z]{4}$/.test(p.presence.hh.c)).map(p => p.presence.hh) : []; }

  /* ================= star ================= */
  const lines = new Map(), doors = [], pend = []; let line = null, busy = false; // host: player id -> line; guest: the line to the host
  const mkLine = (send, close, slow) => { const sent = {}, l = { u: null, last: now(), dead: false, slow, send(m) { if (l.dead) return; if (slow && (m.t === 'hs' || m.t === 'hd')) { const k = m.t + (m.id || ''), t = now(); if (t - (sent[k] || 0) < 60) return; sent[k] = t; } try { send(m); } catch (e) { } }, close() { if (!l.dead) { l.dead = true; try { close(); } catch (e) { } } } }; return l; };
  function drop(l) { if (l.u && lines.get(l.u) === l) { lines.delete(l.u); l.close(); onLeave(l.u); } else l.close(); }
  function hostHear(l, m) {
    l.last = now(); if (m.t === '_hi') { if (l.u && l.u !== m.u) lines.delete(l.u); const old = lines.get(m.u); if (old && old !== l) old.close(); l.u = m.u; lines.set(m.u, l); l.send({ t: '_ok', u: me, g: gen }); return; }
    if (!l.u || lines.get(l.u) !== l || m.t === '_p') return; if (m.t === '_bye') return drop(l);
    if (RELAY.has(m.t)) for (const [u, o] of lines) if (u !== l.u) o.send(m); fire(m, l.u);
  }
  /* a bus carries messages by address: a BroadcastChannel between windows, or a relay on the net */
  const bcBus = async c => { const b = new BroadcastChannel('hh-' + c), subs = {}; b.onmessage = e => { const f = subs[e.data.to]; if (f) f(e.data.m, e.data.from); }; return { post: (to, from, m) => { if (window.__cut) return; b.postMessage({ to, from, m }); }, on: (a, f) => { subs[a] = f; }, close: () => b.close() }; };
  const openBus = (c, i) => mode === 'local' ? bcBus(c) : relayBus(c, i), DIRECT = () => window.__peerOpt || { debug: 0, config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };
  const pid = g => 'helpinghands-' + code.toLowerCase() + (g ? '-' + g : '');
  function openHost() { // resolves as soon as friends can come in one way
    const bus_ = i => openBus(code, i).then(bus => { const L = new Map(); doors.push(() => bus.close()); bus.on('host', (m, from) => { let l = L.get(from); if (!l || l.dead) { if (m.t !== '_hi') return; l = mkLine(x => bus.post(from, 'host', x), () => L.delete(from), mode === 'peer'); L.set(from, l); } hostHear(l, m); }); });
    if (mode === 'local') return bus_(0); const viaRelay = Promise.any(RELAYS.map((_, i) => bus_(i)));
    const viaPeer = new Promise((ok, no) => { if (typeof Peer === 'undefined') return no('Online geht hier nicht'); const p = new Peer(pid(gen), DIRECT()); let up = false; doors.push(() => p.destroy());
      p.on('open', () => { up = true; ok(); }); p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (e) { } }, 1500); }); p.on('error', e => { if (!up) no(e.type || String(e)); });
      p.on('connection', c => { let l = null; c.on('open', () => { l = mkLine(m => c.send(m), () => c.close()); }); c.on('data', m => { if (l) hostHear(l, m); }); c.on('close', () => l && drop(l)); c.on('error', () => l && drop(l)); }); });
    return viaPeer.catch(e => e === 'unavailable-id' ? Promise.reject(e) : viaRelay.catch(() => Promise.reject(e)));
  }
  function shut() { doors.splice(0).forEach(f => { try { f(); } catch (e) { } }); lines.clear(); if (line) { line.close(); line = null; } }
  /* guest: one try to reach the host */
  function greet(mk, ms) {
    return new Promise((ok, no) => { let l = null, done = false; const end = (f, v) => { if (!done) { done = true; clearTimeout(tm); f(v); } }, tm = setTimeout(() => { if (l) l.close(); end(no, 'timeout'); }, ms);
      mk(x => { l = x; if (done) return l.close(); l.send({ t: '_hi', u: me }); }, m => { if (!l) return; l.last = now(); if (m.t === '_ok') { hostId = m.u; gen = m.g; if (line && line !== l) line.close(); line = l; end(ok, true); } else if (m.t === '_p') return; else if (m.t === '_bye') { if (line === l) lineLost(); } else if (line === l) fire(m, hostId); }, e => { end(no, e); if (line === l && l) lineLost(); }); });
  }
  const viaBus = (ms, i = 0) => greet((up, data, fail) => { const a = 'a' + rid(); openBus(code, i).then(bus => { bus.on(a, data); up(mkLine(m => bus.post('host', a, m), () => bus.close(), mode === 'peer')); }).catch(() => fail('none')); }, ms);
  const viaRelays = async () => { for (let i = 0; i < RELAYS.length; i++) try { return await viaBus(4500, i); } catch (e) { } throw 'none'; };
  const viaPeer = (g, ms) => greet((up, data, fail) => { if (typeof Peer === 'undefined') return fail('none'); const p = new Peer(DIRECT());
    p.on('open', () => { const c = p.connect(pid(g), { reliable: true, serialization: 'json' }); c.on('open', () => up(mkLine(m => c.send(m), () => p.destroy()))); c.on('data', data); c.on('close', () => fail('closed')); c.on('error', () => fail('closed')); }); p.on('error', e => { fail(e.type === 'peer-unavailable' ? 'none' : e.type || 'error'); if (e.type !== 'network' && e.type !== 'disconnected') p.destroy(); }); }, ms);
  async function dial(g) { if (mode === 'local') return viaBus(1500); 
    const direct = viaPeer(g, 11000); let e1 = null; direct.catch(e => { e1 = e; }); // the detour starts when the direct way has failed or takes too long
    try { return await Promise.any([direct, (async () => { for (let i = 0; i < 40 && !e1; i++) await sleep(100); if (line) return true; return viaRelays(); })()]); } catch (e) { throw e1 === 'none' ? 'none' : 'timeout'; } }
  async function lineLost() { // try the same host for a while before anybody else takes over
    if (busy || !line) return; busy = true; line.close(); line = null; fire({ t: '_net', ok: false }); const t0 = now();
    while (now() - t0 < 9000 && !host) { try { await dial(gen); busy = false; back(); return; } catch (e) { await sleep(500); } } busy = false; if (!host) fire({ t: '_hostgone' });
  }
  function back() { fire({ t: '_net', ok: true }); pend.splice(0).forEach(m => line && line.send(m)); }
  const rawAll = m => { if (host) for (const l of lines.values()) l.send(m); else if (line) line.send(m); else if (m.t !== 'hd' && m.t !== 'hs') pend.push(m); };
  function beat() {
    if (mode === 'claude') return watchRoom(); if (mode !== 'peer' && mode !== 'local') return; const t = now();
    if (host) for (const l of [...lines.values()]) { if (t - l.last > SILENT) drop(l); else l.send({ t: '_p' }); } else if (line) { if (t - line.last > SILENT) lineLost(); else line.send({ t: '_p' }); }
  }
  setInterval(beat, 700);
  addEventListener('pagehide', () => { if (mode !== 'claude' && mode !== 'none') { if (host) for (const l of lines.values()) l.send({ t: '_bye' }); else if (line) line.send({ t: '_bye' }); } });

  const api = {
    on: (t, f) => h[t] = f, onLeave: f => onLeave = f, offer, openRooms, beat,
    get me() { return me; }, get isHost() { return host; }, get code() { return code; }, get mode() { return mode; }, get slow() { return !!(line && line.slow); }, get hostId() { return host ? me : hostId; },
    /* no sign of life for a moment: probably just reloaded */
    stale(id) { if (id === me) return false; if (mode === 'claude') return !others().has(id); const l = lines.get(id); return !l || now() - l.last > 2600; },
    hasClaudeRoom: () => claudeRoom.then(r => !!r),
    /* the host recognised somebody who comes back from a new page: take the old id again */
    setMe(v) { me = v; store.set('hh_uid', v); if (mode === 'claude') flush(); else if (line) line.send({ t: '_hi', u: v }); },
    /* to everyone else, arrives once and in order */
    broadcast(m) { if (mode === 'claude') push('*', m); else rawAll(m); },
    /* where something is right now; only the newest counts */
    state(m) { if (mode === 'claude') { if (R) R.presence({ s: m }).catch(() => { }); } else rawAll(m); },
    sendTo(id, m) { if (id === me) fire(m, me); else if (mode === 'claude') push(id, m); else { const l = lines.get(id); if (l) l.send(m); } },
    toHost(m) { if (host) fire(m, me); else if (mode === 'claude') push('host', m); else rawAll(m); },
    alone() { host = true; mode = 'alone'; code = ''; me = 'S0'; },
    async create(local, cb, err) {
      host = true; gen = 0; code = genCode(); hostId = me;
      if (!local) { try { if (await enter(code)) return cb(code); } catch (e) { mode = 'none'; host = false; return err(e.code === 'not_permitted' || e.code === 'not_granted' ? 'Du darfst hier keinen Raum öffnen' : 'Verbindung klappt gerade nicht, probier es gleich nochmal'); } }
      mode = local ? 'local' : 'peer';
      for (let i = 0; ; i++) { try { await openHost(); return cb(code); } catch (e) { shut(); if (e === 'unavailable-id' && i < 5) { code = genCode(); continue; } mode = 'none'; host = false; return err('Verbindung klappt gerade nicht, probier es gleich nochmal'); } }
    },
    async join(local, c, cb, err) {
      host = false; gen = 0; hostId = null; code = c.toUpperCase().trim();
      if (!local) try {
        if (await enter(code)) { for (let i = 0; i < 70 && !hostId; i++) await sleep(100); if (hostId) return cb(me); R.leave(); R = null; mode = 'none'; return err('Diesen Raum gibt es gerade nicht. Stimmt der Code?'); }
      } catch (e) { mode = 'none'; return err('Verbindung klappt gerade nicht, probier es gleich nochmal'); }
      mode = local ? 'local' : 'peer'; let last = 'none';
      for (const g of local ? [0] : [0, 1, 2]) { try { await dial(g); return cb(me); } catch (e) { last = e; if (e !== 'none') break; } }
      mode = 'none'; err(last === 'none' || local ? 'Diesen Raum gibt es gerade nicht. Stimmt der Code?' : 'Keine Verbindung zum Raum. Probier es nochmal.');
    },
    /* the host is gone: wait whether somebody else has taken over ... */
    async follow(ms) {
      const t0 = now(), g0 = gen; while (now() - t0 < ms) {
        if (mode === 'claude') { if (gen > g0 && others().has(hostId)) { fire({ t: '_net', ok: true }); return true; } await sleep(200); }
        else { try { await dial(g0 + 1); back(); return true; } catch (e) { await sleep(600); } }
      } return false;
    },
    /* ... or do it myself */
    async promote() { gen++; host = true; hostId = me; if (mode === 'claude') { flush(); return; } pend.length = 0; shut(); try { await openHost(); } catch (e) { fire({ t: '_lost' }); } },
  };
  return api;
})();
