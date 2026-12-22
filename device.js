/* Keeps photos, videos and voice on this device only, for chats whose host chose to keep them. */
const Device = (() => {
  let db;
  const open = () => db ??= new Promise((y, n) => {
    const q = indexedDB.open('live-chat', 1);
    q.onupgradeneeded = () => { for (const s of ['files', 'blobs', 'gone']) q.result.createObjectStore(s, { keyPath: 'id' }).createIndex('room', 'room'); };
    q.onsuccess = () => y(q.result); q.onerror = () => { db = null; n(q.error); };
  });
  const run = async (stores, mode, f) => { const d = await open(); return new Promise((y, n) => { const t = d.transaction(stores, mode); let out; const r = f(t, v => out = v); if (r) r.onsuccess = () => out = r.result; t.oncomplete = () => y(out); t.onerror = t.onabort = () => n(t.error); }); };
  const ALL = ['files', 'blobs', 'gone'];
  return {
    save: (meta, blob) => run(['files', 'blobs'], 'readwrite', t => { t.objectStore('files').put(meta); t.objectStore('blobs').put({ id: meta.id, room: meta.room, blob }); }),
    note: (id, change) => run('files', 'readwrite', t => { const s = t.objectStore('files'), q = s.get(id); q.onsuccess = () => { if (q.result) s.put({ ...q.result, ...change }); }; }),
    async load(room) {
      const metas = await run('files', 'readonly', t => t.objectStore('files').index('room').getAll(room)), out = [];
      for (const m of metas) {
        if (m.expires_at && new Date(m.expires_at) <= Date.now()) { await this.drop(m.id); continue; }
        const b = await run('blobs', 'readonly', t => t.objectStore('blobs').get(m.id)); if (b?.blob) out.push({ ...m, blob: b.blob });
      }
      return out;
    },
    drop: id => run(['files', 'blobs'], 'readwrite', t => { t.objectStore('files').delete(id); t.objectStore('blobs').delete(id); }),
    bury: (id, room) => run('gone', 'readwrite', t => { t.objectStore('gone').put({ id, room, at: Date.now() }); }),
    graves: room => run('gone', 'readonly', t => t.objectStore('gone').index('room').getAll(room)),
    /* Clears everything past its time, and everything from chats this person is no longer in */
    async sweep(rooms) {
      const now = Date.now(), kill = (await run('files', 'readonly', t => t.objectStore('files').getAll())).filter(m => (m.expires_at && new Date(m.expires_at) <= now) || (rooms && !rooms.includes(m.room)));
      for (const m of kill) await this.drop(m.id);
      await run('gone', 'readwrite', t => { const s = t.objectStore('gone'), q = s.getAll(); q.onsuccess = () => q.result.forEach(g => { if (now - g.at > 30 * 864e5 || (rooms && !rooms.includes(g.room))) s.delete(g.id); }); });
    },
  };
})();
