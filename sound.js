/* All sound is made on the spot: effects, a music box waltz, and mumbled voices for the speech bubbles. M = mute. */
const SND = { ac: null, on: true, master: null, mus: null, next: 0, step: 0, tempo: 1, playing: false };
function sndInit() { if (SND.ac) { if (SND.ac.state === 'suspended') SND.ac.resume(); return; } try { const A = SND.ac = new (window.AudioContext || window.webkitAudioContext)(); SND.master = A.createGain(); SND.master.gain.value = SND.on ? .9 : 0; SND.master.connect(A.destination); SND.mus = A.createGain(); SND.mus.gain.value = .5; SND.mus.connect(SND.master); } catch (e) { SND.ac = null; } }
addEventListener('pointerdown', sndInit); addEventListener('keydown', sndInit);
function mute() { SND.on = !SND.on; if (SND.master) SND.master.gain.value = SND.on ? .9 : 0; return SND.on; }
function note(f, t, d, type, v, o = {}) {
  const A = SND.ac; if (!A || !SND.on) return; const s = A.createOscillator(), g = A.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + d);
  if (o.vib) { const l = A.createOscillator(), q = A.createGain(); l.frequency.value = 7; q.gain.value = f * .03; l.connect(q); q.connect(s.frequency); l.start(t); l.stop(t + d); }
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .006)); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(g); g.connect(o.bus || SND.master); s.start(t); s.stop(t + d + .03);
}
let NOISE = null;
function hiss(t, d, v, f0, f1, type = 'bandpass') { const A = SND.ac; if (!A || !SND.on) return; if (!NOISE) { NOISE = A.createBuffer(1, A.sampleRate, A.sampleRate); const q = NOISE.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; } const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = NOISE; s.loop = true; b.type = type; b.Q.value = .9; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b); b.connect(g); g.connect(SND.master); s.start(t); s.stop(t + d + .02); }
const FX = {
  jump: t => note(300, t, .16, 'triangle', .11, { to: 640 }), land: t => { note(170, t, .1, 'sine', .22, { to: 90 }); hiss(t, .06, .06, 900, 300); }, step: t => hiss(t, .03, .02, 500, 300),
  fall: t => note(1150, t, .85, 'sine', .13, { to: 170, vib: 1 }), save: t => [523, 659, 784, 1047].forEach((f, i) => note(f, t + i * .07, .22, 'triangle', .13)),
  slip: t => { for (let i = 0; i < 4; i++) note(210 + i * 26, t + i * .08, .07, 'sawtooth', .05); }, slap: t => { hiss(t, .1, .5, 2600, 700); note(240, t, .09, 'square', .08, { to: 90 }); }, whiff: t => hiss(t, .16, .1, 500, 1500),
  cuckoo: t => { note(784, t, .16, 'sine', .13); note(622, t + .19, .24, 'sine', .13); }, block: t => { note(420, t, .06, 'square', .06, { to: 190 }); hiss(t, .05, .2, 1800, 900); }, hit: t => { note(200, t, .24, 'sawtooth', .13, { to: 70 }); hiss(t, .1, .3, 1200, 300); },
  gate: t => { for (let i = 0; i < 3; i++) hiss(t + i * .06, .04, .12, 2400, 1700); }, slam: t => { note(95, t, .3, 'square', .16, { to: 45 }); hiss(t, .2, .4, 1500, 200); }, crack: t => { hiss(t, .22, .35, 1400, 240); note(130, t, .16, 'triangle', .14, { to: 60 }); },
  rumble: t => hiss(t, 1.5, .5, 130, 60, 'lowpass'), lamp: t => [784, 988, 1319].forEach((f, i) => note(f, t + i * .09, .5, 'sine', .1)), door: t => [659, 784, 988, 1319].forEach((f, i) => note(f, t + i * .08, .35, 'triangle', .12)), punch: t => { note(520, t, .1, 'square', .08, { to: 130 }); hiss(t + .02, .16, .55, 700, 160); note(90, t + .03, .25, 'sine', .3, { to: 45 }); },
  meow: t => { note(520, t, .22, 'sawtooth', .07, { to: 880 }); note(880, t + .2, .4, 'sawtooth', .08, { to: 330, vib: 1 }); }, purr: t => { for (let i = 0; i < 5; i++) hiss(t + i * .055, .04, .07, 160, 110, 'lowpass'); },
  flash: t => { hiss(t, .5, .25, 700, 4200); note(880, t, .5, 'sine', .12, { to: 1760 }); }, drink: t => [330, 392, 330, 494].forEach((f, i) => note(f, t + i * .1, .1, 'sine', .14, { to: f * 1.3 })), poison: t => note(330, t, .8, 'sawtooth', .08, { to: 90, vib: 1 }),
  win: t => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => note(f, t + i * .12, .4, 'triangle', .15)), lose: t => [392, 370, 349, 294].forEach((f, i) => note(f, t + i * .24, .42, 'triangle', .15, { vib: i === 3 })), click: t => note(660, t, .05, 'triangle', .08), warn: t => note(190, t, .2, 'sawtooth', .05, { to: 240 }),
};
function sfx(k) { if (!SND.ac || !FX[k]) return; try { FX[k](SND.ac.currentTime + .005); } catch (e) { } }
/* mumble: a few vowels in the speaker's own pitch, one per syllable */
function babble(text, pitch) { if (!SND.ac) return; const n = clamp(Math.round(text.length / 3), 2, 7), t = SND.ac.currentTime; for (let i = 0; i < n; i++) { const f = pitch * (1 + .22 * Math.sin(i * 2.3 + text.length)) * (text.endsWith('?') && i === n - 1 ? 1.35 : 1); note(f, t + i * .085, .085, 'square', .035, { to: f * (i % 2 ? .86 : 1.14) }); note(f * 2.02, t + i * .085, .07, 'sine', .03); } }
/* music: a slow waltz on a music box over a plucked bass; quicker when things fall down */
const WALTZ = (() => { const N = m => 440 * 2 ** ((m - 69) / 12), ch = [[45, 57, 60, 64], [45, 57, 60, 64], [38, 57, 62, 65], [38, 57, 62, 65], [40, 56, 59, 64], [40, 56, 59, 62], [45, 57, 60, 64], [40, 56, 59, 64], [41, 57, 60, 65], [41, 57, 60, 65], [43, 55, 59, 65], [36, 55, 60, 64], [38, 57, 62, 65], [40, 56, 59, 64], [45, 57, 60, 64], [45, 57, 60, 64]],
  mel = [76, 0, 72, 0, 0, 69, 77, 0, 74, 0, 0, 69, 76, 0, 71, 0, 68, 0, 72, 0, 0, 0, 0, 0, 77, 0, 72, 0, 0, 69, 74, 0, 71, 72, 0, 0, 74, 0, 77, 76, 0, 71, 69, 0, 0, 0, 0, 0]; return { N, ch, mel }; })();
function musicTick() {
  const A = SND.ac; if (!A || !SND.playing) { SND.next = 0; return; } if (SND.next < A.currentTime - .5) SND.next = A.currentTime + .1;
  while (SND.next < A.currentTime + .25) { const s = SND.step++, bar = Math.floor(s / 3) % 16, b = s % 3, c = WALTZ.ch[bar], t = SND.next, o = { bus: SND.mus }; if (!b) note(WALTZ.N(c[0]), t, .5, 'triangle', .22, o); else for (const m of c.slice(1)) note(WALTZ.N(m), t, .16, 'triangle', .045, o); const m = WALTZ.mel[s % 48]; if (m) { note(WALTZ.N(m + 12), t, .9, 'sine', .075, o); note(WALTZ.N(m + 24), t, .4, 'sine', .022, o); } SND.next += .36 / SND.tempo; }
}
