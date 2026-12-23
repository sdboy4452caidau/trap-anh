{
const $ = i => document.getElementById(i), MB = 1048576, CAP = 32 * MB, DAY = 864e5;
const P = {
  bin2: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11.500l4 4M14 11.500l-4 4',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', dots: 'M5 12h.01M12 12h.01M19 12h.01',
  album: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', img: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9h.01', all: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3M12 15v2', open: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 7.500-2M12 15v2',
  heart: 'M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-2.700A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11z', move: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 13h6M12.500 10.500L15 13l-2.500 2.500', save: 'M12 4v11M7.500 11L12 15.500 16.500 11M5 20h14', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  cam: 'M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z', edit: 'M5 19l1-4L16 5l3 3L9 18z', find: 'M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM16 16l4 4', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4', back2: 'M9 7l-5 5 5 5M4 12h9M20 6v12', play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', share: 'M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2', copy: 'M9 8h11v13H9zM5 16H4V3h11v2', sort: 'M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3', del: 'M9 6h11v12H9l-6-6zM13 10l4 4M17 10l-4 4'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const LOCAL = self.TRAP_LOCAL, blob = id => LOCAL ? LOCAL.url(id) : '/_blob/' + encodeURIComponent(id);
const nf = n => Number(n).toLocaleString(loc()), size = b => b >= 1024 * MB ? (b / 1024 / MB).toLocaleString(loc(), { maximumFractionDigits: 1 }) + ' GB' : b >= MB ? nf(Math.round(b / MB)) + ' MB' : nf(Math.max(1, Math.round(b / 1024))) + ' KB';
const clock = s => (s = Math.round(s), `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`);
const wait = ms => new Promise(r => setTimeout(r, ms));

const S = { alb: new Map(), it: new Map(), set: null, gotSet: false, gotA: false, gotI: false, tab: 'alb', at: null, filt: 'all', q: '', sel: null, un: new Set(), locked: true, show: 180, picking: false, usage: null };
let db, assets, dl, base;

/* ---------- Dữ liệu ---------- */
const col = n => db.collection(`${base}/vault/${n}`), setDoc = () => db.doc(`${base}/settings`);
async function put(f) { // thử lại một lần khi máy chủ bận
  for (let n = 0; ; n++) try { return await f(); } catch (e) { if (n > 2 || !/unavailable|resource_exhausted|rate_limited/.test(e?.code || '')) throw e; await wait(700 * 2 ** n + Math.random() * 400); }
}
async function pool(list, k, f) { let i = 0, bad = 0; await Promise.all(Array.from({ length: k }, async () => { while (i < list.length) { const x = list[i++]; try { await f(x); } catch (e) { bad++; console.warn(e); } } })); return bad; }
const why = e => ({ quota_or_state: tr('Kho đã đầy. Hãy xóa bớt trong Thùng rác rồi thử lại.'), quota_exceeded: tr('Kho đã đầy. Hãy xóa bớt trong Thùng rác rồi thử lại.'), too_large: tr('Tệp vượt quá 32 MB.'), rate_limited: tr('Máy chủ đang bận, hãy thử lại sau ít phút.'), upstream_auth: tr('Phiên đăng nhập đã hết. Hãy tải lại trang.') })[e?.code] || (e?.message && tr(e.message)) || tr('Có lỗi xảy ra.');

async function hash(pw, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150000 }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[x % 31]).join('');
const seal = async pw => { const s = rnd(16); return { s, h: await hash(pw, s) }; };
const fits = async (pw, l) => !!l && await hash(pw, l.s) === l.h;
const clean = c => c.toUpperCase().replace(/[^A-Z0-9]/g, '');

/* ---------- Cây album: mỗi album chỉ nhớ album cha, nên lồng bao nhiêu cấp cũng được ---------- */
function chain(id) { const r = [], seen = new Set(); while (id && S.alb.has(id) && !seen.has(id)) { seen.add(id); const a = S.alb.get(id); r.unshift(a); id = a.parent; } return r; }
const byName = (a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true });
const live = id => { const c = chain(id); return c.length > 0 && !c.some(a => a.del); };
const isOpen = id => chain(id).every(a => !a.lock || S.un.has(a.id));
let K, I; // con theo cha, mục theo album
function index() {
  K = new Map(); I = new Map();
  for (const a of S.alb.values()) if (!a.del) { const p = a.parent && S.alb.has(a.parent) ? a.parent : ''; (K.get(p) || K.set(p, []).get(p)).push(a); }
  for (const x of S.it.values()) if (!x.del) (I.get(x.album) || I.set(x.album, []).get(x.album)).push(x);
  for (const l of K.values()) l.sort(byName);
}
const kids = id => K.get(id || '') || [];
const under = id => { const r = [], st = [id], seen = new Set(); while (st.length) { const x = st.pop(); if (seen.has(x)) continue; seen.add(x); r.push(x); for (const a of S.alb.values()) if (a.parent === x) st.push(a.id); } return r; };
function order(l) { const s = S.set?.sort || 'new'; return l.sort(s === 'name' ? (a, b) => byName(a, b) : s === 'old' ? (a, b) => a.taken - b.taken : s === 'added' ? (a, b) => b.t - a.t : (a, b) => b.taken - a.taken); }
function cover(id, seen = new Set()) { if (seen.has(id)) return null; seen.add(id); const own = (I.get(id) || []).filter(x => x.thumb); if (own.length) return own.reduce((a, b) => b.t > a.t ? b : a).thumb; for (const k of kids(id)) if (!k.lock || S.un.has(k.id)) { const c = cover(k.id, seen); if (c) return c; } return null; }
function current() { // các mục đang hiện
  if (S.tab === 'alb') return S.at ? order([...(I.get(S.at) || [])]) : [];
  const all = [...S.it.values()].filter(x => !x.del && live(x.album) && isOpen(x.album));
  return order(all.filter(x => S.filt === 'all' || (S.filt === 'fav' ? x.fav : x.kind === S.filt)));
}

