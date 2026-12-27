/* ===== Helping Hands: the evening =====
   Room, dealing the roles, people dropping out and coming back, guessing, results. The host's browser decides. */
const here = () => S.players.filter(p => !p.gone), crewIds = () => [L().heroId, ...L().gods], crewHere = () => crewIds().filter(id => P(id) && !P(id).gone);
const cleanName = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Gast', sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const publicPlayers = () => S.players.map(({ id, name, score, heroN, host, gone }) => ({ id, name, score, heroN, host: !!host, gone: gone ? 1 : 0 }));
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1];

/* ================= ROOM ================= */
function lobbyRender() {
  show('lobby'); $$('hud').style.display = 'none'; $$('lobbyCode').textContent = NET.code; onHold([]);
  $$('lobbyList').innerHTML = S.players.map(p => `<li class="${p.gone ? 'gone' : ''}">${esc(p.name)}${p.id === me() ? ' <b>(du)</b>' : ''}${p.gone ? ' · weg' : p.host ? ' · Gastgeber' : ''} <span class="pts">${p.score | 0} P</span>${NET.isHost && p.gone ? `<button type="button" class="kick" data-id="${p.id}" aria-label="Aus der Liste nehmen">✕</button>` : ''}</li>`).join('');
  $$('lobbyList').querySelectorAll('.kick').forEach(b => b.onclick = () => { S.players = S.players.filter(p => p.id !== b.dataset.id); pushLobby(); });
  $$('hostBox').style.display = NET.isHost ? '' : 'none'; $$('guestWait').style.display = NET.isHost ? 'none' : ''; $$('guestWait').textContent = 'Warte, bis der Gastgeber startet …';
  $$('target').value = S.settings.target; $$('oilSel').value = S.settings.oil; $$('warmChk').checked = !S.warmDone && S.settings.warm; $$('warmRow').style.display = S.lvlN ? 'none' : '';
  const n = here().length, ok = n >= MIN_PLAYERS; $$('startBtn').disabled = !ok; $$('startBtn').textContent = ok ? `Los geht's (${n} Spieler)` : `Noch ${MIN_PLAYERS - n} Spieler nötig`;
  $$('lobbyNote').textContent = S.note || ''; $$('lobbyHow').textContent = NET.mode === 'claude' ? 'Deine Freunde öffnen dieselbe Seite. Dort steht dein Raum schon in der Liste.' : NET.mode === 'local' ? 'Öffne die Seite in weiteren Fenstern, setz dort auch den Testmodus-Haken und gib den Code ein.' : 'Schick den Link an deine Freunde. Der Code steckt schon drin.';
  $$('copyBtn').style.display = NET.mode === 'peer' ? '' : 'none';
}
function pushLobby() { if (!NET.isHost) return; NET.broadcast({ t: 'lobby', players: publicPlayers(), settings: S.settings, note: S.note || '', n: S.lvlN || 0, warmDone: S.warmDone ? 1 : 0 }); NET.offer({ n: (P(me()) || {}).name, k: here().length }); lobbyRender(); }
function toLobby(note) { clearTimeout(S.holdT); S.phase = 'lobby'; S.lvl = null; HS = null; S.note = note || ''; clearLevel(); pushLobby(); }
NET.on('lobby', m => { S.players = m.players; S.settings = m.settings; S.note = m.note; S.lvlN = m.n; S.warmDone = !!m.warmDone; S.phase = 'lobby'; S.lvl = null; clearLevel(); lobbyRender(); });

