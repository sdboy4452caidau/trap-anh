/* Chuyển MOV (iPhone) sang MP4 và chia/ghép video dài mà không nén lại.
   split(blob, max) -> [Blob mp4]; join([Blob]) -> Blob mp4 */
const Mp4 = (() => {
  const td = new TextDecoder('latin1');
  const read = async (b, o, n) => new DataView(await b.slice(o, o + n).arrayBuffer());
  const typ = (v, o) => td.decode(new Uint8Array(v.buffer, v.byteOffset + o, 4));
  const kids = (v, from = 0) => {
    const out = {}; let o = from;
    while (o + 8 <= v.byteLength) {
      const n = v.getUint32(o) || v.byteLength - o; if (n < 8 || o + n > v.byteLength) break;
      (out[typ(v, o + 4)] ||= []).push(new DataView(v.buffer, v.byteOffset + o + 8, n - 8)); o += n;
    }
    return out;
  };
  const bytes = v => new Uint8Array(v.buffer, v.byteOffset, v.byteLength);

  async function parse(blob) {
    let o = 0, moov;
    while (o + 8 <= blob.size) {
      const h = await read(blob, o, 16); let n = h.getUint32(0), hd = 8;
      if (n === 1) { n = Number(h.getBigUint64(8)); hd = 16; } else if (!n) n = blob.size - o;
      if (typ(h, 4) === 'moov') { moov = await read(blob, o + hd, n - hd); break; }
      if (n < 8) break; o += n;
    }
    if (!moov) throw new Error('Không đọc được cấu trúc video');
    const m = kids(moov), mts = m.mvhd[0].getUint32(m.mvhd[0].getUint8(0) ? 20 : 12);
    const T = (m.trak || []).map(t => track(kids(t), mts, blob)).filter(Boolean);
    const video = T.find(t => t.kind === 'vide' && t.s.length);
    const sounds = T.filter(t => t.kind === 'soun' && t.s.length);
    const audio = sounds.find(t => /mp4a|ac-3|ec-3/.test(t.code));
    if (!video) throw new Error('Video này không có phần hình đọc được');
    if (sounds.length && !audio) throw new Error('Âm thanh của video này chưa được hỗ trợ');
    return { video, audio };
  }

  function track(t, mts, src) {
    const md = kids(t.mdia[0]), kind = typ(md.hdlr[0], 8);
    if (kind !== 'vide' && kind !== 'soun') return null;
    const h = md.mdhd[0], ts = h.getUint32(h.getUint8(0) ? 20 : 12);
    const st = kids(kids(md.minf[0]).stbl ? kids(md.minf[0]).stbl[0] : md.minf[0]);
    const tk = t.tkhd[0], geo = bytes(tk).slice(tk.byteLength - 44); // ma trận xoay + rộng + cao
    const d = st.stsd[0], en = d.getUint32(8), code = typ(d, 12);
    const entry = bytes(d).slice(8, 8 + en);
    let delay = 0, start = 0;
    const el = t.edts && kids(t.edts[0]).elst?.[0];
    if (el) {
      const v1 = el.getUint8(0), n = el.getUint32(4), w = v1 ? 20 : 12;
      for (let i = 0; i < n; i++) {
        const p = 8 + i * w, dur = v1 ? Number(el.getBigUint64(p)) : el.getUint32(p),
          mt = v1 ? Number(el.getBigInt64(p + 8)) : el.getInt32(p + 4);
        if (mt < 0) delay += dur / mts; else { start = mt; break; }
      }
    }
    const z = st.stsz?.[0], count = z ? z.getUint32(8) : 0, fix = z ? z.getUint32(4) : 0, s = [];
    const runs = (b, f) => { if (b) for (let i = 0, k = 0, n = b.getUint32(4); i < n; i++) for (let c = b.getUint32(8 + i * 8); c-- && k < count;) f(k++, b.getInt32(12 + i * 8)); };
    for (let i = 0; i < count; i++) s.push({ src, size: fix || z.getUint32(12 + i * 4), dur: 0, cto: 0, key: !st.stss });
    runs(st.stts?.[0], (i, v) => s[i].dur = v); runs(st.ctts?.[0], (i, v) => s[i].cto = v);
    if (st.stss) for (let i = 0, n = st.stss[0].getUint32(4); i < n; i++) { const k = s[st.stss[0].getUint32(8 + i * 4) - 1]; if (k) k.key = true; }
    const c64 = st.co64?.[0], co = c64 || st.stco?.[0], sc = st.stsc?.[0];
    if (co && sc) {
      const nc = co.getUint32(4), ns = sc.getUint32(4); let k = 0, r = 0;
      for (let c = 1; c <= nc; c++) {
        while (r + 1 < ns && sc.getUint32(8 + (r + 1) * 12) <= c) r++;
        let off = c64 ? Number(co.getBigUint64(8 + (c - 1) * 8)) : co.getUint32(8 + (c - 1) * 4);
        for (let j = sc.getUint32(12 + r * 12); j-- && k < count;) { s[k].off = off; off += s[k++].size; }
      }
    }
    let dts = 0;
    for (const x of s) { x.at = (dts + x.cto - start) / ts + delay; x.len = x.dur / ts; dts += x.dur; }
    return { kind, code, ts, geo, entry: kind === 'soun' && code === 'mp4a' ? isoAudio(entry) : entry, s: s.filter(x => x.off !== undefined) };
  }

  // Mô tả âm thanh kiểu QuickTime (v1/v2, esds nằm trong 'wave') -> kiểu MP4
  function isoAudio(e) {
    const v = new DataView(e.buffer, e.byteOffset, e.byteLength), ver = v.getUint16(16);
    let p = -1; for (let i = 36; i + 8 < e.length; i++) if (e[i] === 101 && e[i + 1] === 115 && e[i + 2] === 100 && e[i + 3] === 115) { p = i - 4; break; }
    if (p < 0) throw new Error('Âm thanh của video này chưa được hỗ trợ');
    const es = e.slice(p, p + v.getUint32(p)), ch = ver === 2 ? v.getUint32(48) : v.getUint16(24), rate = ver === 2 ? v.getFloat64(40) : v.getUint32(32) >>> 16;
    return box('mp4a', [0, 0, 0, 0, 0, 0, 0, 1], new Uint8Array(8), u16(ch, 16, 0, 0), u32(rate * 65536), es);
  }

  const u32 = (...a) => { const v = new DataView(new ArrayBuffer(a.length * 4)); a.forEach((x, i) => v.setUint32(i * 4, x >>> 0)); return bytes(v); };
  const u16 = (...a) => { const v = new DataView(new ArrayBuffer(a.length * 2)); a.forEach((x, i) => v.setUint16(i * 2, x)); return bytes(v); };
  const cat = l => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of l) { r.set(x, o); o += x.length; } return r; };
  const box = (t, ...p) => { const b = cat(p.map(x => x instanceof Uint8Array ? x : Uint8Array.from(x))); return cat([u32(b.length + 8), Uint8Array.from(t, c => c.charCodeAt(0)), b]); };
  const full = (t, vf, ...p) => box(t, u32(vf), ...p);
  const rle = (l, f) => { const r = []; for (const x of l) { const v = f(x), e = r[r.length - 1]; if (e && e[1] === v) e[0]++; else r.push([1, v]); } return nums([r.length, ...r.flat()]); };

  function build(tracks, t0) {
    const all = tracks.flatMap((t, i) => t.s.map(x => ({ x, i })));
    const order = new Map(); all.forEach(a => order.has(a.x.src) || order.set(a.x.src, order.size));
    all.sort((a, b) => order.get(a.x.src) - order.get(b.x.src) || a.x.off - b.x.off);
    const ch = tracks.map(() => []), ranges = []; let pos = 0, last = -1;
    for (const { x, i } of all) {
      const r = ranges[ranges.length - 1];
      if (r && r.src === x.src && r.end === x.off) r.end += x.size; else ranges.push({ src: x.src, from: x.off, end: x.off + x.size });
      if (last !== i) ch[i].push({ pos, n: 0 }); ch[i][ch[i].length - 1].n++; last = i; pos += x.size;
    }
    const sec = tracks.map(t => t.s.reduce((n, x) => n + x.dur, 0) / t.ts), dur = Math.round(Math.max(...sec) * 1000);
    const moov = base => box('moov', full('mvhd', 0, u32(0, 0, 1000, dur, 0x10000, 0x1000000, 0, 0, 0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000, 0, 0, 0, 0, 0, 0, tracks.length + 1)),
      ...tracks.map((t, i) => {
        const v = t.kind === 'vide', D = Math.round(sec[i] * 1000), gap = t.s[0].at - t0;
        const skip = Math.max(0, Math.round(-gap * t.ts)) + t.s[0].cto, neg = t.s.some(x => x.cto < 0);
        const ed = gap > .001 ? u32(2, Math.round(gap * 1000), 0xffffffff, 0x10000, D, t.s[0].cto, 0x10000) : u32(1, D, skip, 0x10000);
        const sc = []; ch[i].forEach((c, k) => { if (!k || c.n !== ch[i][k - 1].n) sc.push(k + 1, c.n, 1); });
        return box('trak', full('tkhd', 3, u32(0, 0, i + 1, 0, D, 0, 0), u16(0, 0, v ? 0 : 256, 0), t.geo), box('edts', full('elst', 0, ed)),
          box('mdia', full('mdhd', 0, u32(0, 0, t.ts, t.s.reduce((n, x) => n + x.dur, 0), 0x55c40000)),
            full('hdlr', 0, u32(0), Uint8Array.from(t.kind, c => c.charCodeAt(0)), u32(0, 0, 0), [0]),
            box('minf', v ? full('vmhd', 1, u32(0, 0)) : full('smhd', 0, u32(0)), box('dinf', full('dref', 0, u32(1), full('url ', 1))),
              box('stbl', full('stsd', 0, u32(1), t.entry), full('stts', 0, rle(t.s, x => x.dur)),
                ...(t.s.some(x => x.cto) ? [full('ctts', neg ? 0x1000000 : 0, rle(t.s, x => x.cto))] : []),
                ...(v && t.s.some(x => !x.key) ? [full('stss', 0, u32(t.s.filter(x => x.key).length), nums(t.s.flatMap((x, k) => x.key ? [k + 1] : [])))] : []),
                full('stsz', 0, u32(0, t.s.length), nums(t.s.map(x => x.size))), full('stsc', 0, u32(sc.length / 3), nums(sc)),
                full('stco', 0, u32(ch[i].length), nums(ch[i].map(c => c.pos + base)))))));
      }));
    const ft = box('ftyp', Uint8Array.from('isom\0\0\2\0isomiso2mp41', c => c.charCodeAt(0)));
    const mv = moov(ft.length + moov(0).length + 8);
    return new Blob([ft, mv, u32(pos + 8), 'mdat', ...ranges.map(r => r.src.slice(r.from, r.end))], { type: 'video/mp4' });
  }
  const nums = a => { const v = new DataView(new ArrayBuffer(a.length * 4)); for (let i = 0; i < a.length; i++) v.setUint32(i * 4, a[i]); return bytes(v); };

  async function split(blob, max) {
    const { video, audio } = await parse(blob), gops = [];
    for (const x of video.s) { if (x.key || !gops.length) gops.push({ s: [], size: 0, at: x.at }); const g = gops[gops.length - 1]; g.s.push(x); g.size += x.size; }
    const aRate = audio ? audio.s.reduce((n, x) => n + x.size, 0) / Math.max(1, audio.s.reduce((n, x) => n + x.len, 0)) : 0;
    const parts = [];
    for (const g of gops) {
      const p = parts[parts.length - 1], sz = g.size + g.s.reduce((n, x) => n + x.len, 0) * aRate + g.s.length * 40;
      if (p && p.size + sz <= max) { p.s.push(...g.s); p.size += sz; } else parts.push({ s: [...g.s], size: sz, at: g.at });
    }
    return parts.map((p, i) => {
      const end = parts[i + 1]?.at ?? Infinity, tr = [{ ...video, s: p.s }];
      if (audio) { const s = audio.s.filter(x => (i === 0 || x.at + x.len > p.at) && x.at < end); if (s.length) tr.push({ ...audio, s }); }
      return build(tr, i ? p.at : Math.min(p.at, 0) || p.at);
    });
  }
  async function join(blobs) {
    const ps = []; for (const b of blobs) ps.push(await parse(b));
    const mk = k => ps[0][k] && { ...ps[0][k], s: ps.flatMap((p, i) => (p[k]?.s || []).filter(x => !i || k === 'video' || x.at > -x.len / 2)) };
    return build([mk('video'), mk('audio')].filter(Boolean), ps[0].video.s[0].at);
  }
  return { split, join };
})();
if (typeof module !== 'undefined') module.exports = Mp4;