/* ---------- Vẽ giao diện ---------- */
function patch(el, list) { // giữ nguyên phần tử không đổi để ảnh không nháy
  const old = new Map([...el.children].map(c => [c.dataset.k, c])); let ref = el.firstElementChild;
  for (const [k, h] of list) {
    let c = old.get(k);
    if (!c || c._h !== h) { const t = document.createElement('template'); t.innerHTML = h; const n = t.content.firstElementChild; n.dataset.k = k; n._h = h; if (c) { if (ref === c) ref = c.nextElementSibling; c.remove(); } c = n; }
    old.delete(k); if (c === ref) ref = ref.nextElementSibling; else el.insertBefore(c, ref);
  }
  old.forEach(c => c.remove());
}
const cell = x => `<button class="it${S.sel?.has(x.id) ? ' on' : ''}" data-i="${x.id}" aria-label="${x.kind === 'video' ? tr('Video') : tr('Ảnh')} ${esc(x.name)}"${S.sel ? ` aria-pressed="${S.sel.has(x.id)}"` : ''}>${x.thumb ? `<img loading="lazy" decoding="async" alt="" src="${blob(x.thumb)}">` : ic(x.kind === 'video' ? 'cam' : 'img')}${x.kind === 'video' ? `<span class="v">${clock(x.dur || 0)}</span>` : ''}${x.fav ? `<span class="h">${ic('heart')}</span>` : ''}${S.sel ? '<span class="c"></span>' : ''}</button>`;
function albRow(a, path) {
  const lk = a.lock && !S.un.has(a.id), n = (I.get(a.id) || []).length, k = kids(a.id).length, c = !lk && cover(a.id);
  const sub = lk ? tr('Đang khóa') : [k && tr`${nf(k)} album con`, (n || !k) && tr`${nf(n)} mục`].filter(Boolean).join(', ');
  return tr`<div class="alb"><button class="go" data-a="${a.id}"><span class="cov${lk ? ' lk' : ''}">${c ? `<img alt="" loading="lazy" src="${blob(c)}">` : ic(lk ? 'lock' : 'album')}</span><span><b>${esc(a.name)}</b><small>${esc(path ? path + ', ' : '')}${sub}</small></span></button><button class="ic" data-m="${a.id}" aria-label="Tùy chọn cho ${esc(a.name)}">${ic('dots')}</button></div>`;
}
const none = (i, b, p, btn = '') => `<div class="none">${ic(i)}<b>${b}</b><p>${p}</p>${btn}</div>`;
let raf; const draw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); };
function shell(kind, html) { const m = $('main'); if (m.dataset.kind !== kind) { m.dataset.kind = kind; m.innerHTML = html; m.scrollTop = 0; } }
function render() {
  if (S.locked) return; index();
  if (S.at && (!live(S.at) || !isOpen(S.at))) S.at = null;
  const c = chain(S.at), here = c[c.length - 1], T = S.tab;
  const title = S.sel ? tr`Đã chọn ${nf(S.sel.size)}` : T === 'alb' ? here?.name || tr('Album') : { all: tr('Bộ sưu tập'), bin: tr('Thùng rác'), set: tr('Cài đặt') }[T];
  const btn = (d, i, l) => `<button data-do="${d}" aria-label="${l}">${ic(i)}</button>`;
  const grid = T === 'all' || (T === 'alb' && here);
  $('head').innerHTML = (S.sel ? tr('<button data-do="selall">Tất cả</button>') : here && T === 'alb' ? btn('up', 'back', tr('Quay lại')) : btn('lock', 'lock', tr('Khóa ngay'))) + `<h1>${esc(title)}</h1>` +
    (S.sel ? '<button data-do="unsel">Xong</button>' : (grid ? btn('sort', 'sort', tr('Sắp xếp')) + (current().length ? tr('<button data-do="sel">Chọn</button>') : '') : '') + (here && T === 'alb' ? btn('albmenu', 'dots', tr('Tùy chọn album')) : ''));
  $('crumb').hidden = !(here && T === 'alb'); const cr = tr`<button data-a="">Album</button>` + c.map(a => `<span aria-hidden="true">›</span><button data-a="${a.id}">${esc(a.name)}</button>`).join('');
  if ($('crumb')._h !== cr) { $('crumb').innerHTML = $('crumb')._h = cr; $('crumb').scrollLeft = 1e5; }
  $('nav').hidden = !!S.sel; $('bar').hidden = !S.sel;
  $('nav').innerHTML = [['alb', 'album', tr('Album')], ['all', 'all', tr('Tất cả')], 0, ['bin', 'trash', tr('Thùng rác')], ['set', 'gear', tr('Cài đặt')]].map(x => x ? `<button data-t="${x[0]}" class="${T === x[0] ? 'on' : ''}"${T === x[0] ? ' aria-current="page"' : ''}>${ic(x[1])}${x[2]}</button>` : tr`<button id="plus" data-do="add" aria-label="Thêm">${ic('plus')}</button>`).join('');
  const none0 = S.sel && !S.sel.size ? ' disabled' : '';
  $('bar').innerHTML = !S.sel ? '' : [['fav', 'heart', tr('Yêu thích')], ['move', 'move', tr('Chuyển')], ['copy', 'copy', tr('Sao chép')], ...(dl ? [['save', 'save', tr('Lưu về máy')]] : []), ['del', 'trash', tr('Xóa')]].map(x => `<button data-b="${x[0]}"${none0}>${ic(x[1])}${x[2]}</button>`).join('');
  $('main').style.setProperty('--n', S.set?.cols || 4);
  if (T === 'bin') return bin(); if (T === 'set') return settings();
  if (T === 'alb') {
    shell('alb' + (S.at || ''), `<div class="wrap">${S.at ? '' : tr`<div class="find">${ic('find')}<input id="q" type="search" placeholder="Tìm album" aria-label="Tìm album" value="${esc(S.q)}" autocomplete="off"></div>`}<div id="albs"></div><div id="grid" style="margin-top:14px"></div><div id="more"></div></div>`);
    const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase(), q = !S.at && norm(S.q.trim());
    const list = q ? [...S.alb.values()].filter(a => live(a.id) && (!a.parent || isOpen(a.parent)) && norm(a.name).includes(q)).sort(byName) : kids(S.at);
    patch($('albs'), list.map(a => [a.id, albRow(a, q && a.parent ? chain(a.parent).map(x => x.name).join(' › ') : '')]));
    const items = current(); patch($('grid'), items.slice(0, S.show).map(x => [x.id, cell(x)]));
    $('more').innerHTML = more(items) || (list.length || items.length ? '' : q ? none('find', tr('Không thấy album nào'), tr('Thử một tên khác.')) : S.at ? none('img', tr('Album đang trống'), tr('Thêm ảnh, video hoặc tạo album con ngay trong album này.'), tr('<button class="btn" data-do="add">Thêm vào album</button>'))
      : S.gotA ? none('album', tr('Tạo album đầu tiên'), tr('Mỗi album chứa được ảnh, video và bao nhiêu album con tùy ý, lồng sâu bao nhiêu cấp cũng được.'), tr('<button class="btn" data-do="newalb">Tạo album</button>')) : none('album', tr('Đang tải album'), tr('Chờ một chút.')));
  } else {
    shell('all', '<div class="wrap"><div class="chips" id="chips"></div><div id="grid"></div><div id="more"></div></div>');
    $('chips').innerHTML = [['all', tr('Tất cả')], ['image', tr('Ảnh')], ['video', tr('Video')], ['fav', tr('Yêu thích')]].map(([k, l]) => `<button data-f="${k}" class="${S.filt === k ? 'on' : ''}" aria-pressed="${S.filt === k}">${l}</button>`).join('');
    const items = current(); patch($('grid'), items.slice(0, S.show).map(x => [x.id, cell(x)]));
    $('more').innerHTML = more(items) || (items.length ? '' : none('all', tr('Chưa có gì ở đây'), tr('Mục trong album đang khóa chỉ hiện sau khi bạn mở khóa album đó.')));
  }
}
const more = l => l.length > S.show ? tr`<button class="btn alt" data-do="more" style="width:100%;margin-top:14px">Xem thêm ${nf(l.length - S.show)} mục</button>` : '';
$('main').addEventListener('scroll', e => { const m = e.target, b = m.querySelector('[data-do=more]'); if (b && m.scrollTop + m.clientHeight > m.scrollHeight - 900) { S.show += 180; draw(); } }, { passive: true });