/* ================= COMING, GOING, COMING BACK ================= */
const sayHello = () => NET.toHost({ t: 'hello', name: S.myName, key: L() ? L().key : 0, ph: S.phase });
NET.on('hello', (m, from) => {
  if (!NET.isHost) return; const name = cleanName(m.name); let p = P(from);
  if (!p) { // a new page of somebody who was here before gets his old place and points back
    const old = S.players.find(q => !q.host && sameName(q.name, name) && (q.gone || NET.stale(q.id))); if (old) return NET.sendTo(from, { t: 'you', id: old.id });
    if (here().length >= 6) return NET.sendTo(from, { t: 'full' });
    let nm = name, i = 2; while (S.players.some(q => sameName(q.name, nm))) nm = name.slice(0, 14) + ' ' + i++; p = { id: from, name: nm, score: 0, heroN: 0 }; S.players.push(p);
  }
  const was = p.gone; p.gone = 0; if (S.phase === 'lobby') return pushLobby();
  if (!L() || !crewIds().includes(from)) return NET.sendTo(from, { t: 'wait' }); resync(from, m); if (was || S.held) hold();
});
NET.on('you', m => { NET.setMe(m.id); sayHello(); });
NET.on('full', () => { show('menu'); S.phase = 'menu'; fail('Der Raum ist voll. Es passen 6 Spieler rein.'); });
NET.on('wait', () => { S.phase = 'wait'; S.lvl = null; clearLevel(); show('lobby'); $$('lobbyCode').textContent = NET.code; $$('hostBox').style.display = 'none'; $$('guestWait').style.display = ''; $$('guestWait').textContent = 'Es läuft gerade ein Level. Danach bist du dabei.'; });
/* everything somebody has missed, in order; key and ph say what he still has */
function resync(id, m) {
  const has = m.key === HS.key; if (!has) NET.sendTo(id, { ...HS.msgs[id], players: publicPlayers() });
  if (HS.went && (!has || m.ph === 'role')) NET.sendTo(id, { t: 'go' });
  if (HS.went && S.phase === 'play') NET.sendTo(id, { t: 'resume', re: has ? 0 : 1, cp: hero.cp, d: hero.d, oil: hero.oil ? 1 : 0, b: Math.round(hero.burn), gone: LV.tiles.filter(t => t.kind === 'rot' && t.gone).map(t => t.i), used: LV.doors.filter(d => d.used).map(d => d.i) });
  if (S.phase === 'vote' && !(has && m.ph === 'vote')) NET.sendTo(id, { t: 'vote', opts: HS.opts, sec: Math.max(8, Math.round((HS.voteEnd - Date.now()) / 1000)) });
  if (S.phase === 'warmend' && m.ph !== 'warmend') NET.sendTo(id, { t: 'warmend' }); if (S.phase === 'results' && !(has && m.ph === 'results')) NET.sendTo(id, { ...HS.res, clips: has ? HS.res.clips : [] });
}
NET.on('resume', m => { if (!L() || !LV) return; m.gone.forEach(i => { const t = LV.tiles[i]; if (t) { t.gone = 1; t.y = 2000; } }); m.used.forEach(i => { if (LV.doors[i]) LV.doors[i].used = true; }); if (amHero() && !m.re) return; hero.cp = m.cp; hero.d = m.d; hero.oil = !!m.oil; hero.burn = m.b; if (amHero()) { respawn(); hero.frz = 0; } else { hero.x = hero.dispX = LV.rooms[m.cp].cp; } refreshHud(); });
NET.onLeave(id => {
  const p = P(id); if (!p || p.gone) return; p.gone = 1; if (S.phase === 'lobby') return pushLobby(); if (!L() || !crewIds().includes(id)) return;
  if (S.phase === 'vote') return countVotes(); if (S.phase === 'role' || S.phase === 'play' && !L().over) hold();
});
/* somebody of the crew is missing: the level stands still until he is back */
function hold() {
  const names = crewIds().filter(id => !P(id) || P(id).gone).map(id => P(id) ? P(id).name : '?'); clearTimeout(S.holdT); NET.broadcast({ t: 'hold', names }); onHold(names);
  if (names.length) S.holdT = setTimeout(() => toLobby(`${andList(names)} ${names.length > 1 ? 'sind' : 'ist'} nicht zurückgekommen. Die Punkte sind gespeichert.`), 60000); else if (S.phase === 'role') countReady();
}
function onHold(names) { S.held = names.length > 0; $$('hold').classList.toggle('on', S.held); if (S.held) { $$('holdText').innerHTML = `<b>${esc(andList(names))} ${names.length > 1 ? 'sind' : 'ist'} weg.</b> Das Level wartet. ${esc(andList(names))} ${names.length > 1 ? 'müssen' : 'muss'} nur die Seite neu öffnen und mit demselben Namen beitreten, dann geht es hier weiter.`; $$('holdBtn').style.display = NET.isHost ? '' : 'none'; } }
NET.on('hold', m => { if (L()) onHold(m.names); });
$$('holdBtn').onclick = () => toLobby('Es geht ohne die Fehlenden weiter. Ihre Punkte sind gespeichert.');
/* my own connection */
NET.on('_net', m => { if (S.phase === 'menu') return; S.offline = !m.ok; $$('netPill').classList.toggle('on', !m.ok); if (!m.ok) $$('netPill').textContent = 'Verbindung unterbrochen. Ich verbinde neu …'; else if (!NET.isHost) sayHello(); });
NET.on('_hostgone', async () => { // the first in the list takes over, the others follow
  if (S.phase === 'menu') return; $$('netPill').classList.add('on'); $$('netPill').textContent = 'Der Gastgeber ist weg. Jemand anderes übernimmt …'; S.offline = true;
  const order = S.players.filter(p => !p.gone && !p.host).map(p => p.id), i = order.indexOf(me()); if (i !== 0 && await NET.follow(i < 0 ? 30000 : i * 9000)) return; if (i < 0) return lostAll();
  const old = S.players.find(p => p.host); await NET.promote(); S.offline = false; $$('netPill').classList.remove('on'); if (S.lvlN == null && L()) S.lvlN = L().n;
  S.players.forEach(p => { p.host = p.id === me(); p.gone = p.id === me() ? 0 : 1; }); if (L() && !L().warm) S.warmDone = true; toLobby(`${old ? old.name : 'Der Gastgeber'} ist weg, ${P(me()).name} macht als Gastgeber weiter. Alle Punkte sind noch da.`);
});
function lostAll() { S.phase = 'menu'; S.lvl = null; S.offline = false; clearLevel(); onHold([]); $$('netPill').classList.remove('on'); show('menu'); $$('codeIn').value = NET.code; fail('Verbindung verloren. Mit „Beitreten“ kommst du zurück, deine Punkte bleiben.'); }
NET.on('_lost', lostAll);

