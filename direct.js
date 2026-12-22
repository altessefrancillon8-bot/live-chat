/* Sends files straight from one browser to another. Nothing is saved on a server.
   Direct connection first (WebRTC); if a network blocks it, pieces pass through the live connection instead. */
const Direct = ({ tab, signal, box, onFile }) => {
  const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  const PIECE = 150000, P = new Map(), out = new Map(), cold = new Map();
  let closed = false;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const drop = t => { const p = P.get(t); if (!p) return; P.delete(t); clearTimeout(p.timer); p.pc.onconnectionstatechange = null; p.pc.close(); };

  function make(t, first, sid, tries = 0) {
    drop(t);
    const pc = new RTCPeerConnection({ iceServers: ICE }), p = { t, pc, sid, up: false, held: [], mine: [], tries };
    P.set(t, p);
    const lost = () => { if (P.get(t) !== p || closed) return; drop(t); if (tries >= 4) return;
      setTimeout(() => { if (closed || P.has(t)) return; tab < t ? make(t, true, Math.random().toString(36).slice(2), tries + 1) : signal(t, { hi: 1 }); }, 800 * (tries + 1)); };
    const base = c => { p.base = c; c.onopen = () => { p.up = true; clearTimeout(p.timer); }; c.onclose = lost; };
    pc.onicecandidate = e => { if (!e.candidate) return; p.mine.push(e.candidate.toJSON());
      p.flush ??= setTimeout(() => { p.flush = null; signal(t, { s: p.sid, c: p.mine.splice(0) }); }, 40); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') lost(); };
    pc.ondatachannel = e => e.channel.label === 'base' ? base(e.channel) : onFile(t, e.channel);
    p.timer = setTimeout(() => { if (!p.up) lost(); }, 9000);
    if (first) { base(pc.createDataChannel('base')); pc.setLocalDescription().then(() => signal(t, { s: p.sid, o: pc.localDescription.sdp })).catch(lost); }
    return p;
  }
  async function hear(t, d) {
    if (closed || typeof RTCPeerConnection === 'undefined') return;
    try {
      if (d.hi) { if (tab < t && !P.get(t)?.up) make(t, true, Math.random().toString(36).slice(2)); return; }
      if (d.o) { const p = make(t, false, d.s); await p.pc.setRemoteDescription({ type: 'offer', sdp: d.o }); await p.pc.setLocalDescription();
        signal(t, { s: p.sid, a: p.pc.localDescription.sdp }); for (const c of p.held.splice(0)) await p.pc.addIceCandidate(c); return; }
      const p = P.get(t); if (!p || p.sid !== d.s) return;
      if (d.a) { await p.pc.setRemoteDescription({ type: 'answer', sdp: d.a }); for (const c of p.held.splice(0)) await p.pc.addIceCandidate(c); }
      if (d.c) for (const c of d.c) p.pc.remoteDescription ? await p.pc.addIceCandidate(c) : p.held.push(c);
    } catch (e) { console.warn('direct', e.message); }
  }
  /* Connect early to everyone here, so a file can leave the moment it is sent */
  function want(tabs) {
    if (typeof RTCPeerConnection === 'undefined') return;
    for (const t of tabs.slice(0, 12)) if (!P.has(t) && tab < t) make(t, true, Math.random().toString(36).slice(2));
    for (const t of [...P.keys()]) if (!tabs.includes(t)) setTimeout(() => { if (!latest.includes(t)) drop(t); }, 15000);
    latest = tabs;
  }
  let latest = [];
  const up = t => !!P.get(t)?.up;
  async function ready(t, ms) { const end = Date.now() + ms; while (!up(t) && Date.now() < end && !closed) await sleep(50); return up(t); }

  async function straight(t, id, blob, off, job, note) {
    const pc = P.get(t).pc, c = pc.createDataChannel('f:' + id + ':' + off); c.binaryType = 'arraybuffer'; c.bufferedAmountLowThreshold = 3e6;
    let got = false, over = false, wake = () => {};
    c.onmessage = () => { got = over = true; wake(); }; c.onclose = c.onerror = () => { over = true; wake(); }; c.onopen = c.onbufferedamountlow = () => wake();
    job.stop = () => { over = true; c.close(); wake(); };
    const pause = ms => new Promise(r => { wake = r; setTimeout(r, ms); });
    const end = Date.now() + 6000; while (c.readyState === 'connecting' && !over && Date.now() < end) await pause(200);
    if (c.readyState !== 'open') { c.close(); return false; }
    const max = Math.min(pc.sctp?.maxMessageSize || 65536, 262144), step = 8e6, load = p => p < blob.size ? blob.slice(p, p + step).arrayBuffer() : null;
    let next = load(off);
    for (let at = off; at < blob.size && !over;) {
      const part = await next; next = load(at + part.byteLength); next?.catch(() => {});
      for (let i = 0; i < part.byteLength && !over;) {
        while (c.bufferedAmount > 1e7 && !over) { note(at + i - c.bufferedAmount); await pause(500); }
        if (over) break;
        const n = Math.min(max, part.byteLength - i); c.send(new Uint8Array(part, i, n)); i += n;
      }
      at += part.byteLength; if (!over) note(at - c.bufferedAmount);
    }
    let left = Infinity, still = 0;
    while (!over && still < 40) { await pause(250); const b = c.bufferedAmount; still = b < left ? 0 : still + 1; left = b; note(blob.size - b); }
    c.close(); return got;
  }
  const text = b => new Promise((y, n) => { const r = new FileReader(); r.onload = () => y(r.result.split(',')[1] || ''); r.onerror = n; r.readAsDataURL(b); });
  function route(t) {
    let o = out.get(t); if (o) return o;
    o = { acks: new Map(), ch: box(t) }; out.set(t, o);
    o.open = new Promise(y => o.ch.on('broadcast', { event: 'ack' }, ({ payload: p }) => o.acks.get(p.id)?.(p.n)).subscribe(s => s === 'SUBSCRIBED' && y(true)));
    return o;
  }
  async function relay(t, id, blob, off, job, note) {
    const o = route(t); if (!await Promise.race([o.open, sleep(8000)])) return false;
    let done = off, next = off, over = false, wake = () => {}, stuck = 0;
    o.acks.set(id, n => { if (n > done) { done = n; stuck = 0; note(done); } wake(); }); job.stop = () => { over = true; wake(); };
    while (done < blob.size && !over && stuck < 6) {
      if (next < blob.size && next - done < PIECE * 8) { const at = next; next += PIECE; const d = await text(blob.slice(at, at + PIECE)); if (over) break; o.ch.send({ type: 'broadcast', event: 'd', payload: { id, off: at, d } }); await sleep(20); continue; }
      const was = done; await new Promise(r => { wake = r; setTimeout(r, 2500); }); if (done === was) { stuck++; next = done; }
    }
    o.acks.delete(id); return done >= blob.size;
  }
  /* Returns 'ok', 'retry' (the other side will ask again) or 'blocked' */
  async function send(t, id, blob, off, job, note) {
    if (!up(t) && blob.size - off > 400000 && typeof RTCPeerConnection !== 'undefined' && !(Date.now() - cold.get(t) < 60000) && !await ready(t, 3000)) cold.set(t, Date.now());
    if (job.off) return 'retry';
    if (up(t) && !job.relay) return await straight(t, id, blob, off, job, note) ? 'ok' : 'retry';
    if (blob.size > 100e6) return 'blocked';
    return await relay(t, id, blob, off, job, note) ? 'ok' : 'retry';
  }
  return { want, hear, send, up, unroute: sb => { for (const o of out.values()) sb.removeChannel(o.ch); out.clear(); },
    close: () => { closed = true; for (const t of [...P.keys()]) drop(t); } };
};