function binned() {
  const al = [...S.alb.values()].filter(a => a.del && (!a.parent || isOpen(a.parent))), its = [...S.it.values()].filter(x => x.del);
  const vis = its.filter(x => isOpen(x.album)); return { al: al.sort((a, b) => b.del - a.del), vis: vis.sort((a, b) => b.del - a.del), hid: its.length - vis.length };
}
function bin() {
  const { al, vis, hid } = binned(), ago = t => { const d = Math.floor((Date.now() - t) / DAY); return d ? tr`xóa ${nf(d)} ngày trước` : tr('xóa hôm nay'); };
  shell('bin', '<div class="wrap" id="binw"></div>');
  $('binw').innerHTML = !al.length && !vis.length ? none('trash', tr('Thùng rác trống'), hid ? tr`Còn ${nf(hid)} mục thuộc album đang khóa. Mở khóa album để thấy.` : tr('Mục bạn xóa sẽ nằm ở đây cho đến khi bạn xóa hẳn.')) :
    tr`<p style="margin:0 0 6px;color:var(--dim)">Mục ở đây vẫn chiếm dung lượng cho đến khi bạn xóa hẳn.${hid ? tr` Ngoài ra còn ${nf(hid)} mục thuộc album đang khóa.` : ''}</p>` +
    al.map(a => tr`<button class="row" data-ra="${a.id}"><span class="cov lk" style="flex:none;width:52px;height:52px">${ic('album')}</span><span><b>${esc(a.name)}</b><small>Album, ${ago(a.del)}</small></span>${ic('next')}</button>`).join('') +
    (vis.length ? tr`<h2>Ảnh và video (${nf(vis.length)})</h2><div class="grid">${vis.slice(0, 600).map(cell).join('')}</div>` : '') + tr('<button class="btn bad" data-do="empty" style="width:100%;margin-top:22px">Xóa hẳn tất cả</button>');
}
function settings() {
  const s = S.set || {}, u = S.usage, pc = u ? Math.min(100, u.bytes / u.maxBytes * 100) : 0;
  const pick = (id, l, sub, v, o) => `<label class="row" for="${id}"><span>${l}${sub ? `<small>${sub}</small>` : ''}</span><select id="${id}" data-s="${id.slice(2)}">${o.map(([k, t]) => `<option value="${k}"${String(v) === String(k) ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
  shell('set', '<div class="wrap" id="setw" style="max-width:680px"></div>'); if ($('setw').contains(document.activeElement)) return;
  $('setw').innerHTML = tr`<h2 style="margin-top:4px">Dung lượng</h2>${u && LOCAL ? tr`<b style="font-size:26px;line-height:1.2">${size(u.bytes)}</b>${u.maxBytes ? tr` <span style="color:var(--dim)">trên khoảng ${size(u.maxBytes)} trình duyệt cho phép</span><div class="meter"><i style="width:${pc}%"></i></div>` : ''}` : u ? tr`<b style="font-size:26px;line-height:1.2">${size(u.bytes)}</b> <span style="color:var(--dim)">trên ${size(u.maxBytes)}</span><div class="meter"><i style="width:${pc}%"></i></div><small style="color:var(--dim)">${nf(u.files)} trên ${nf(u.maxFiles)} tệp. Mỗi ảnh thường dùng 2 tệp: bản gốc và ảnh xem trước.</small>` : tr('<p style="color:var(--dim)">Đang đo…</p>')}
  <h2>Nhập ảnh</h2>${pick('s-qual', tr('Chất lượng ảnh'), tr('Video luôn giữ nguyên chất lượng'), s.qual || 'full', [['full', tr('Ảnh gốc')], ['lite', tr('Tiết kiệm')]])}
  <h2>Hiển thị</h2><div class="sws" role="group" aria-label="${tr('Màu giao diện')}">${COLORS.map(([k, c, l]) => `<button data-c="${k}" style="background:${c}" class="${(s.color || 'blue') === k ? 'on' : ''}" aria-pressed="${(s.color || 'blue') === k}" aria-label="${tr(l)}"></button>`).join('')}</div>${pick('s-lang', LANG === 'vi' ? 'Ngôn ngữ (Language)' : 'Language (Ngôn ngữ)', '', LANG, [['vi', 'Tiếng Việt'], ['en', 'English']])}${pick('s-cols', tr('Số cột trên điện thoại'), '', s.cols || 4, [[3, tr('3 cột')], [4, tr('4 cột')], [5, tr('5 cột')]])}
  <h2>Bảo mật</h2>${pick('s-auto', tr('Tự khóa khi rời app'), '', s.auto ?? 1, [[0, tr('Ngay lập tức')], [1, tr('Sau 1 phút')], [5, tr('Sau 5 phút')], [15, tr('Sau 15 phút')]])}
  <button class="row" data-do="newpin"><span>Đổi mã PIN</span>${ic('next')}</button><button class="row" data-do="newrec"><span>Tạo mã khôi phục mới<small>Mã cũ sẽ hết hiệu lực</small></span>${ic('next')}</button><button class="row" data-do="lock"><span>Khóa ngay</span>${ic('lock')}</button>
  ${LOCAL ? tr`<p style="color:var(--dim);font-size:15px;margin-top:20px">Ảnh và video chỉ nằm trong trình duyệt trên máy này, không gửi lên mạng. Xóa dữ liệu trình duyệt là mất hết, nên hãy giữ thêm một bản ở nơi khác. Mã PIN chỉ che màn hình, không mã hóa tệp.</p>` : tr`<p style="color:var(--dim);font-size:15px;margin-top:20px">Mã PIN và mật khẩu album che nội dung trên màn hình này. Tệp được lưu cùng trang trong tài khoản Claude của bạn và không được mã hóa bằng mã PIN, vì vậy đừng chia sẻ trang này cho người khác.</p>`}`;
}
const meter = () => assets?.list().then(r => { S.usage = r.usage; if (S.tab === 'set') draw(); }).catch(() => {});

/* ---------- Màu giao diện ---------- */
const COLORS = [['blue', '#2457dc', 'Xanh dương'], ['red', '#8f1d16', 'Đỏ'], ['purple', '#6a35b8', 'Tím'], ['pink', '#b8286b', 'Hồng'], ['teal', '#0b6b74', 'Xanh ngọc'], ['black', '#24262c', 'Đen']];
function setColor(c) { const x = COLORS.find(k => k[0] === c) || COLORS[0]; document.documentElement.dataset.c = x[0]; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = x[1]; try { localStorage.setItem('trap-color', x[0]); } catch {} }
{ let c; try { c = localStorage.getItem('trap-color'); } catch {} setColor(c); }

/* ---------- Hộp thoại ---------- */
let done = null; const D = $('dlg');
const close = v => { const f = done; done = null; if (D.open) D.close(); f?.(v); };
D.addEventListener('cancel', e => { e.preventDefault(); if (!D.dataset.must) close(null); });
D.addEventListener('click', e => { if (e.target === D && !D.dataset.must) close(null); });
function dialog(html, must) { close(null); D.className = ''; D.dataset.must = must ? 1 : ''; D.firstElementChild.innerHTML = html; D.showModal(); D.scrollTop = 0; return new Promise(r => done = r); }
function ask({ t, p, f = [], ok = tr('Lưu'), bad, check, alt, must }) {
  const r = dialog(tr`${bad ? tr`<span class="binic">${ic('bin2')}</span><button class="popx" data-no aria-label="Đóng">${ic('x')}</button>` : ''}<h3 tabindex="-1">${esc(t)}</h3>${p ? `<p>${p}</p>` : ''}${f.map((x, i) => `<label for="f${i}">${x.l}</label>${x.area ? `<textarea id="f${i}" rows="5" placeholder="${esc(x.ph)}"></textarea>` : `<input id="f${i}" type="${x.pw ? 'password' : 'text'}" value="${esc(x.v)}" autocomplete="${x.pw ? 'new-password' : 'off'}" ${x.up ? 'autocapitalize="characters"' : ''} maxlength="200">`}`).join('')}<p class="err" role="alert"></p>${alt ? `<button data-alt style="min-height:44px;text-decoration:underline">${alt}</button>` : ''}<div class="act">${must || bad ? '' : tr('<button class="btn alt" data-no>Hủy</button>')}<button class="btn${bad ? ' bad' : ''}" data-ok>${ok}</button></div>`, must);
  if (bad) D.className = 'pop';
  const go = async () => { const v = f.map((_, i) => $('f' + i).value), b = D.querySelector('[data-ok]'); if (b.disabled) return; b.disabled = true; let e = null; try { e = await check?.(...v); } catch (x) { e = why(x); } if (!b.isConnected) return; b.disabled = false; if (e) D.querySelector('.err').textContent = e; else close(f.length ? v : true); };
  D.querySelector('[data-ok]').onclick = go; const no = D.querySelector('[data-no]'); if (no) no.onclick = () => close(null); const al = D.querySelector('[data-alt]'); if (al) al.onclick = () => close('alt');
  D.querySelectorAll('input').forEach(i => i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } }); (D.querySelector('input,textarea') || D.querySelector('h3')).focus(); return r;
}
function menu(t, list, p) {
  const r = dialog(tr`<h3>${esc(t)}</h3>${p ? `<p>${esc(p)}</p>` : ''}<div class="menu">${list.filter(Boolean).map(([k, i, l, s, bad]) => `<button class="row${bad ? ' bad' : ''}" data-v="${esc(k)}">${ic(i)}<span>${esc(l)}${s ? `<small>${esc(s)}</small>` : ''}</span></button>`).join('')}</div><div class="act"><button class="btn alt" data-v="">Đóng</button></div>`);
  D.querySelectorAll('[data-v]').forEach(b => b.onclick = () => close(b.dataset.v || null)); return r;
}
let tt; const toast = (m, ms = 3200) => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, ms); };
const guard = f => async (...a) => { try { return await f(...a); } catch (e) { console.warn(e); toast(why(e), 5000); } };