/* ================= MENU ================= */
const readName = () => { S.myName = cleanName($$('nameIn').value); if (S.myName === 'Gast') S.myName = 'Spieler'; try { localStorage.setItem('tk_name', S.myName); } catch (e) { } };
const fail = e => { $$('menuErr').textContent = e; $$('createBtn').disabled = $$('joinBtn').disabled = $$('invBtn').disabled = false; };
function needName() { if ($$('nameIn').value.trim()) return false; $$('menuErr').textContent = 'Schreib zuerst deinen Namen rein.'; $$('nameIn').focus(); return true; }
function createRoom() { if (needName()) return; readName(); $$('menuErr').textContent = 'Raum wird erstellt …'; $$('createBtn').disabled = true; NET.create($$('localChk').checked, () => { S.players = [{ id: me(), name: S.myName, score: 0, heroN: 0, host: true }]; $$('menuErr').textContent = ''; $$('createBtn').disabled = false; S.lvlN = 0; S.warmDone = false; toLobby(); }, fail); }
function joinRoom() { if (needName()) return; readName(); const c = $$('codeIn').value.trim(); if (c.length < 4) return fail('Gib den Code mit 4 Buchstaben ein.'); $$('menuErr').textContent = 'Verbinde …'; $$('joinBtn').disabled = $$('invBtn').disabled = true; NET.join($$('localChk').checked, c, () => { $$('menuErr').textContent = ''; $$('joinBtn').disabled = $$('invBtn').disabled = false; S.phase = 'wait'; sayHello(); }, fail); }
function soloStart() { readName(); NET.alone(); S.solo = true; S.settings.oil = 8; S.lvlN = 0; S.players = ['Schlafwandler', 'Hand 1', 'Hand 2', 'Hand 3'].map((name, i) => ({ id: 'S' + i, name, score: 0, heroN: 0, host: !i })); hostStartLevel(); }
async function roomList() { if (S.phase !== 'menu' || document.hidden) return; const l = await NET.openRooms(), key = JSON.stringify(l); if ($$('roomList')._k === key) return; $$('roomList')._k = key; $$('roomList').innerHTML = l.length ? '<span class="small">Offene Räume:</span>' + l.map(r => `<button type="button" class="btn alt" data-c="${esc(r.c)}">Zu ${esc(cleanName(r.n))} (${+r.k || 1} da)</button>`).join('') : ''; $$('roomList').querySelectorAll('button').forEach(b => b.onclick = () => { $$('codeIn').value = b.dataset.c; joinRoom(); }); }
setInterval(roomList, 1500);

