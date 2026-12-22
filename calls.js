/* Voice and video calls. Sound and picture go straight between the people in the call; nothing is recorded or saved.
   Each person in a call says "I'm here" every few seconds, and that is also what makes the others' screens ring. */
const Calls = ({ sb, tab, toast, myName, missed, openRoom, quiet, changed }) => {
  const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], MAX = 6, RING = 40000;
  const $ = i => document.getElementById(i), rooms = new Map(), going = new Map(), done = new Set();
  let C = null, ring = null, tone = null, ac = null, lock = null;
  const id = () => crypto.randomUUID(), now = () => Date.now(), clip = (s, n) => String(s || '').slice(0, n);
  const say = (room, k, d) => { if (room.up) room.ch.send({ type: 'broadcast', event: k, payload: { from: tab, ...d } }); };
  const clock = s => (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + String(Math.floor(s / 60) % 60).padStart(s >= 3600 ? 2 : 1, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  /* ---------- listening for calls in every chat this person is in ---------- */
  function watch(list, only) {
    for (const r of list) {
      const old = rooms.get(r.id);
      if (old?.chan === r.chan) { Object.assign(old, { title: r.title, me: r.me, people: r.people, code: r.code }); continue; }
      if (old) sb.removeChannel(old.ch);
      const room = { id: r.id, chan: r.chan, title: r.title, me: r.me, people: r.people, code: r.code, up: false }; rooms.set(r.id, room);
      if (C?.room.id === r.id) C.room = room;
      const on = (k, f) => room.ch.on('broadcast', { event: k }, ({ payload: p }) => { if (rooms.get(r.id) === room && p && typeof p.from === 'string' && typeof p.id === 'string') f(room, p); });
      room.ch = sb.channel('c:' + r.chan); on('here', here); on('bye', bye); on('no', no); on('sig', (m, p) => { if (p.to === tab && C && C.room === m && C.id === p.id && p.d) hear(p.from, p.d); });
      room.ch.subscribe(s => { room.up = s === 'SUBSCRIBED'; if (room.up && C?.room === room) beat(); });
    }
    if (!only) for (const [k, r] of rooms) if (!list.some(x => x.id === k) && C?.room !== r) { sb.removeChannel(r.ch); rooms.delete(k); going.delete(k); if (ring?.room === r) unring(); }
  }
  function here(room, p) {
    const who = { a: clip(p.a, 40), name: clip(p.name, 40) || 'Guest', cam: p.cam === true, mic: p.mic !== false, last: now() };
    if (C?.room === room) {
      if (p.id !== C.id && !C.parts.size && p.id < C.id) C.id = p.id; /* both called at the same moment: share one call */
      if (p.id === C.id) { const isNew = !C.parts.has(p.from); C.parts.set(p.from, { ...C.parts.get(p.from), ...who }); if (isNew) { C.had = true; hush(); beat(); if (tab < p.from) make(p.from, true); } draw(); return; }
    }
    const was = going.get(room.id); going.set(room.id, { id: p.id, video: p.video === true, last: now(), names: { ...(was?.id === p.id ? was.names : {}), [p.from]: who.name } }); changed();
    if (who.a === room.me || done.has(p.id)) return;
    if (C) { done.add(p.id); toast(who.name + ' is calling in “' + room.title + '”.'); return; }
    if (!ring) { ring = { room, id: p.id, video: p.video === true, name: who.name, since: now(), last: now() }; showRing(); }
    else if (ring.id === p.id) ring.last = now();
  }
  function bye(room, p) {
    const g = going.get(room.id); if (g?.id === p.id) { delete g.names[p.from]; if (!Object.keys(g.names).length) { going.delete(room.id); if (ring?.id === p.id) { const n = ring.name; unring(); toast('Missed call from ' + n + '.'); } } changed(); }
    if (C?.room === room && C.id === p.id) left(p.from);
  }
  function no(room, p) { if (C?.room !== room || C.id !== p.id || C.parts.size) return; toast(clip(p.name, 40) + (p.busy ? ' can’t answer right now.' : ' declined the call.')); if (room.people <= 2) end(''); }
  function left(t) { if (!C?.parts.has(t)) return; const n = C.parts.get(t).name; C.parts.delete(t); drop(t); if (!C.parts.size) end('Call ended.'); else { toast(n + ' left the call.'); draw(); } }

  /* ---------- ringing ---------- */
  addEventListener('pointerdown', () => { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {} }, true);
  function beep(kind) {
    hush(); const play = () => { if (!ac || ac.state !== 'running') return; const t = ac.currentTime, notes = kind === 'in' ? [[659, 0], [784, .18], [988, .36], [784, .54]] : [[440, 0], [440, .45]];
      for (const [f, at] of notes) { const o = ac.createOscillator(), g = ac.createGain(), len = kind === 'in' ? .17 : .4; o.frequency.value = f; g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(kind === 'in' ? .16 : .05, t + at + .02); g.gain.linearRampToValueAtTime(0, t + at + len); o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + len + .02); }
      if (kind === 'in') try { navigator.vibrate?.([300, 150, 300]); } catch {} };
    play(); tone = setInterval(play, kind === 'in' ? 2000 : 3000);
  }
  function hush() { clearInterval(tone); tone = null; try { navigator.vibrate?.(0); } catch {} }
  let title = document.title;
  function showRing() {
    quiet(false); $('rwho').textContent = ring.name; $('rwhat').textContent = (ring.video ? 'Video call' : 'Voice call') + ' in “' + ring.room.title + '”';
    $('ravd').hidden = !ring.video; $('ransw').textContent = ring.video ? 'Voice only' : 'Answer'; $('ransw').className = ring.video ? '' : 'go'; $('ring').hidden = false; document.title = ring.name + ' is calling'; beep('in'); $(ring.video ? 'ravd' : 'ransw').focus({ preventScroll: true });
  }
  function unring() { ring = null; $('ring').hidden = true; document.title = title; hush(); }
  $('rnope').onclick = () => { const r = ring; if (!r) return; done.add(r.id); say(r.room, 'no', { id: r.id, name: myName() }); unring(); };
  $('ransw').onclick = () => answer(false); $('ravd').onclick = () => answer(true);
  function answer(cam) { const r = ring; if (!r) return; unring(); begin(r.room, r.id, r.video, cam); openRoom(r.room); }

  /* ---------- starting and ending ---------- */
  const BLOCK = { NotAllowedError: 'is blocked. Allow it for this site in your browser settings, then try again.', NotFoundError: 'wasn’t found on this device.', NotReadableError: 'is being used by another app. Close it and try again.' };
  async function getMedia(cam) {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw new Error('This browser can’t make calls. Open the chat in Chrome or Safari.');
    const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    try { return await navigator.mediaDevices.getUserMedia({ audio, video: cam && camera('user') }); }
    catch (e) {
      if (cam) try { const s = await navigator.mediaDevices.getUserMedia({ audio }); toast('The camera ' + (BLOCK[e.name] || 'couldn’t start.') + ' You’re in with voice only.'); return s; } catch {}
      throw new Error('The microphone ' + (BLOCK[e.name] || 'couldn’t start. Try again.'));
    }
  }
  const camera = face => ({ facingMode: face, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } });
  async function begin(room, callId, video, cam) {
    if (C) return; quiet(true); done.add(callId);
    const c = C = { room, id: callId, video, parts: new Map(), peers: new Map(), mic: true, cam: false, face: 'user', born: now(), mine: callId === null, tiles: new Map() };
    if (c.mine) { c.id = id(); done.add(c.id); }
    $('call').hidden = false; $('call').className = ''; $('ctiles').replaceChildren(); draw(); $('cend').focus({ preventScroll: true });
    try { c.stream = await getMedia(cam); } catch (e) { if (C === c) { C = null; close(); } toast(e.message); return; }
    if (C !== c) { c.stream.getTracks().forEach(t => t.stop()); return; }
    c.cam = !!c.stream.getVideoTracks()[0]; $('cself').srcObject = c.stream; c.ready = true; if (c.mine) beep('out'); beat(); draw(); awake();
    for (const t of c.parts.keys()) if (tab < t && !c.peers.has(t)) make(t, true);
  }
  function start(roomId, video) {
    const room = rooms.get(roomId); if (!room) return toast('Still connecting. Try again in a moment.');
    if (C) return C.room === room ? big() : toast('You’re already in a call.');
    const g = going.get(roomId); if (g && Object.keys(g.names).length >= MAX) return toast('That call is full.');
    if (ring?.room === room) return answer(video);
    g ? begin(room, g.id, g.video, video && g.video) : begin(room, null, video, video);
  }
  function end(why) {
    const c = C; if (!c) return; C = null; say(c.room, 'bye', { id: c.id }); hush(); for (const p of c.peers.values()) { clearTimeout(p.timer); p.pc.onconnectionstatechange = null; p.pc.close(); }
    c.stream?.getTracks().forEach(t => t.stop()); close(); if (why) toast(why); if (c.mine && !c.had && c.ready && why !== '') missed(c.room, c.video); changed();
  }
  function close() { $('call').hidden = true; $('cself').srcObject = null; $('ctiles').replaceChildren(); lock?.release().catch(() => {}); lock = null; hush(); changed(); }
  async function awake() { try { lock = await navigator.wakeLock?.request('screen'); } catch {} }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && C) { awake(); beat(); } });
  const beat = () => { if (C?.ready) say(C.room, 'here', { id: C.id, a: C.room.me, name: myName(), video: C.video, cam: C.cam, mic: C.mic }); };

  /* ---------- connections ---------- */
  const track = k => C?.stream?.getTracks().find(t => t.kind === k) || null;
  function drop(t) { const p = C?.peers.get(t); if (!p) return; C.peers.delete(t); clearTimeout(p.timer); clearTimeout(p.flush); p.pc.onconnectionstatechange = null; p.pc.close(); }
  function make(t, first, sid = Math.random().toString(36).slice(2), tries = 0) {
    if (!C?.ready) return null; if (C.peers.size >= MAX) return null; drop(t);
    const c = C, pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' }), p = { pc, sid, held: [], mine: [], up: false, tries, stream: new MediaStream() }; c.peers.set(t, p);
    const send = d => say(c.room, 'sig', { id: c.id, to: t, d: { s: sid, ...d } });
    const again = () => { if (C !== c || c.peers.get(t) !== p) return; drop(t); draw(); if (tries >= 3) { const q = c.parts.get(t); if (q) { q.bad = true; draw(); } } if (tab < t) make(t, true, undefined, tries + 1); else say(c.room, 'sig', { id: c.id, to: t, d: { hi: tries + 1 } }); };
    p.timer = setTimeout(() => { if (!p.up) again(); }, 10000);
    pc.onicecandidate = e => { if (!e.candidate) return; p.mine.push(e.candidate.toJSON()); p.flush ??= setTimeout(() => { p.flush = null; send({ c: p.mine.splice(0) }); }, 40); };
    pc.ontrack = e => { p.stream.addTrack(e.track); draw(); };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState; clearTimeout(p.wait);
      if (s === 'connected') { p.up = true; p.tries = tries = 0; clearTimeout(p.timer); c.start ??= now(); const q = c.parts.get(t); if (q) q.bad = false; hush(); draw(); }
      else if (s === 'failed') again(); else if (s === 'disconnected') { p.wait = setTimeout(again, 5000); draw(); }
    };
    if (first) { for (const k of ['audio', 'video']) pc.addTransceiver(track(k) || k, { direction: 'sendrecv', streams: [c.stream] }); pc.setLocalDescription().then(() => send({ o: pc.localDescription.sdp })).catch(again); }
    p.send = send; return p;
  }
  async function hear(t, d) {
    try {
      if (d.hi) { if (tab < t && !C.peers.get(t)?.up) make(t, true, undefined, Math.min(3, +d.hi || 0)); return; }
      if (d.o) {
        if (!C.parts.has(t)) C.parts.set(t, { name: 'Guest', a: '', last: now() }); C.had = true; const p = make(t, false, d.s); if (!p) return;
        await p.pc.setRemoteDescription({ type: 'offer', sdp: d.o });
        for (const r of p.pc.getTransceivers()) { r.direction = 'sendrecv'; await r.sender.replaceTrack(track(r.receiver.track.kind)); }
        await p.pc.setLocalDescription(); p.send({ a: p.pc.localDescription.sdp }); for (const c of p.held.splice(0)) await p.pc.addIceCandidate(c); return;
      }
      const p = C.peers.get(t); if (!p || p.sid !== d.s) return;
      if (d.a) { await p.pc.setRemoteDescription({ type: 'answer', sdp: d.a }); for (const c of p.held.splice(0)) await p.pc.addIceCandidate(c); }
      if (d.c) for (const c of d.c) p.pc.remoteDescription ? await p.pc.addIceCandidate(c) : p.held.push(c);
    } catch (e) { console.warn('call', e.message); }
  }
  const swap = (k, t) => Promise.all([...C.peers.values()].flatMap(p => p.pc.getTransceivers().filter(r => r.receiver.track.kind === k).map(r => r.sender.replaceTrack(t).catch(() => {}))));

  /* ---------- buttons ---------- */
  $('cend').onclick = () => end(C?.start ? 'Call ended.' : 'Call cancelled.');
  $('cmic').onclick = () => { if (!C?.ready) return; C.mic = !C.mic; const t = track('audio'); if (t) t.enabled = C.mic; beat(); draw(); };
  $('ccam').onclick = async () => {
    const c = C; if (!c?.ready || c.busy) return; c.busy = true;
    try {
      if (c.cam) { const t = track('video'); await swap('video', null); t.stop(); c.stream.removeTrack(t); c.cam = false; }
      else { const s = await navigator.mediaDevices.getUserMedia({ video: camera(c.face) }), t = s.getVideoTracks()[0]; if (C !== c) { t.stop(); return; } c.stream.addTrack(t); await swap('video', t); c.cam = c.video = true; $('cself').srcObject = c.stream; }
    } catch (e) { toast('The camera ' + (BLOCK[e.name] || 'couldn’t start. Try again.')); }
    finally { c.busy = false; if (C === c) { beat(); draw(); } }
  };
  $('cflip').onclick = async () => {
    const c = C; if (!c?.cam || c.busy) return; c.busy = true; const face = c.face === 'user' ? 'environment' : 'user', old = track('video');
    try { old.stop(); c.stream.removeTrack(old); const s = await navigator.mediaDevices.getUserMedia({ video: camera(face) }), t = s.getVideoTracks()[0]; if (C !== c) { t.stop(); return; } c.face = face; c.stream.addTrack(t); await swap('video', t); $('cself').srcObject = c.stream; }
    catch { c.cam = false; await swap('video', null); toast('Couldn’t switch cameras. Tap the camera button to turn it back on.'); }
    finally { c.busy = false; if (C === c) { beat(); draw(); } }
  };
  const big = () => { $('call').className = ''; draw(); };
  $('cmini').onclick = () => { $('call').className = 'mini'; draw(); }; $('cbig').onclick = big;

  /* ---------- screen ---------- */
  function draw() {
    const c = C; if (!c) return; const el = (t, k) => { const e = document.createElement(t); e.className = k; return e; };
    for (const [t, q] of c.parts) {
      let x = c.tiles.get(t); if (!x) { x = el('div', 'tile'); x.v = el('video', ''); x.v.autoplay = x.v.playsInline = true; x.i = el('div', 'face'); x.n = el('span', 'who'); x.append(x.v, x.i, x.n); c.tiles.set(t, x); $('ctiles').append(x); }
      const p = c.peers.get(t), live = p?.up && p.pc.connectionState === 'connected'; if (p && x.v.srcObject !== p.stream) { x.v.srcObject = p.stream; x.v.play().catch(() => {}); }
      x.classList.toggle('cam', !!(q.cam && live)); x.i.textContent = [...q.name][0]?.toUpperCase() || '?'; x.n.textContent = q.name + (q.bad && !live ? ': can’t connect. One of your networks blocks calls, so try other Wi-Fi or mobile data.' : !live ? ', connecting…' : !q.mic ? ', muted' : '');
    }
    for (const [t, x] of c.tiles) if (!c.parts.has(t)) { x.v.srcObject = null; x.remove(); c.tiles.delete(t); }
    $('ctiles').dataset.n = c.parts.size; $('cwait').hidden = !!c.parts.size; $('cwait').firstElementChild.textContent = c.room.title; $('cwait').lastElementChild.textContent = !c.ready ? 'Allow the microphone' + (c.video ? ' and camera' : '') + ' if your browser asks.' : c.mine ? 'Ringing…' : 'Joining…';
    $('cself').hidden = !c.cam; $('cself').className = c.face === 'user' ? 'flip' : ''; const set = (b, on, a, z) => { b.classList.toggle('off', !on); b.setAttribute('aria-label', on ? a : z); b.title = on ? a : z; };
    set($('cmic'), c.mic, 'Mute', 'Unmute'); set($('ccam'), c.cam, 'Turn camera off', 'Turn camera on'); $('cflip').hidden = !c.cam || !matchMedia('(pointer:coarse)').matches; time();
  }
  function time() { if (C) $('ctime').textContent = C.start ? clock((now() - C.start) / 1000) : C.video ? 'Video call' : 'Voice call'; }
  let n = 0;
  setInterval(() => {
    const t = now(); n++; for (const [k, g] of going) if (t - g.last > 9000) { going.delete(k); changed(); }
    if (ring && (t - ring.last > 9000 || t - ring.since > RING)) { const r = ring; done.add(r.id); unring(); toast('Missed call from ' + r.name + '.'); }
    if (!C) return; time(); if (n % 3 === 0) beat();
    for (const [k, q] of C.parts) { if (!C) return; if (t - q.last > 12000 && C.peers.get(k)?.pc.connectionState !== 'connected') left(k); }
    if (C?.mine && !C.had && t - C.born > RING) end('No answer.');
  }, 1000);
  addEventListener('pagehide', () => { if (C) { say(C.room, 'bye', { id: C.id }); } });
  return { watch, start, busy: () => !!C, going: k => { const g = going.get(k); return g && C?.room.id !== k ? { video: g.video, names: Object.values(g.names) } : null; } };
};