/* ---------- Album ---------- */
async function newAlbum(parent) {
  const p = parent && S.alb.get(parent);
  const v = await ask({ t: p ? tr('Album con mới') : tr('Album mới'), p: p ? tr`Nằm trong ${esc(chain(parent).map(a => a.name).join(' › '))}` : '', f: [{ l: tr('Tên album') }], ok: tr('Tạo'), check: n => n.trim() ? '' : tr('Hãy nhập tên album.') });
  if (!v) return null; const ref = col('albums').doc(), a = { name: v[0].trim(), parent: parent || null, t: Date.now() };
  await put(() => ref.set(a)); S.alb.set(ref.id, { ...a, id: ref.id }); draw(); return ref.id;
}
async function manyAlbums(parent) {
  const v = await ask({ t: tr('Tạo nhiều album'), p: tr('Mỗi dòng một album. Dùng dấu / để tạo album con, sâu bao nhiêu cấp cũng được.'), f: [{ l: tr('Danh sách album'), area: 1, ph: tr('Gia đình\nGia đình / Tết / 2026\nGiấy tờ / Xe') }], ok: tr('Tạo'), check: x => x.trim() ? '' : tr('Hãy nhập ít nhất một tên.') });
  if (!v) return; let n = 0; index();
  for (const line of v[0].split('\n')) {
    let at = parent || null;
    for (const name of line.split('/').map(s => s.trim().slice(0, 200)).filter(Boolean)) {
      const had = [...S.alb.values()].find(a => !a.del && (a.parent || null) === at && a.name.toLowerCase() === name.toLowerCase());
      if (had) { at = had.id; continue; }
      const ref = col('albums').doc(), a = { name, parent: at, t: Date.now() }; await put(() => ref.set(a)); S.alb.set(ref.id, { ...a, id: ref.id }); at = ref.id; n++;
    }
  }
  draw(); toast(tr`Đã tạo ${nf(n)} album`);
}
async function unlock(id) {
  const a = S.alb.get(id); if (!a?.lock || S.un.has(id)) return true;
  const r = await ask({ t: tr`Mở khóa ${a.name}`, f: [{ l: tr('Mật khẩu album'), pw: 1 }], ok: tr('Mở khóa'), alt: tr('Quên mật khẩu?'), check: async p => await fits(p, a.lock) ? '' : tr('Mật khẩu chưa đúng.') });
  if (r === 'alt') { const c = await ask({ t: tr('Gỡ mật khẩu album'), p: tr('Nhập mã khôi phục bạn nhận được khi tạo mã PIN.'), f: [{ l: tr('Mã khôi phục'), up: 1 }], ok: tr('Gỡ mật khẩu'), check: async c => await fits(clean(c), S.set.rec) ? '' : tr('Mã khôi phục chưa đúng.') }); if (!c) return false; await put(() => col('albums').doc(id).update({ lock: null })); toast(tr('Đã gỡ mật khẩu album')); return true; }
  if (!r) return false; S.un.add(id); return true;
}
async function reach(id) { for (const a of chain(id)) if (!await unlock(a.id)) return false; return true; } // mở khóa lần lượt từ ngoài vào
const go = guard(async id => { if (id && !await reach(id)) return; S.tab = 'alb'; S.at = id || null; S.q = ''; S.show = 180; S.sel = null; draw(); });
const albMenu = guard(async id => {
  const a = S.alb.get(id); if (!a || !await reach(id)) return; draw();
  const k = await menu(a.name, [I.get(id)?.length && ['play', 'play', tr('Trình chiếu')], ['sub', 'plus', tr('Tạo album con')], ['name', 'edit', tr('Đổi tên')], ['mv', 'move', tr('Chuyển sang album khác')], ['pw', 'lock', a.lock ? tr('Đổi mật khẩu') : tr('Đặt mật khẩu')], a.lock && ['nopw', 'open', tr('Bỏ mật khẩu')], ['del', 'trash', tr('Xóa album'), '', 1]], chain(a.parent).map(x => x.name).join(' › '));
  const doc = col('albums').doc(id);
  if (k === 'play') await slides(order([...(I.get(id) || [])]).map(x => x.id));
  if (k === 'sub') { if (await newAlbum(id)) go(id); }
  if (k === 'name') { const v = await ask({ t: tr('Đổi tên album'), f: [{ l: tr('Tên album'), v: a.name }], check: n => n.trim() ? '' : tr('Hãy nhập tên album.') }); if (v) await put(() => doc.update({ name: v[0].trim() })); }
  if (k === 'mv') { const no = new Set(under(id)), to = await place(tr`Chuyển ${a.name} vào`, no, true); if (to != null) { await put(() => doc.update({ parent: to || null })); toast(tr('Đã chuyển album')); } }
  if (k === 'pw') { const v = await ask({ t: tr('Mật khẩu album'), p: tr('Album con bên trong cũng được che cùng.'), f: [{ l: tr('Mật khẩu'), pw: 1 }, { l: tr('Nhập lại mật khẩu'), pw: 1 }], check: (x, y) => x.length < 4 ? tr('Dùng ít nhất 4 ký tự.') : x !== y ? tr('Hai lần nhập chưa giống nhau.') : '' }); if (v) { const lock = await seal(v[0]); await put(() => doc.update({ lock })); S.un.delete(id); toast(tr('Đã khóa album')); draw(); } }
  if (k === 'nopw') { await put(() => doc.update({ lock: null })); toast(tr('Đã bỏ mật khẩu')); }
  if (k === 'del') { const ids = new Set(under(id)), n = [...S.it.values()].filter(x => !x.del && ids.has(x.album)).length; if (await ask({ t: tr`Xóa ${a.name}?`, p: tr`Album cùng ${nf(ids.size - 1)} album con và ${nf(n)} mục bên trong sẽ vào Thùng rác. Bạn khôi phục được bất cứ lúc nào.`, ok: tr('Xóa'), bad: 1 })) { await put(() => doc.update({ del: Date.now() })); if (ids.has(S.at)) S.at = a.parent || null; draw(); } }
});
async function place(title, not = new Set(), root) { // chọn album đích; '' = ngoài cùng
  index(); const l = [...S.alb.values()].filter(a => live(a.id) && !not.has(a.id) && isOpen(a.id)).map(a => { const p = chain(a.parent).map(x => x.name).join(' › '); return { a, p, k: p ? p + ' › ' + a.name : a.name }; }).sort((x, y) => x.k.localeCompare(y.k, 'vi', { numeric: true }));
  const r = await menu(title, [root && ['root', 'back2', tr('Ngoài cùng'), tr('Không nằm trong album nào')], ['new', 'plus', tr('Album mới')], ...l.map(x => ['=' + x.a.id, 'album', x.a.name, x.p])], [...S.alb.values()].some(a => live(a.id) && !isOpen(a.id)) ? tr('Album đang khóa không có trong danh sách. Mở khóa trước nếu muốn chọn.') : '');
  if (!r) return null; if (r === 'root') return ''; if (r === 'new') return newAlbum(null); return r.slice(1);
}

/* ---------- Nhập ảnh và video ---------- */
const Q = { jobs: [], run: 0, ok: 0, all: 0, bad: [], now: '' };
const load = (el, src, ev, ms = 15000) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error(tr('Không đọc được tệp này'))), ms); el.addEventListener(ev, () => { clearTimeout(t); ok(el); }, { once: true }); el.addEventListener('error', () => { clearTimeout(t); no(new Error(tr('Không đọc được tệp này'))); }, { once: true }); el.src = src; });
const canvas = (src, w, h, W, H, crop) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); if (crop) { const s = Math.min(w, h); g.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, W, H); } else g.drawImage(src, 0, 0, W, H); return c; };
const jpg = (c, q) => new Promise((ok, no) => c.toBlob(b => { c.width = c.height = 0; b ? ok(b) : no(new Error(tr('Không xử lý được ảnh'))); }, 'image/jpeg', q));
async function prepImage(f) {
  const u = URL.createObjectURL(f);
  try {
    const im = await load(new Image(), u, 'load', 30000), w = im.naturalWidth, h = im.naturalHeight, th = await jpg(canvas(im, w, h, 400, 400, 1), .75);
    const raw = /^image\/(jpeg|png|gif|webp)$/.test(f.type) && f.size <= CAP, lite = S.set?.qual === 'lite' && f.type !== 'image/gif'; let out = f;
    if (!raw || lite) { const k = Math.min(1, lite ? 2560 / Math.max(w, h) : Math.sqrt(16e6 / (w * h))), c = await jpg(canvas(im, w, h, Math.round(w * k), Math.round(h * k)), lite ? .82 : .93); if (!raw || c.size < f.size) out = c; }
    return { parts: [out], th, w, h };
  } finally { URL.revokeObjectURL(u); }
}
async function prepVideo(f) {
  const webm = /webm/.test(f.type) || /\.webm$/i.test(f.name);
  const mp4 = f.type === 'video/mp4' || /\.mp4$/i.test(f.name);
  if (webm && f.size > CAP) throw new Error(tr('Video WebM chỉ nhập được tối đa 32 MB'));
  const parts = webm || (mp4 && f.size <= CAP - MB) ? [f] : await Mp4.split(f, 30 * MB);
  const v = document.createElement('video'), u = URL.createObjectURL(parts[0]); v.muted = v.playsInline = true; v.preload = 'auto'; let th = null, w = 0, h = 0, dur = 0;
  try { const p = load(v, u, 'loadeddata', 12000); v.load(); await p; w = v.videoWidth; h = v.videoHeight; dur = v.duration || 0; await new Promise(r => { v.onseeked = r; setTimeout(r, 2500); v.currentTime = Math.min(.3, dur / 3); }); if (w) th = await jpg(canvas(v, w, h, 400, 400, 1), .75); } catch (e) { console.warn(e); } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); }
  if (parts.length > 1) { const o = document.createElement('video'), l = URL.createObjectURL(f); o.preload = 'metadata'; o.muted = true; try { const p = load(o, l, 'loadedmetadata', 8000); o.load(); await p; dur = o.duration; } catch { dur *= parts.length; } o.removeAttribute('src'); URL.revokeObjectURL(l); }
  return { parts, th, w, h, dur, type: webm ? 'video/webm' : 'video/mp4' };
}
async function store(j) {
  const f = j.f, vid = /^video\//.test(f.type) || /\.(mov|mp4|m4v|webm)$/i.test(f.name), made = [];
  if (!vid && !/^image\//.test(f.type) && !/\.(heic|heif|jpe?g|png|gif|webp)$/i.test(f.name)) throw new Error(tr('Chỉ nhận ảnh và video'));
  if (f.type === 'image/svg+xml') throw new Error(tr('Chưa nhận ảnh SVG'));
  const r = await (vid ? prepVideo(f) : prepImage(f));
  try {
    for (const p of r.parts) made.push((await put(() => assets.upload(p, { type: r.type || p.type }))).id);
    const files = [...made]; let thumb = null; if (r.th) { thumb = (await put(() => assets.upload(r.th))).id; made.push(thumb); }
    const ref = col('items').doc(); await put(() => ref.set({ album: j.album, kind: vid ? 'video' : 'image', files, thumb, name: f.name || (vid ? 'video.mp4' : 'anh.jpg'), size: r.parts.reduce((n, p) => n + p.size, 0), type: r.type || r.parts[0].type, w: r.w, h: r.h, dur: r.dur || 0, taken: f.lastModified || Date.now(), t: Date.now(), fav: false }));
  } catch (e) { for (const id of made) assets.delete(id).catch(() => {}); throw e; } // không để tệp mồ côi
}
function upbar() {
  const n = Q.ok + Q.bad.length, el = $('up'); el.hidden = S.locked || !Q.all; if (el.hidden) return;
  const busy = Q.run || Q.jobs.length;
  el.innerHTML = busy ? tr`<b>Đang nhập ${nf(Math.min(n + 1, Q.all))} trên ${nf(Q.all)}</b><br>Giữ app mở cho đến khi xong.<div class="meter"><i style="width:${n / Q.all * 100}%"></i></div>` : tr`<b>${Q.ok ? tr`Đã nhập ${nf(Q.ok)} mục.` : ''} ${nf(Q.bad.length)} mục chưa nhập được</b><br>${[...new Set(Q.bad.map(j => j.why))].slice(0, 3).map(esc).join('<br>')}<br><button data-do="retry">Thử lại</button><button data-do="dismiss">Bỏ qua</button>`;
}
async function imported(n) { // trình duyệt không cho phép trang web xóa trong ứng dụng Ảnh, nên chỉ hướng dẫn
  if (S.set?.tip === 0 || D.open || V || R) return toast(tr`Đã nhập ${nf(n)} mục`);
  if (await ask({ t: tr`Đã nhập ${nf(n)} mục`, p: tr('Bản gốc vẫn còn trong ứng dụng Ảnh. Sau khi kiểm tra ảnh trong kho, bạn mở ứng dụng Ảnh, chọn các ảnh đó rồi bấm thùng rác để xóa.'), ok: 'OK', must: true, alt: tr('Không nhắc lại') }) === 'alt') await conf({ tip: 0 });
}
async function worker() {
  Q.run++;
  while (Q.jobs.length) { const j = Q.jobs.shift(); try { await store(j); Q.ok++; } catch (e) { console.warn(e); j.why = why(e); Q.bad.push(j); if (/quota/.test(e?.code || '')) { Q.jobs.forEach(x => x.why = j.why); Q.bad.push(...Q.jobs.splice(0)); } } upbar(); }
  if (!--Q.run) { meter(); if (!Q.bad.length) { const n = Q.ok; Q.all = Q.ok = 0; if (!S.locked) imported(n); } upbar(); }
}
const addFiles = guard(async files => {
  if (!files.length) return; let to = S.tab === 'alb' ? S.at : null; if (!to) to = await place(tr`Lưu ${nf(files.length)} mục vào`); if (!to) return;
  if (!Q.run) { Q.all = Q.bad.length; Q.ok = 0; } Q.all += files.length; Q.jobs.push(...files.map(f => ({ f, album: to }))); upbar(); while (Q.run < 2 && Q.run < Q.all) worker();
});
for (const id of ['pick', 'cam']) $(id).addEventListener('change', e => { S.picking = false; const l = [...e.target.files]; e.target.value = ''; addFiles(l); });
const choose = id => { S.picking = true; $(id).click(); };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); if (!S.locked && assets) addFiles([...e.dataTransfer.files]); });