/* ================= HOST: deal a level ================= */
let levelKey = Math.floor(Math.random() * 1e6);
function hostStartLevel(again) {
  const ps = here(); if (ps.length < MIN_PLAYERS) return toLobby('Zu dritt müsst ihr mindestens sein.'); S.note = '';
  const warm = !!S.settings.warm && !S.warmDone && !S.lvlN, w = ps.map(p => 1 / (1 + (p.heroN || 0) * 4)); let r = Math.random() * w.reduce((a, b) => a + b, 0), heroP = ps[0]; // whoever was hero less often is more likely
  for (let i = 0; i < ps.length; i++) { r -= w[i]; if (r <= 0) { heroP = ps[i]; break; } } if (S.solo) heroP = ps[0]; if (!warm) heroP.heroN = (heroP.heroN || 0) + 1;
  const gods = ps.filter(p => p !== heroP).map(p => p.id), G = gods.length, n = warm ? 0 : S.lvlN = (S.lvlN || 0) + (again ? 0 : 1);
  const { d, rooms } = warm ? { d: 1, rooms: ['start', 'abgrund', 'gitter', 'ziel'] } : again && S.lastPick ? S.lastPick : pickRooms(n, G, S.recent); if (!warm) { S.lastPick = { d, rooms }; S.recent = [...(S.recent || []), ...rooms].slice(-12); }
  const order = shuffle(gods.slice()), know = rooms.map((k, i) => ROOMS[k].k ? order[i % G] : 0);
  const spec = { seed: 1 + Math.floor(Math.random() * 1e6), rooms, d, G, know, warm: warm ? 1 : 0, nose: order[(rooms.length + 1) % G], poison: Math.random() < .5 }, lv = makeLevel(spec);
  const cols = S.solo ? [0, 1, 2] : shuffle(G > 4 ? [0, 1, 2, 3, 4] : [0, 1, 2, 4]).slice(0, G), col = {}; gods.forEach((g, i) => col[g] = cols[i]);
  // two hands always want things that cannot both happen, so there is something to fight about; a third may be the traitor
  const can = k => !MISSIONS[k].need || MISSIONS[k].need(lv), feas = Object.keys(MISSIONS).filter(k => k !== 'traitor' && can(k)), mis = {};
  if (!warm) { const pair = shuffle(shuffle(CLASH.filter(c => c.every(can)))[0].slice()), deck = shuffle(feas.filter(k => !pair.includes(k))), o2 = shuffle(gods.slice()); o2.forEach((g, i) => mis[g] = i < 2 ? pair[i] : deck.pop()); if (Math.random() < .4) mis[o2[G - 1]] = 'traitor'; }
  const oil = warm ? 8 : Math.min(9, S.settings.oil + (n === 1 ? 2 : 0) + Math.min(2, S.fails || 0)); // the first level is gentler, and so is the next one after a defeat
  HS = { key: ++levelKey, mis, feas, msgs: {}, ready: {}, votes: {}, opts: null, slip: {}, said: {}, tip: {}, log: [], truth: [], stats: { lands: {}, falls: {}, blocks: {}, slaps: {}, saves: {}, hold: {}, sear: {}, let: {}, lied: {}, said: {}, last: 0, oil: false, flash: 0, hits: 0, slam: 0, wrong: 0, cat: 0, burn: 0, door: false, drops: 0, start: oil } };
  const m = { t: 'level', key: HS.key, n, warm: warm ? 1 : 0, heroId: heroP.id, gods, col, spec, oil, target: S.settings.target, players: publicPlayers() };
  const h = HS; ps.forEach(p => { h.msgs[p.id] = { ...m, mission: mis[p.id] || null }; NET.sendTo(p.id, h.msgs[p.id]); }); setTimeout(() => { if (HS === h && S.phase === 'role' && !S.held) hostGo(); }, 60000);
}
NET.on('ready', (m, from) => { if (!NET.isHost || !HS || !L()) return; HS.ready[from] = 1; countReady(); });
function countReady() { const c = crewHere(), n = c.filter(id => HS.ready[id]).length; if (S.solo || n >= c.length && !S.held) return hostGo(); NET.broadcast({ t: 'count', n, of: c.length }); onCount({ n, of: c.length }); }
function hostGo() { if (HS.went) return; HS.went = true; NET.broadcast({ t: 'go' }); onGo(); }
function onCount(m) { const b = S.phase === 'role' ? $$('readyBtn') : S.phase === 'vote' ? $$('voteBtn') : null; if (b && b.disabled) b.textContent = `${m.n} von ${m.of} fertig …`; }
NET.on('count', onCount);
NET.on('go', () => { if (L()) onGo(); });
$$('readyBtn').onclick = () => { $$('readyBtn').disabled = true; $$('readyBtn').textContent = 'Warte auf die anderen …'; NET.toHost({ t: 'ready' }); };

