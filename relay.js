/* The detour for routers that block direct connections: messages travel through a free public message server (MQTT over a secure WebSocket).
   Only nicknames and positions travel here, and they are scrambled with the room code. This is a tiny client, just enough for that. */
const RELAYS = window.__relays || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
function relayBus(code, no = 0) {
  const enc = new TextEncoder(), dec = new TextDecoder(), subs = {}; let ws = null, ready = false, closed = false, buf = new Uint8Array(0), pid = 0, tries = 0;
  let k = 2166136261; for (const c of 'helping-hands' + code) k = Math.imul(k ^ c.charCodeAt(0), 16777619) >>> 0; const base = 'hhands/' + k.toString(36) + '/';
  const mix = (b, salt) => { let s = (k ^ Math.imul(salt + 1, 2654435761)) >>> 0 || 1; const o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; o[i] = b[i] ^ (s & 255); } return o; };
  const str = t => { const b = enc.encode(t); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (type, ...parts) => { let n = parts.reduce((a, p) => a + p.length, 0); const total = n, len = []; do { let d = n % 128; n = n >> 7; if (n) d |= 128; len.push(d); } while (n); const o = new Uint8Array(1 + len.length + total); o[0] = type; o.set(len, 1); let i = 1 + len.length; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
  const send = b => { if (ws && ws.readyState === 1) ws.send(b); };
  const subscribe = a => { pid = pid % 60000 + 1; send(packet(0x82, [pid >> 8, pid & 255], str(base + a), [0])); };
  const bus = {
    on(a, f) { subs[a] = f; if (ready) subscribe(a); },
    post(to, from, m) { const salt = Math.floor(Math.random() * 65536), body = enc.encode(JSON.stringify([from, m])); send(packet(0x30, str(base + to), [salt >> 8, salt & 255], mix(body, salt))); },
    close() { closed = true; clearInterval(beat); try { send(new Uint8Array([0xE0, 0])); ws.close(); } catch (e) { } },
  };
  const beat = setInterval(() => send(new Uint8Array([0xC0, 0])), 20000);
  function read(type, b) {
    if (type >> 4 !== 3) return; const n = b[0] << 8 | b[1], topic = dec.decode(b.subarray(2, 2 + n)), p = b.subarray(2 + n), f = subs[topic.slice(base.length)]; if (!f || p.length < 3) return;
    let d; try { d = JSON.parse(dec.decode(mix(p.subarray(2), p[0] << 8 | p[1]))); } catch (e) { return; } if (Array.isArray(d) && d[1] && typeof d[1].t === 'string') f(d[1], d[0]);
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