/* ---------- Thao tác với mục ---------- */
const upd = async (ids, f) => { const l = [...ids].filter(i => S.it.has(i)); if (l.length > 30) toast(tr`Đang xử lý ${nf(l.length)} mục…`, 60000); const bad = await pool(l, 4, i => put(() => col('items').doc(i).update(f(S.it.get(i))))); if (bad) toast(tr`${nf(bad)} mục chưa cập nhật được. Hãy thử lại.`, 5000); return !bad; };
async function wipe(items, albums = []) { // xóa hẳn: tệp trước, dòng dữ liệu sau
  const gone = new Set(items.map(x => x.id)), used = new Set([...S.it.values()].filter(x => !gone.has(x.id)).flatMap(x => [...x.files, x.thumb]));
  let n = 0; toast(tr`Đang xóa ${nf(items.length)} mục…`, 6e5);
  const bad = await pool(items, 3, async x => { for (const id of new Set([...x.files, x.thumb].filter(f => f && !used.has(f)))) await put(() => assets.delete(id)); await put(() => col('items').doc(x.id).delete()); if (++n % 10 === 0) toast(tr`Đã xóa ${nf(n)} trên ${nf(items.length)}`, 6e5); });
  if (!bad) await pool(albums, 3, id => put(() => col('albums').doc(id).delete())); toast(bad ? tr`${nf(bad)} mục chưa xóa được. Hãy thử lại.` : tr('Đã xóa hẳn')); meter();
}
const act = guard(async (k, ids) => {
  ids = [...ids]; if (!ids.length) return;
  if (k === 'fav') { const on = !ids.every(i => S.it.get(i)?.fav); await upd(ids, () => ({ fav: on })); S.sel = null; }
  if (k === 'move') { const to = await place(tr`Chuyển ${nf(ids.length)} mục vào`); if (!to) return; if (await upd(ids, () => ({ album: to }))) toast(tr('Đã chuyển')); S.sel = null; }
  if (k === 'del') { if (!await ask({ t: ids.length > 1 ? tr`Xóa ${nf(ids.length)} mục?` : tr('Xóa?'), p: ids.length > 1 ? tr('Các mục này sẽ chuyển vào Thùng rác.') : tr('Mục này sẽ chuyển vào Thùng rác.'), ok: tr('Xóa'), bad: 1 })) return; const t = Date.now(); if (await upd(ids, () => ({ del: t }))) toast(tr`Đã đưa ${nf(ids.length)} mục vào Thùng rác`); S.sel = null; }
  if (k === 'copy') { const to = await place(tr`Sao chép ${nf(ids.length)} mục vào`); if (!to) return; const bad = await pool(ids, 4, async i => { const { id, ...x } = S.it.get(i); await put(() => col('items').doc().set({ ...x, album: to, t: Date.now() })); }); toast(bad ? tr`${nf(bad)} mục chưa sao chép được. Hãy thử lại.` : tr('Đã sao chép')); S.sel = null; }
  if (k === 'save') for (const i of ids) await save(S.it.get(i));
  draw();
});
async function save(x) {
  toast(tr('Đang chuẩn bị tệp…'), 6e5); const bl = []; for (const id of x.files) { const r = await fetch(blob(id)); if (!r.ok) throw new Error(tr('Không tải được tệp gốc')); bl.push(await r.blob()); }
  const data = bl.length > 1 ? await Mp4.join(bl) : bl[0], ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'video/webm': 'webm' }[x.type] || 'mp4';
  $('toast').hidden = true; try { await dl.save({ filename: x.name.replace(/\.[^.]*$/, '') + '.' + ext, data }); toast(tr('Đã gửi tệp ra máy')); } catch (e) { if (e?.code === 'declined') throw new Error(tr('Đã hủy lưu')); throw new Error(e?.code === 'host_unavailable' ? tr('Ứng dụng này chưa lưu tệp được. Hãy mở trang trong trình duyệt.') : tr('Chưa lưu được tệp. Hãy thử lại.')); }
}

/* ---------- Xem ảnh, video ---------- */
let V = null;
function view(id) { const l = current().map(x => x.id); V = { l, i: Math.max(0, l.indexOf(id)) }; const el = $('view'); el.hidden = false; $('app').inert = true; el.innerHTML = tr`<div class="top"><button data-v="x" aria-label="Đóng">${ic('back')}</button><span id="vt"></span><i style="width:48px"></i></div><div id="sl" tabindex="0">${l.map(() => '<div></div>').join('')}</div><button class="ar" data-v="prev" aria-label="Mục trước">${ic('back')}</button><button class="ar r" data-v="next" aria-label="Mục tiếp">${ic('next')}</button><div class="bot"><button data-v="share" aria-label="Lưu, chuyển hoặc chia sẻ">${ic('share')}</button><button data-v="play" aria-label="Trình chiếu">${ic('play')}</button><button data-v="fav" id="vf" aria-label="Yêu thích">${ic('heart')}</button><button data-v="info" aria-label="Thông tin">${ic('info')}</button><button data-v="del" aria-label="Xóa">${ic('trash')}</button></div>`;
  const s = $('sl'); s.scrollLeft = V.i * s.clientWidth; fill(); s.focus(); s.addEventListener('scroll', () => { const i = Math.round(s.scrollLeft / s.clientWidth); if (V && i !== V.i && V.l[i]) { V.i = i; fill(); } }, { passive: true }); }