/* ================= AFTER THE LEVEL ================= */
function hostAfter() {
  if (L().warm) { S.warmDone = true; NET.broadcast({ t: 'warmend' }); return onWarmEnd(); }
  if (S.solo) { HS.votes = {}; return hostResults(); }
  const opts = {}; L().gods.forEach(id => { const real = HS.mis[id], pool = shuffle([...HS.feas.filter(k => k !== real), ...(real !== 'traitor' && Math.random() < .5 ? ['traitor'] : [])]).slice(0, 2); opts[id] = shuffle([real, ...pool]); });
  HS.opts = opts; HS.voteEnd = Date.now() + 60000; NET.broadcast({ t: 'vote', opts, sec: 60 }); onVote({ opts, sec: 60 }); HS.voteTimer = setTimeout(hostResults, 61000);
}
function onWarmEnd() { S.phase = 'warmend'; $$('hud').style.display = 'none'; $$('warmBtn').style.display = NET.isHost ? '' : 'none'; $$('warmWait').style.display = NET.isHost ? 'none' : ''; $$('warmSolo').style.display = S.solo ? '' : 'none'; $$('warmList').style.display = S.solo ? 'none' : ''; show('warmend'); sfx('win'); }
NET.on('warmend', () => { if (L()) onWarmEnd(); });
$$('warmBtn').onclick = () => hostStartLevel();
NET.on('vote', m => { if (L()) onVote(m); }); let myVote = {};
function onVote(m) {
  S.phase = 'vote'; myVote = {}; $$('hud').style.display = 'none'; const ids = Object.keys(m.opts).filter(id => id !== me()); S.voteEnd = Date.now() + (m.sec || 60) * 1000;
  $$('voteList').innerHTML = ids.map(id => `<div class="vrow"><div class="vwho">${chipHtml(id)}</div><div class="vopts">${m.opts[id].map(k => `<button type="button" class="vopt ${k === 'traitor' ? 'evil' : ''}" data-g="${id}" data-k="${k}"><b>${esc(MISSIONS[k].s)}</b>${esc(misText(k).replace('VERRÄTER: ', ''))}</button>`).join('')}</div></div>`).join('');
  $$('voteList').querySelectorAll('.vopt').forEach(b => b.onclick = () => { myVote[b.dataset.g] = b.dataset.k; $$('voteList').querySelectorAll('.vopt').forEach(x => { if (x.dataset.g === b.dataset.g) x.classList.toggle('sel', x === b); }); sfx('click'); voteLabel(); });
  $$('voteBtn').disabled = false; S.voteN = ids.length; voteLabel(); show('vote');
}
const voteLabel = () => { if (!$$('voteBtn').disabled) $$('voteBtn').textContent = Object.keys(myVote).length < S.voteN ? 'So abschicken' : 'Abschicken'; };
setInterval(() => { if (S.phase === 'vote') $$('voteLeft').textContent = `Noch ${Math.max(0, Math.ceil((S.voteEnd - Date.now()) / 1000))} Sekunden`; }, 250);
$$('voteBtn').onclick = () => { $$('voteBtn').disabled = true; $$('voteBtn').textContent = 'Warte auf die anderen …'; NET.toHost({ t: 'vote_', v: myVote }); };
NET.on('vote_', (m, from) => { if (!NET.isHost || !HS || !HS.opts || !L()) return; HS.votes[from] = m.v || {}; countVotes(); });
function countVotes() { const c = crewHere(), n = c.filter(id => HS.votes[id]).length; if (n >= c.length) return hostResults(); NET.broadcast({ t: 'count', n, of: c.length }); onCount({ n, of: c.length }); }

