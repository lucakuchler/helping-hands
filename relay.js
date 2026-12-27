/* The detour for routers that block direct connections: messages travel through a free public message server (MQTT over a secure WebSocket).
   Anybody can listen in on such a server, so everything is encrypted end to end: host and guest swap fresh public keys (ECDH P-256),
   every message is sealed with AES-GCM, and the address of the room is a slow hash of its code. Without encryption there is no detour. */
const RELAYS = window.__relays || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
async function relayBus(code, no = 0) {
  const C = window.crypto && crypto.subtle; if (!C) throw 'none';
  const enc = new TextEncoder(), dec = new TextDecoder(), subs = {}, EC = { name: 'ECDH', namedCurve: 'P-256' }; let ws = null, ready = false, closed = false, buf = new Uint8Array(0), pid = 0, tries = 0;
  const secret = new Uint8Array(await C.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('helping-hands'), iterations: 150000 }, await C.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']), 256));
  const base = 'hhands/' + [...secret.subarray(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('') + '/', salt = secret.subarray(12);
  const mine = await C.generateKey(EC, false, ['deriveBits']), pub = new Uint8Array(await C.exportKey('raw', mine.publicKey));
  const keyWith = async raw => {
    const s = await C.deriveBits({ name: 'ECDH', public: await C.importKey('raw', raw, EC, false, []) }, mine.privateKey, 256);
    return C.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode('hh') }, await C.importKey('raw', s, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  };

  /* ---- MQTT, just enough of it ---- */
  const str = t => { const b = enc.encode(t); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (type, ...parts) => { let n = parts.reduce((a, p) => a + p.length, 0); const total = n, len = []; do { let d = n % 128; n = n >> 7; if (n) d |= 128; len.push(d); } while (n); const o = new Uint8Array(1 + len.length + total); o[0] = type; o.set(len, 1); let i = 1 + len.length; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
  const send = b => { if (ws && ws.readyState === 1) ws.send(b); };
  const subscribe = a => { pid = pid % 60000 + 1; send(packet(0x82, [pid >> 8, pid & 255], str(base + a), [0])); };

  /* ---- sealed envelopes: [0, sender, public key] to say hello, [1, sender, iv, ciphertext] for everything else ---- */
  const peers = new Map(), knocks = new Map(); let out = Promise.resolve(), inn = Promise.resolve();
  const envelope = (to, from, kind, ...parts) => { const f = enc.encode(from); return packet(0x30, str(base + to), [kind, f.length], f, ...parts); };
  const seal = async (key, to, from, m) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return envelope(to, from, 1, iv, new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(from + '>' + to) }, key, enc.encode(JSON.stringify(m))))); };
  function meet(id, raw, self) { const p = { raw: raw.join(), key: keyWith(raw), bye: null }; peers.set(id, p); p.key.then(async k => { p.bye = await seal(k, id, self, { t: '_bye' }); }).catch(() => peers.delete(id)); }
  const bus = {
    on(a, f) { subs[a] = f; if (ready) subscribe(a); },
    post(to, from, m) {
      const p = peers.get(to); if (p) { if (m.t === '_bye' && p.bye) return send(p.bye); out = out.then(async () => send(await seal(await p.key, to, from, m))).catch(() => { }); return; } // a closing page has no time left to encrypt
      if (knocks.has(to)) return knocks.get(to).wait.push(m); const hello = envelope(to, from, 0, pub), k = { wait: [m], from }; k.iv = setInterval(() => send(hello), 600); knocks.set(to, k); send(hello);
    },
    close() { closed = true; clearInterval(beat); for (const k of knocks.values()) clearInterval(k.iv); try { send(new Uint8Array([0xE0, 0])); ws.close(); } catch (e) { } },
  };
  const beat = setInterval(() => send(new Uint8Array([0xC0, 0])), 20000);
  function read(type, b) {
    if (type >> 4 !== 3) return; const n = b[0] << 8 | b[1], to = dec.decode(b.subarray(2, 2 + n)).slice(base.length), p = b.subarray(2 + n), f = subs[to]; if (!f || p.length < 3) return;
    const kind = p[0], from = dec.decode(p.subarray(2, 2 + p[1])), rest = p.slice(2 + p[1]), known = peers.get(from);
    if (kind === 0) {
      if (rest.length !== 65) return; const k = knocks.get(from);
      if (to === 'host') { if (!known && peers.size < 100) meet(from, rest, to); if ((peers.get(from) || {}).raw === rest.join()) send(envelope(from, to, 0, pub)); }
      else if (k && !known) { meet(from, rest, to); clearInterval(k.iv); knocks.delete(from); k.wait.forEach(m => bus.post(from, k.from, m)); }
    } else if (kind === 1 && known) inn = inn.then(async () => {
      let m; try { m = JSON.parse(dec.decode(await C.decrypt({ name: 'AES-GCM', iv: rest.subarray(0, 12), additionalData: enc.encode(from + '>' + to) }, await known.key, rest.subarray(12)))); } catch (e) { return; }
      if (m && typeof m.t === 'string' && !closed) try { f(m, from); } catch (e) { setTimeout(() => { throw e; }); }
    });
  }
  function feed(chunk) {
    const j = new Uint8Array(buf.length + chunk.length); j.set(buf); j.set(chunk, buf.length); buf = j;
    for (;;) { if (buf.length < 2) return; let n = 0, m = 1, i = 1, d; do { if (i >= buf.length) return; d = buf[i++]; n += (d & 127) * m; m *= 128; } while (d & 128); if (buf.length < i + n) return; const type = buf[0], body = buf.slice(i, i + n); buf = buf.slice(i + n); if (type >> 4 === 2) up(body[1] === 0); else read(type, body); }
  }
  let up = () => { };
  return new Promise((ok, no_) => {
    const open = () => {
      try { ws = new WebSocket(RELAYS[no], 'mqtt'); } catch (e) { return no_('none'); } ws.binaryType = 'arraybuffer'; buf = new Uint8Array(0);
      ws.onopen = () => ws.send(packet(0x10, str('MQTT'), [4, 2, 0, 45], str('hh' + Math.random().toString(36).slice(2, 14))));
      ws.onmessage = e => feed(new Uint8Array(e.data)); up = good => { if (!good) return no_('none'); ready = true; tries = 0; Object.keys(subs).forEach(subscribe); ok(bus); };
      ws.onclose = () => { const was = ready; ready = false; if (closed) return; if (!was && !tries) no_('none'); if (tries++ < 30) setTimeout(() => { if (!closed) open(); }, 2500); };
    };
    open(); setTimeout(() => no_('none'), 6000);
  });
}