function fill() {
  if (!V) return; const s = $('sl'); [...s.children].forEach((d, i) => {
    const near = Math.abs(i - V.i) <= 1, x = S.it.get(V.l[i]);
    if (!near || !x) { if (d.firstChild) { d.querySelector('video')?.pause(); d.innerHTML = ''; d.className = ''; } return; }
    if (!d.firstChild) { if (x.kind === 'image') d.innerHTML = `<img alt="${esc(x.name)}" src="${blob(x.files[0])}">`; else video(d, x); }
    if (i !== V.i) { d.className = ''; d.querySelector('video')?.pause(); }
  });
  const x = S.it.get(V.l[V.i]); $('vt').textContent = tr`${nf(V.i + 1)} trên ${nf(V.l.length)}`; $('vf').className = x?.fav ? 'fav' : ''; $('vf').setAttribute('aria-pressed', !!x?.fav);
}
function video(d, x) {
  d.innerHTML = `<video controls playsinline preload="metadata"${x.thumb ? ` poster="${blob(x.thumb)}"` : ''}></video>` + (x.files.length > 1 ? tr`<div class="pt"><button aria-label="Đoạn trước">${ic('back')}</button><span></span><button aria-label="Đoạn sau">${ic('next')}</button></div>` : '');
  const v = d.querySelector('video'), n = x.files.length; let k = 0; const set = (i, play) => { k = (i + n) % n; v.src = blob(x.files[k]); const s = d.querySelector('.pt span'); if (s) s.textContent = tr`Đoạn ${k + 1} trên ${n}`; if (play) v.play().catch(() => {}); };
  set(0); v.onended = () => k < n - 1 && set(k + 1, 1); const b = d.querySelectorAll('.pt button'); if (b.length) { b[0].onclick = () => set(k - 1, 1); b[1].onclick = () => set(k + 1, 1); }
}
const shut = () => { $('view').querySelectorAll('video').forEach(v => v.pause()); $('view').hidden = true; $('view').innerHTML = ''; V = null; $('app').inert = S.locked; draw(); };
const step = n => { const s = $('sl'); s.scrollTo({ left: (V.i + n) * s.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
const drop = id => { if (!V) return; const i = V.l.indexOf(id); if (i < 0) return; V.l.splice(i, 1); if (!V.l.length) return shut(); $('sl').children[i].remove(); V.i = Math.min(V.i, V.l.length - 1); $('sl').scrollLeft = V.i * $('sl').clientWidth; fill(); };
$('view').addEventListener('click', guard(async e => {
  const b = e.target.closest('[data-v]'); if (!b || !V) return; const k = b.dataset.v, id = V.l[V.i], x = S.it.get(id);
  if (k === 'x') shut(); else if (k === 'prev') step(-1); else if (k === 'next') step(1); else if (!x) return;
  else if (k === 'fav') await put(() => col('items').doc(id).update({ fav: !x.fav })); else if (k === 'play') await slides(V.l, id);
  else if (k === 'share') { const c = await menu(x.name, [dl && ['save', 'save', tr('Lưu hoặc chia sẻ'), tr('Trên iPhone: lưu vào Ảnh, Tệp, AirDrop, Tin nhắn')], ['move', 'move', tr('Chuyển sang album khác')], ['copy', 'copy', tr('Sao chép sang album khác')]]); if (c === 'save') await save(x); if (c === 'copy') await act('copy', [id]); if (c === 'move') { const at = x.album; await act('move', [id]); if (S.it.get(id)?.album !== at && S.tab === 'alb') drop(id); } }
  else if (k === 'info') await menu(x.name, [['', x.kind === 'video' ? 'cam' : 'img', x.w ? tr`${nf(x.w)} × ${nf(x.h)}` : tr('Không rõ kích thước'), size(x.size) + (x.dur ? ', ' + clock(x.dur) : '')], ['', 'info', new Date(x.taken).toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short' }), tr('Ngày của tệp gốc')], ['', 'album', chain(x.album).map(a => a.name).join(' › ')]]);
  else if (k === 'del') { await act('del', [id]); if (S.it.get(id)?.del) drop(id); }
}));
$('view').addEventListener('dblclick', e => { if (e.target.tagName === 'IMG') { const d = e.target.parentNode; d.classList.toggle('z'); if (d.classList.contains('z')) { d.scrollLeft = (d.scrollWidth - d.clientWidth) / 2; d.scrollTop = (d.scrollHeight - d.clientHeight) / 2; } } });
addEventListener('resize', () => { if (V) $('sl').scrollLeft = V.i * $('sl').clientWidth; });
addEventListener('keydown', e => { if (S.locked) { if (D.open) return; if (/^\d$/.test(e.key)) key(e.key); if (e.key === 'Backspace') key('del'); if (e.key === 'Enter') key('ok'); return; } if (R && !D.open) { if (e.key === 'Escape') stop(); if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); if (e.key === ' ') { e.preventDefault(); toggle(); } return; } if (!V || D.open || e.target.tagName === 'VIDEO') return; if (e.key === 'Escape') shut(); if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } });

/* ---------- Trình chiếu ---------- */
let R = null; // danh sách đang chiếu
async function slides(ids, from) {
  const o = { sec: 5, shuf: false, loop: true, vid: true, ...S.set?.slide }, sw = (k, l) => `<label class="row" for="o-${k}"><span>${l}</span><input class="sw" type="checkbox" role="switch" id="o-${k}"${o[k] ? ' checked' : ''}></label>`;
  const p = dialog(tr`<h3>Trình chiếu</h3><label class="row" for="o-sec"><span>Mỗi ảnh hiện</span><select id="o-sec">${[2, 3, 5, 8, 10, 15, 30].map(n => tr`<option value="${n}"${n === o.sec ? ' selected' : ''}>${n} giây</option>`).join('')}</select></label>${sw('shuf', tr('Trộn ngẫu nhiên'))}${sw('loop', tr('Lặp lại'))}${sw('vid', tr('Chiếu cả video'))}<p class="err" role="alert"></p><div class="act"><button class="btn alt" id="o-no">Hủy</button><button class="btn" id="o-go">Bắt đầu</button></div>`);
  $('o-no').onclick = () => close(null);
  $('o-go').onclick = () => { const n = { sec: +$('o-sec').value }; for (const k of ['shuf', 'loop', 'vid']) n[k] = $('o-' + k).checked; const l = ids.filter(i => n.vid || S.it.get(i)?.kind === 'image'); if (!l.length) return void (D.querySelector('.err').textContent = tr('Không có ảnh nào để chiếu.')); close({ n, l }); };
  const v = await p; if (!v || S.locked) return;
  let l = [...v.l]; if (v.n.shuf) { for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } if (l.includes(from)) l = [from, ...l.filter(x => x !== from)]; }
  $('view').querySelectorAll('video').forEach(x => x.pause());
  R = { l, i: Math.max(0, l.indexOf(from)), o: v.n, on: true, run: 0, wake: null }; const el = $('show'); el.hidden = false; el.className = ''; $('app').inert = $('view').inert = true;
  el.innerHTML = tr`<div class="top"><button data-r="x" aria-label="Đóng">${ic('x')}</button><span id="rt"></span><i style="width:48px"></i></div><div class="bot"><button data-r="prev" aria-label="Mục trước">${ic('back')}</button><button data-r="go" id="rg"></button><button data-r="next" aria-label="Mục tiếp">${ic('next')}</button></div>`;
  navigator.wakeLock?.request('screen').then(w => R ? R.wake = w : w.release()).catch(() => {});
  if (JSON.stringify(o) !== JSON.stringify(v.n)) conf({ slide: v.n }).catch(e => console.warn(e));
  frame(); hush();
}
let rq, rh; const hush = () => { const el = $('show'); el.classList.remove('q'); clearTimeout(rh); rh = setTimeout(() => R?.on && el.classList.add('q'), 2500); };
const tick = () => { clearTimeout(rq); if (R?.on) rq = setTimeout(() => turn(1, true), R.o.sec * 1000); };
const state = () => { $('rg').innerHTML = ic(R.on ? 'pause' : 'play'); $('rg').ariaLabel = R.on ? tr('Tạm dừng') : tr('Chiếu tiếp'); $('rt').textContent = tr`${nf(R.i + 1)} trên ${nf(R.l.length)}`; };
function turn(d, auto) { if (!R) return; const n = R.l.length; if (auto && !R.o.loop && R.i === n - 1) { R.on = false; clearTimeout(rq); state(); return hush(); } R.i = (R.i + d + n) % n; frame(); }
function frame() {
  clearTimeout(rq); const me = ++R.run, x = S.it.get(R.l[R.i]), el = $('show'), box = document.createElement('div'); box.className = 'fr'; state();
  const swap = () => { if (!R || R.run !== me) return false; const old = [...el.querySelectorAll('.fr')]; el.prepend(box); old.forEach(o => { o.querySelector('video')?.pause(); o.classList.add('out'); setTimeout(() => o.remove(), 600); }); return true; };
  if (!x || x.del) { swap(); return tick(); }
  if (x.kind === 'video') { // chiếu hết video rồi mới sang mục sau
    const v = document.createElement('video'); let k = 0; v.playsInline = true; if (x.thumb) v.poster = blob(x.thumb); box.append(v); swap();
    const part = () => { v.src = blob(x.files[k]); if (R.on) v.play().catch(() => { v.muted = true; return v.play(); }).catch(() => { if (R?.run === me) tick(); }); };
    v.onended = () => { if (R?.run !== me) return; if (++k < x.files.length) part(); else turn(1, true); }; v.onerror = () => { if (R?.run === me) tick(); }; part();
  } else {
    const im = new Image(); im.alt = x.name; im.onload = im.onerror = () => { if (swap()) tick(); }; im.src = blob(x.files[0]); box.append(im);
  }
  const nx = S.it.get(R.l[(R.i + 1) % R.l.length]); if (nx?.kind === 'image') new Image().src = blob(nx.files[0]);
}
function toggle(on = !R.on) { R.on = on; state(); hush(); const v = $('show').querySelector('.fr:not(.out) video'); if (v) { if (!on) { v.pause(); clearTimeout(rq); } else if (v.ended) turn(1, true); else v.play().catch(() => {}); } else if (on && !R.o.loop && R.i === R.l.length - 1) { R.i = 0; frame(); } else on ? tick() : clearTimeout(rq); }
function stop() { if (!R) return; clearTimeout(rq); clearTimeout(rh); const id = R.l[R.i]; R.wake?.release().catch(() => {}); R = null; $('show').querySelectorAll('video').forEach(v => v.pause()); $('show').hidden = true; $('show').innerHTML = ''; $('view').inert = false; $('app').inert = S.locked || !!V; if (V && V.l.includes(id)) { V.i = V.l.indexOf(id); $('sl').scrollLeft = V.i * $('sl').clientWidth; fill(); } }
$('show').addEventListener('click', e => { if (!R) return; const k = e.target.closest('[data-r]')?.dataset.r; if (k === 'x') return stop(); if (k === 'go') toggle(); else if (k) { turn(k === 'next' ? 1 : -1); hush(); } else if ($('show').classList.contains('q')) hush(); else if (R.on) $('show').classList.add('q'); });

/* ---------- Bấm nút ---------- */
const DO = {
  up: () => go(S.alb.get(S.at)?.parent), lock: () => lock(), more: () => { S.show += 180; draw(); }, albmenu: () => albMenu(S.at),
  sel: () => { S.sel = new Set(); draw(); }, unsel: () => { S.sel = null; draw(); }, selall: () => { const l = current(); S.sel = S.sel.size === l.length ? new Set() : new Set(l.map(x => x.id)); draw(); },
  newalb: guard(() => newAlbum(S.tab === 'alb' ? S.at : null)), retry: () => { Q.jobs.push(...Q.bad.splice(0)); Q.all = Q.jobs.length; Q.ok = 0; worker(); worker(); upbar(); }, dismiss: () => { Q.bad = []; Q.all = Q.ok = 0; upbar(); },
  add: guard(async () => {
    const at = S.tab === 'alb' ? S.at : null, a = S.alb.get(at);
    dialog(tr`<h3>${a ? tr('Thêm vào ') + esc(a.name) : tr('Thêm vào kho')}</h3><div class="menu">${[['pick', 'img', tr('Nhập ảnh và video'), tr('Chọn nhiều mục cùng lúc từ thư viện')], ['cam', 'cam', tr('Chụp ảnh'), tr('Lưu thẳng vào kho')], ['alb', 'album', a ? tr('Album con mới') : tr('Album mới'), tr('Không giới hạn số lượng và số cấp')], ['many', 'plus', tr('Tạo nhiều album'), tr('Gõ danh sách tên, mỗi dòng một album')]].map(([k, i, l, s]) => `<button class="row" data-g="${k}">${ic(i)}<span>${l}<small>${s}</small></span></button>`).join('')}</div><div class="act"><button class="btn alt" data-g="">Đóng</button></div>`);
    D.querySelectorAll('[data-g]').forEach(b => b.onclick = guard(async () => { const k = b.dataset.g; close(null); if (k === 'pick' || k === 'cam') { if (!assets) return toast(tr('Chỉ chủ trang mới nhập được ảnh ở đây.')); choose(k); } if (k === 'alb') await newAlbum(at); if (k === 'many') await manyAlbums(at); }));
  }),
  sort: guard(async () => { const c = S.set?.sort || 'new', k = await menu(tr('Sắp xếp'), [['new', tr('Ngày chụp mới nhất')], ['old', tr('Ngày chụp cũ nhất')], ['added', tr('Mới nhập gần đây')], ['name', tr('Tên tệp')]].map(([k, l]) => [k, 'sort', l, k === c ? tr('Đang dùng') : ''])); if (k) await conf({ sort: k }); }),
  empty: guard(async () => { const { al, vis } = binned(), ids = new Set(al.flatMap(a => under(a.id))), l = [...S.it.values()].filter(x => ids.has(x.album) || vis.includes(x)); if (await ask({ t: tr('Xóa hẳn tất cả?'), p: tr`${nf(ids.size)} album và ${nf(l.length)} mục sẽ mất vĩnh viễn, không khôi phục được.`, ok: tr('Xóa hẳn'), bad: 1 })) await wipe(l, [...ids]); }),
  newpin: guard(async () => { const c = await ask({ t: tr('Nhập mã PIN hiện tại'), f: [{ l: tr('Mã PIN'), pw: 1 }], ok: tr('Tiếp tục'), check: async p => await fits(p, S.set.pin) ? '' : tr('Mã PIN chưa đúng.') }); if (c) { lock(); create(() => tr('Chọn mã PIN mới'), async p => { await conf({ pin: { ...await seal(p), n: p.length } }); enter(); toast(tr('Đã đổi mã PIN')); }); } }),
  newrec: guard(async () => { const c = await ask({ t: tr('Nhập mã PIN'), f: [{ l: tr('Mã PIN'), pw: 1 }], ok: tr('Tiếp tục'), check: async p => await fits(p, S.set.pin) ? '' : tr('Mã PIN chưa đúng.') }); if (c) { const r = rnd(12); await conf({ rec: await seal(r) }); await showRec(r); } })
};
const conf = async o => { await put(() => setDoc().update(o)); S.set = { ...S.set, ...o }; draw(); };
$('app').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.do) DO[d.do](); else if (d.c) { setColor(d.c); b.blur(); conf({ color: d.c }).catch(e => toast(why(e))); } else if (d.m) albMenu(d.m); else if ('a' in d) go(d.a); else if (d.f) { S.filt = d.f; S.show = 180; draw(); }
  else if (d.t) { S.tab === d.t && d.t === 'alb' ? go(null) : (S.tab = d.t, S.sel = null, S.show = 180, $('main').dataset.kind = '', draw()); if (d.t === 'set') meter(); }
  else if (d.b) act(d.b, S.sel); else if (d.ra) binAlbum(d.ra);
  else if (d.i) { if (S.tab === 'bin') binItem(d.i); else if (S.sel) { S.sel.has(d.i) ? S.sel.delete(d.i) : S.sel.add(d.i); draw(); } else view(d.i); }
});
$('main').addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; draw(); } });
$('main').addEventListener('change', guard(async e => { const s = e.target.dataset.s; if (s) { const v = e.target.value; e.target.blur(); if (s === 'lang') setLang(v); await conf({ [s]: s === 'qual' || s === 'lang' ? v : +v }); } }));
const binItem = guard(async id => {
  const x = S.it.get(id), k = await menu(x.name, [['r', 'undo', tr('Khôi phục'), live(x.album) ? tr('Về ') + chain(x.album).map(a => a.name).join(' › ') : tr('Album cũ đã xóa, bạn sẽ chọn album khác')], ['d', 'trash', tr('Xóa hẳn'), tr('Không khôi phục được'), 1]]);
  if (k === 'r') { let album = x.album; if (!live(album)) { album = await place(tr('Khôi phục vào')); if (!album) return; } await put(() => col('items').doc(id).update({ del: null, album })); toast(tr('Đã khôi phục')); }
  if (k === 'd' && await ask({ t: tr('Xóa hẳn mục này?'), p: tr('Mục này sẽ mất vĩnh viễn, không khôi phục được.'), ok: tr('Xóa hẳn'), bad: 1 })) await wipe([x]);
});
const binAlbum = guard(async id => {
  const a = S.alb.get(id); if (!await unlock(id)) return; const ids = under(id), set = new Set(ids), l = [...S.it.values()].filter(x => set.has(x.album));
  const k = await menu(a.name, [['r', 'undo', tr('Khôi phục album')], ['d', 'trash', tr('Xóa hẳn'), tr('Không khôi phục được'), 1]], tr`${nf(ids.length - 1)} album con, ${nf(l.length)} mục`);
  if (k === 'r') { const ok = !a.parent || live(a.parent); await put(() => col('albums').doc(id).update({ del: null, ...(ok ? {} : { parent: null }) })); toast(ok ? tr('Đã khôi phục') : tr('Đã khôi phục ra ngoài cùng')); }
  if (k === 'd' && await ask({ t: tr`Xóa hẳn ${a.name}?`, p: tr`${nf(ids.length - 1)} album con và ${nf(l.length)} mục bên trong sẽ mất vĩnh viễn.`, ok: tr('Xóa hẳn'), bad: 1 })) await wipe(l, ids);
});