/* a small medal for everybody, worth nothing */
function medal(id, st, had = []) {
  const n = o => o[id] || 0, falls = Object.values(st.falls).reduce((a, b) => a + b, 0), sears = Object.values(st.sear).reduce((a, b) => a + b, 0);
  if (id === L().heroId) return !falls && st.door ? 'Schlafwandel-Profi' : sears > 2 ? 'Feuerteufel' : st.wrong > 1 ? 'Glaubt jedem alles' : falls > 3 ? 'Fallobst' : !st.door ? 'Unsanft geweckt' : 'Traumtänzer';
  const all = Object.values(st.lands).some(Boolean), l = [n(st.lied) && 'Lügenbaron', n(st.let) > 1 && 'Seifenhand', n(st.saves) && 'Schutzengel', n(st.sear) > 1 && 'Grillgemüse', n(st.slaps) > 2 && most(st.slaps, id) && 'Klatschmeister', n(st.blocks) > 1 && most(st.blocks, id) && 'Nadelkissen', n(st.said) > 9 && 'Plaudertasche',
    all && most(st.lands, id) && 'Lieblingshand', n(st.let) && 'Butterfinger', !n(st.lands) && 'Zimmerdeko', !n(st.lands) && 'Zuschauer', !n(st.said) && 'Stiller Teilhaber', !n(st.lands) && 'Luftnummer', 'Unschuldslamm', 'Dritte Hand von links', 'Ehrenwort-Hand', 'Handlanger', 'Fingerspitzengefühl'].filter(Boolean);
  return l.find(m => !had.includes(m)) || l[0];
}
function hostResults() {
  if (!HS || HS.resDone || !L()) return; HS.resDone = true; clearTimeout(HS.voteTimer); const st = HS.stats, rows = []; S.fails = st.door ? 0 : (S.fails || 0) + 1;
  for (const p of S.players) { // everybody can get up to 6 points, whatever the role
    const H = p.id === L().heroId, l = []; if (!H && !L().gods.includes(p.id)) continue; let pts = 0; const add = (n, t) => { pts += n; l.push(n ? `${t} +${n}` : t); }, hit = Object.entries(HS.votes[p.id] || {}).filter(([g, k]) => HS.mis[g] === k).length;
    if (H) { if (st.door) { add(2, 'Durch die Tür'); const o = st.drops >= st.start - 1 ? 2 : st.drops >= st.start / 2 ? 1 : 0; if (o) add(o, o > 1 ? 'Fast alles Öl übrig' : 'Noch viel Öl übrig'); } else add(0, 'Nicht geschafft'); }
    else { const M = MISSIONS[HS.mis[p.id]];
      if (M.evil) { const vs = crewIds().filter(q => q !== p.id), caught = vs.filter(q => (HS.votes[q] || {})[p.id] === 'traitor').length >= Math.ceil(vs.length / 2); add(st.door ? 0 : caught ? 2 : 4, st.door ? (caught ? 'Gescheitert und erwischt' : 'Verrat gescheitert') : caught ? 'Verrat gelungen, aber erwischt' : 'Verrat gelungen'); }
      else if (st.door) { add(2, 'Er ist durch'); const ok = M.ok(st, p.id); add(ok ? 2 : 0, ok ? 'Auftrag erfüllt' : 'Auftrag nicht erfüllt'); } else add(0, 'Er ist gescheitert'); }
    if (hit) add(Math.min(2, hit), 'Richtig getippt'); p.score = (p.score | 0) + pts; rows.push({ id: p.id, m: HS.mis[p.id] || null, a: medal(p.id, st, rows.map(q => q.a)), pts, total: p.score, l });
  }
  const seen = new Map(); HS.log.forEach(([r, t]) => { const k = r + t, o = seen.get(k); o ? o[2]++ : seen.set(k, [LV.rooms[r] ? LV.rooms[r].key : 'finale', t, 1]); });
  const log = [...seen.values()].slice(-9).map(([k, t, n]) => [k, n > 1 ? `${t} (${n}-mal)` : t]); if (st.hits) log.push([null, st.hits === 1 ? 'Ein Pfeil hat getroffen.' : `${st.hits} Pfeile haben getroffen.`]); if (st.burn) log.push([null, `Die Kerze ist ${st.burn === 1 ? 'einmal' : st.burn + '-mal'} runtergebrannt, weil es zu lange gedauert hat.`]);
  const clips = HS.truth.slice().sort((a, b) => b[2] - a[2]).filter((e, i, a) => a.findIndex(q => q[1] === e[1]) === i).slice(0, 3).sort((a, b) => a[0] - b[0]).map(([i, t]) => [i, t]);
  const top = S.players.slice().sort((a, b) => b.score - a.score), win = !S.solo && top[0].score >= S.settings.target ? top[0] : null, m = { t: 'results', rows, log, clips, door: st.door, winner: win ? win.id : null, tie: win && top[1] && top[1].score === win.score ? top[1].id : null }; HS.res = m; NET.broadcast(m); onResults(m);
}
NET.on('results', m => { if (L()) onResults(m); });
function onResults(m) {
  S.phase = 'results'; $$('hud').style.display = 'none'; m.rows.forEach(r => { const p = P(r.id); if (p) p.score = r.total; }); const target = L().target || S.settings.target, w = m.winner && P(m.winner), w2 = m.tie && P(m.tie);
  $$('resTitle').textContent = w ? w2 ? `${w.name} und ${w2.name} gewinnen!` : `${w.name} gewinnt den Abend!` : m.door ? 'Er hat es geschafft' : 'Licht aus';
  $$('resLog').innerHTML = m.log.length ? '<h3>Was wirklich passiert ist</h3><ul>' + m.log.map(([k, t]) => `<li>${k && ROOMS[k] ? `<b>${ROOMS[k].n}:</b> ` : ''}${esc(t)}</li>`).join('') + '</ul>' : '<h3>Was wirklich passiert ist</h3><p>Nichts. Kein einziger Sturz. Verdächtig.</p>';
  $$('resList').innerHTML = S.solo ? '' : m.rows.slice().sort((a, b) => b.total - a.total).map(r => { const M = r.m ? MISSIONS[r.m] : null; return `<div class="rrow ${M && M.evil ? 'evil' : ''}"><div class="rwho">${chipHtml(r.id)}<span class="rmedal">${esc(r.a)}</span></div><div class="rmis"><b>${M ? esc(M.s) : 'Schlafwandler'}:</b> ${M ? esc(misText(r.m).replace('VERRÄTER: ', '')) : 'Heil durch die Tür kommen.'}</div><div class="rlines">${r.l.map(esc).join(' · ')}</div><div class="rpts">+${r.pts}<small>${r.total} / ${target}</small></div></div>`; }).join('');
  $$('nextBtn').style.display = NET.isHost ? '' : 'none'; $$('nextBtn').textContent = m.winner ? 'Neue Partie' : S.solo && !m.door ? 'Nochmal versuchen' : 'Nächstes Level'; $$('resWait').style.display = NET.isHost ? 'none' : ''; S.finished = !!m.winner; S.failed = !m.door;
  const table = () => { if (S.phase !== 'results') return; show('results'); if (w) sfx('win'); }; if (!playClips(m.clips || [], table)) table();
}
$$('nextBtn').onclick = () => { if (S.finished) { S.players.forEach(p => { p.score = 0; p.heroN = 0; }); S.lvlN = 0; S.fails = 0; S.warmDone = true; toLobby('Neue Partie, alle wieder bei 0.'); } else hostStartLevel(S.solo && S.failed); };
$$('startBtn').onclick = () => hostStartLevel(); $$('warmChk').onchange = () => { S.settings.warm = $$('warmChk').checked; pushLobby(); };
for (const [id, k] of [['target', 'target'], ['oilSel', 'oil']]) $$(id).onchange = () => { S.settings[k] = +$$(id).value; pushLobby(); };
$$('createBtn').onclick = createRoom; $$('soloBtn').onclick = soloStart; $$('joinBtn').onclick = joinRoom; $$('codeIn').onkeydown = e => { if (e.key === 'Enter') joinRoom(); };
$$('quitBtn').onclick = () => { S.leaving = true; location.reload(); }; $$('resumeBtn').onclick = () => $$('pause').classList.remove('on'); $$('stopBtn').onclick = () => { $$('pause').classList.remove('on'); toLobby('Der Gastgeber hat das Level abgebrochen. Es gibt keine Punkte dafür.'); };
try { $$('nameIn').value = localStorage.getItem('tk_name') || ''; } catch (e) { } { // somebody who comes in over an invitation sees one big button, not five
  const q = new URLSearchParams(location.search), c = (q.get('r') || '').replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase(); if (c.length === 4) { $$('codeIn').value = c; $$('invBtn').textContent = `Raum ${c} betreten`; $$('menu').classList.add('invited'); }
  if (!q.has('test') && !window.claude && !/^(localhost|127\.|\[)/.test(location.hostname)) $$('localRow').style.display = 'none';
}
$$('invBtn').onclick = joinRoom; $$('ownBtn').onclick = () => $$('menu').classList.remove('invited'); $$('nameIn').onkeydown = e => { if (e.key === 'Enter' && $$('menu').classList.contains('invited')) joinRoom(); };
$$('copyBtn').onclick = () => { const u = location.origin + location.pathname + '?r=' + NET.code; no = () => { const o = $$('linkOut'); o.style.display = 'block'; o.value = u; o.select(); }; if (!navigator.clipboard) return no();
  navigator.clipboard.writeText(u).then(() => { $$('copyBtn').textContent = 'Link kopiert!'; setTimeout(() => $$('copyBtn').textContent = 'Einladungslink kopieren', 1500); }, no); };
addEventListener('beforeunload', e => { if (!['menu', 'wait'].includes(S.phase) && !S.solo && !S.leaving) { e.preventDefault(); e.returnValue = ''; } });
$$('muteBtn').onclick = e => { $$('muteBtn').textContent = mute() ? 'Ton: an' : 'Ton: aus'; e.currentTarget && e.currentTarget.blur(); };
