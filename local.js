/* Kho lưu trên máy (IndexedDB) khi app chạy ngoài Claude, ví dụ trên GitHub Pages.
   Mỗi người có kho riêng trong trình duyệt của mình; không có gì được gửi lên mạng. */
if (!self.claude?.use) {
  const urls = new Map(), subs = new Set(), docs = new Map(); let bytes = 0;
  const wrap = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const fail = e => { throw { code: /Quota/i.test(e?.name) ? 'quota_exceeded' : 'store_error', message: e?.message || String(e) }; };
  const ready = (async () => {
    const q = indexedDB.open('trap-anh', 1); q.onupgradeneeded = () => { q.result.createObjectStore('docs'); q.result.createObjectStore('files'); };
    const d = await wrap(q);
    const all = async n => { const s = d.transaction(n).objectStore(n), [k, v] = await Promise.all([wrap(s.getAllKeys()), wrap(s.getAll())]); return k.map((x, i) => [x, v[i]]); };
    for (const [k, v] of await all('docs')) docs.set(k, v);
    for (const [k, v] of await all('files')) { urls.set(k, { url: URL.createObjectURL(v), size: v.size }); bytes += v.size; }
    navigator.storage?.persist?.().catch(() => {}); return d;
  })();
  const write = async (n, f) => { const d = await ready; try { await new Promise((ok, no) => { const t = d.transaction(n, 'readwrite'); f(t.objectStore(n)); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); } catch (e) { fail(e); } };
  const bus = 'BroadcastChannel' in self ? new BroadcastChannel('trap-anh') : null;
  const id = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => (x % 36).toString(36)).join('');
  const meta = { fromCache: false, hasPendingWrites: false };
  const snap = p => { const v = docs.get(p); return { id: p.split('/').pop(), exists: v !== undefined, data: () => v, metadata: meta }; };
  const fire = p => { for (const s of subs) if (s.doc === p) s.next(snap(p)); else if (s.col && p.startsWith(s.col + '/')) s.next({ metadata: meta, docChanges: () => [{ type: docs.has(p) ? 'modified' : 'removed', doc: snap(p) }] }); };
  const save = async (p, v) => { v = JSON.parse(JSON.stringify(v)); await write('docs', s => s.put(v, p)); docs.set(p, v); fire(p); bus?.postMessage(1); };
  const doc = p => ({ id: p.split('/').pop(), path: p, get: async () => (await ready, snap(p)), set: v => save(p, v), update: async v => save(p, { ...docs.get(p), ...v }),
    delete: async () => { await write('docs', s => s.delete(p)); docs.delete(p); fire(p); bus?.postMessage(1); },
    onSnapshot: (next, err) => { const s = { doc: p, next }; ready.then(() => { subs.add(s); next(snap(p)); }, e => err?.({ code: 'unavailable', message: String(e) })); return () => subs.delete(s); } });
  const collection = c => ({ path: c, doc: i => doc(c + '/' + (i || id())),
    onSnapshot: (next, err) => { const s = { col: c, next }; ready.then(() => { subs.add(s); next({ metadata: meta, docChanges: () => [...docs.keys()].filter(k => k.startsWith(c + '/')).map(k => ({ type: 'added', doc: snap(k) })) }); }, e => err?.({ code: 'unavailable', message: String(e) })); return () => subs.delete(s); } });
  // Hai tab cùng mở: tab đang ẩn tải lại để không ghi đè dữ liệu mới
  let stale = false; if (bus) bus.onmessage = () => { if (document.hidden) stale = true; }; document.addEventListener('visibilitychange', () => { if (!document.hidden && stale) location.reload(); });
  const caps = {
    user: { id: async () => 'local' }, db: { doc, collection },
    assets: {
      upload: async (b, o = {}) => { const i = id() + id(), f = new Blob([await b.arrayBuffer()], { type: o.type || b.type }); await write('files', s => s.put(f, i)); urls.set(i, { url: URL.createObjectURL(f), size: f.size }); bytes += f.size; return { id: i, url: urls.get(i).url, sizeBytes: f.size, contentType: f.type }; },
      list: async () => { await ready; const q = await navigator.storage?.estimate?.().catch(() => null); return { assets: [], usage: { files: urls.size, bytes, maxBytes: q?.quota ? Math.max(bytes, q.quota - (q.usage || 0) + bytes) : 0 } }; },
      delete: async i => { const u = urls.get(i); await write('files', s => s.delete(i)); if (u) { URL.revokeObjectURL(u.url); bytes -= u.size; urls.delete(i); } return { deleted: !!u }; }
    },
    downloads: { save: async ({ filename, data }) => {
      const f = new File([data], filename, { type: data.type });
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return { status: 'saved' }; } catch (e) { if (e.name === 'AbortError') throw { code: 'declined' }; }
      const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); return { status: 'saved' };
    } }
  };
  self.TRAP_LOCAL = { url: i => urls.get(i)?.url || '' };
  self.claude = { use: async n => { if (!caps[n]) return null; if (n === 'db') await ready.catch(() => {}); return caps[n]; } };
}