/* ---------- Màn hình khóa ---------- */
const L = { buf: '', need: 0, on: null, busy: false, miss: 0, again: () => say(tr('Minhducphoto'), tr('Đang mở kho…')) };
function words() { // chữ cố định trên màn hình khóa
  document.documentElement.lang = LANG; $('pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'ok', 0, 'del'].map(k => `<button data-p="${k}"${k === 'ok' ? ' class="t"' : k === 'del' ? tr(' class="t" aria-label="Xóa một số"') : ''}>${k === 'ok' ? tr('Xong') : k === 'del' ? ic('del') : k}</button>`).join('');
  $('forgot').textContent = tr('Quên mã PIN?'); $('lg').textContent = LANG === 'vi' ? 'English' : 'Tiếng Việt'; $('lg').lang = LANG === 'vi' ? 'en' : 'vi'; $('lock').ariaLabel = tr('Màn hình khóa'); $('pick').ariaLabel = tr('Nhập ảnh và video'); $('cam').ariaLabel = tr('Chụp ảnh');
}
function setLang(l) {
  if (l !== 'en') l = 'vi'; if (l === LANG) return; LANG = l; try { localStorage.setItem('trap-lang', l); } catch {}
  words(); $('main').dataset.kind = ''; $('crumb')._h = ''; if (S.locked) L.again(); else draw(); upbar();
}
$('lg').onclick = guard(async () => { if (L.busy) return; setLang(LANG === 'vi' ? 'en' : 'vi'); if (S.set) await conf({ lang: LANG }); });
$('pad').addEventListener('click', e => { const b = e.target.closest('button'); if (b) key(b.dataset.p); });
const say = (t, m) => { if (t) $('lt').textContent = t; $('lm').textContent = m; };
const dots = () => { const n = Math.max(L.need || 4, L.buf.length); $('dots').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < L.buf.length ? 'on' : ''}"></i>`).join(''); $('pad').querySelector('[data-p=ok]').style.visibility = L.need ? 'hidden' : ''; };
const shake = () => { const l = $('lock'); l.classList.remove('shake'); void l.offsetWidth; l.classList.add('shake'); };
async function key(k) {
  if (!L.on || L.busy || $('pad').hidden) return;
  if (k === 'del') L.buf = L.buf.slice(0, -1); else if (k !== 'ok') { if (L.buf.length < 8) L.buf += k; }
  dots(); if (L.need ? L.buf.length === L.need : k === 'ok') { const v = L.buf; L.busy = true; try { await L.on(v); } catch (e) { say('', why(e)); } L.buf = ''; L.busy = false; dots(); }
}
function lock() { S.locked = true; S.un.clear(); S.sel = null; S.at = null; S.tab = 'alb'; S.q = ''; stop(); if (V) shut(); close(null); for (const i of ['main', 'head', 'crumb', 'nav', 'bar']) { $(i).innerHTML = ''; $(i)._h = ''; } $('main').dataset.kind = ''; $('toast').hidden = true; $('app').inert = true; $('lock').hidden = false; upbar(); if (S.set?.pin) gate(); }
function gate() {
  L.again = gate;
  $('len').hidden = true; $('pad').hidden = false; $('forgot').hidden = false; L.buf = ''; L.need = S.set.pin.n; say(tr('Nhập mã PIN'), '');
  L.on = async v => { if (await fits(v, S.set.pin)) { L.miss = 0; enter(); return; } shake(); if (++L.miss >= 5) { let s = Math.min(300, 30 * 2 ** (L.miss - 5)); while (s) { say('', tr`Sai ${L.miss} lần. Thử lại sau ${s--} giây.`); await wait(1000); } say('', ''); } else say('', tr('Mã PIN chưa đúng.')); }; dots();
}
function enter() { S.locked = false; L.on = null; $('lock').hidden = true; $('app').inert = false; render(); upbar(); }
function create(t, ok, n = 6) { // n: 4, 6 hoặc 8 số
  let first = ''; const len = $('len'), pick = k => { n = k; L.buf = ''; L.need = n; len.innerHTML = [4, 6, 8].map(x => tr`<button data-n="${x}" class="${x === n ? 'on' : ''}" aria-pressed="${x === n}">${x} số</button>`).join(''); dots(); };
  const again = m => { first = ''; len.hidden = false; say(t(), m || tr('Chọn độ dài, rồi nhập mã.')); pick(n); };
  $('pad').hidden = false; $('forgot').hidden = true; L.again = () => create(t, ok, n); again();
  len.onclick = e => { const b = e.target.closest('button'); if (b && !L.busy) pick(+b.dataset.n); };
  L.on = async v => { if (!first) { first = v; len.hidden = true; return say(tr('Nhập lại mã PIN'), tr('Nhập lại đúng mã vừa chọn.')); } if (v !== first) { shake(); return again(tr('Hai lần nhập chưa giống nhau. Chọn lại mã PIN.')); } len.hidden = true; await ok(v); };
}
async function showRec(r) {
  const c = r.match(/.{4}/g).join('-'); const p = dialog(tr`<h3>Lưu lại mã khôi phục</h3><p>Đây là cách duy nhất để đặt lại mã PIN hoặc mật khẩu album khi bạn quên. Mã chỉ hiện một lần, hãy chép vào nơi an toàn.</p><div class="code">${c}</div><p class="err" role="status"></p><div class="act"><button class="btn alt" id="cp">Sao chép</button><button class="btn" id="cok">Tôi đã lưu</button></div>`, true);
  $('cp').onclick = () => navigator.clipboard.writeText(c).then(() => $('cp').textContent = tr('Đã sao chép')).catch(() => D.querySelector('.err').textContent = tr('Chưa sao chép được. Hãy chạm giữ vào mã để chép.')); $('cok').onclick = () => close(true); await p;
}
$('forgot').onclick = guard(async () => { const c = await ask({ t: tr('Đặt lại mã PIN'), p: tr('Nhập mã khôi phục bạn nhận được khi tạo mã PIN.'), f: [{ l: tr('Mã khôi phục'), up: 1 }], ok: tr('Tiếp tục'), check: async c => await fits(clean(c), S.set.rec) ? '' : tr('Mã khôi phục chưa đúng.') }); if (c) create(() => tr('Chọn mã PIN mới'), async p => { await conf({ pin: { ...await seal(p), n: p.length } }); L.miss = 0; enter(); }); });
let away = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (R?.on) toggle(false); away = Date.now(); if (!S.locked && !S.picking) $('veil').hidden = false; } else { $('veil').hidden = true; const m = S.set?.auto ?? 1; if (!S.locked && !S.picking && away && Date.now() - away >= m * 6e4) lock(); S.picking = false; } });

/* ---------- Khởi động ---------- */
const stuck = f => { if (S.set) return; L.again = () => say(tr('Minhducphoto'), f()); L.again(); };
async function start() {
  words(); L.again();
  const slow = setTimeout(() => stuck(() => tr('Chưa kết nối được với kho. Hãy kiểm tra mạng, app vẫn đang thử lại.')), 10000);
  if (!self.claude?.use) { clearTimeout(slow); return stuck(() => tr('Hãy mở trang này trong Claude để dùng kho ảnh.')); }
  const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]), id = d && u && await u.id();
  if (!id) { clearTimeout(slow); return stuck(() => tr('Hãy đăng nhập Claude bằng tài khoản chủ trang để mở kho.')); }
  db = d; base = `data/users/${id}`;
  claude.use('assets').then(a => { assets = a; if (S.tab === 'set') meter(); }); claude.use('downloads').then(x => { dl = x; if (!S.locked) draw(); });
  const dead = e => { clearTimeout(slow); console.warn(e); S.locked ? stuck(() => tr('Mất kết nối với kho. Hãy tải lại trang.')) : toast(tr('Mất kết nối với kho. Hãy tải lại trang.'), 6e5); };
  setDoc().onSnapshot(s => {
    if (!s.exists && s.metadata.fromCache) return; clearTimeout(slow); const first = !S.gotSet; S.gotSet = true; S.set = s.exists ? s.data() : null; if (S.set?.lang) setLang(S.set.lang); if (S.set) setColor(S.set.color);
    if (!first) return draw();
    if (S.set?.pin) gate(); else create(() => tr('Tạo mã PIN'), async p => { const r = rnd(12); await put(async () => setDoc().set({ pin: { ...await seal(p), n: p.length }, rec: await seal(r), auto: 1, cols: 4, sort: 'new', qual: 'full', lang: LANG })); S.set ||= (await setDoc().get()).data(); enter(); await showRec(r); });
  }, dead);
  const sub = (n, m, g) => col(n).onSnapshot(s => { for (const c of s.docChanges()) c.type === 'removed' ? m.delete(c.doc.id) : m.set(c.doc.id, { ...c.doc.data(), id: c.doc.id }); if (!s.metadata.fromCache) S[g] = true; if (V) fill(); draw(); }, dead);
  sub('albums', S.alb, 'gotA'); sub('items', S.it, 'gotI');
}
start();
}
