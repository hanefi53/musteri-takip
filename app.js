'use strict';

/* =========================================================
   Müşteri Takip — mali müşavirler için çevrimdışı uygulama
   Veriler yalnızca bu cihazda (IndexedDB) saklanır.
   ========================================================= */

// ---------- Yardımcılar ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = (n) => String(n).padStart(2, '0');
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const fmtNum = (n) => round2(n).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtTL = (n) => fmtNum(n) + ' ₺';
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtDate = (s) => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-'); return `${d}.${m}.${y}`; };
const fmtD = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const daysBetween = (a, b) => Math.round((b - a) / 86400000);
const initials = (s) => String(s || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toLocaleUpperCase('tr-TR');
const trNorm = (s) => String(s || '').toLocaleLowerCase('tr-TR')
  .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
const periodLabel = (p) => { const [y, m] = p.split('-'); return `${AYLAR[Number(m) - 1]} ${y}`; };
const shiftPeriod = (p, n) => { const [y, m] = p.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const currentPeriod = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

function parseMoney(v) {
  if (typeof v === 'number') return round2(v);
  let s = String(v || '').replace(/[^\d,.\-]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? round2(n) : 0;
}

const ICON = {
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M21 12a8.5 8.5 0 01-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1121 12z"/></svg>',
  mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5v.01"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M14 3H6.5A1.5 1.5 0 005 4.5v15A1.5 1.5 0 006.5 21h11a1.5 1.5 0 001.5-1.5V8z"/><path d="M14 3v5h5"/></svg>',
  users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  upload: '<svg viewBox="0 0 24 24"><path d="M12 15V4M7 9l5-5 5 5M5 20h14"/></svg>',
  print: '<svg viewBox="0 0 24 24"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  money: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>'
};

// ---------- Varsayılanlar ----------
const MUSTERI_TURLERI = ['Şahıs - Bilanço', 'Şahıs - İşletme', 'Basit Usul', 'Serbest Meslek', 'Limited Şirket', 'Anonim Şirket', 'Diğer'];

// Son günler Ayarlar'dan değiştirilebilir. Hafta sonuna denk gelirse ilk iş gününe kaydırılır.
const DEFAULT_SETTINGS = {
  ofisAdi: '',
  ofisBilgi: '',
  uyariGun: 7,
  beyanTipleri: [
    { kod: 'KDV', ad: 'KDV Beyannamesi', periyot: 'aylik', gun: 28 },
    { kod: 'MUHSGK', ad: 'Muhtasar ve Prim Hizmet', periyot: 'aylik', gun: 26 },
    { kod: 'BABS', ad: 'Ba-Bs Formları', periyot: 'aylik', gun: 31 },
    { kod: 'GECICI', ad: 'Geçici Vergi', periyot: 'ucaylik', gun: 17 },
    { kod: 'GELIR', ad: 'Yıllık Gelir Vergisi', periyot: 'yillik', ay: 3, gun: 31 },
    { kod: 'KURUMLAR', ad: 'Kurumlar Vergisi', periyot: 'yillik', ay: 4, gun: 30 }
  ],
  evrakListesi: ['Alış faturaları', 'Satış faturaları', 'Banka ekstreleri', 'Z raporları / ÖKC', 'Masraf belgeleri']
};

const emptyData = () => ({
  version: 1,
  clients: [],
  hareketler: [],
  beyanDurum: {},
  evrakDurum: {},
  sonYedek: null,
  settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS))
});

let data = emptyData();
const S = () => data.settings;

// ---------- Kalıcı depolama (IndexedDB) ----------
let dbConn = null;
function idb() {
  if (dbConn) return Promise.resolve(dbConn);
  return new Promise((res, rej) => {
    const r = indexedDB.open('musteriTakip', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => { dbConn = r.result; res(dbConn); };
    r.onerror = () => rej(r.error);
  });
}
async function loadData() {
  const db = await idb();
  const v = await new Promise((res, rej) => {
    const q = db.transaction('kv').objectStore('kv').get('data');
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
  if (v) data = normalizeData(v);
}
async function save() {
  const db = await idb();
  await new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(data, 'data');
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}
function normalizeData(v) {
  const d = Object.assign(emptyData(), v);
  d.settings = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), v.settings || {});
  d.clients = d.clients || [];
  d.hareketler = d.hareketler || [];
  d.beyanDurum = d.beyanDurum || {};
  d.evrakDurum = d.evrakDurum || {};
  return d;
}

// ---------- Hesaplamalar ----------
function balances() {
  const m = {};
  for (const h of data.hareketler) m[h.clientId] = round2((m[h.clientId] || 0) + (h.tip === 'borc' ? h.tutar : -h.tutar));
  return m;
}
const clientById = (id) => data.clients.find((c) => c.id === id);
const activeClients = () => data.clients.filter((c) => !c.pasif).sort((a, b) => a.unvan.localeCompare(b.unvan, 'tr'));

function dueDate(y, m, day) {
  const last = new Date(y, m, 0).getDate();
  const d = new Date(y, m - 1, Math.min(Number(day) || 1, last));
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}

// Beyanname takibi, müşterinin eklendiği ayın 1'inden itibaren başlar.
function takipBaslangic(c) {
  const d = c.createdAt ? new Date(c.createdAt) : new Date(2000, 0, 1);
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

// Belirtilen ayda (son günü o aya düşen) verilecek beyannameler.
function itemsForFilingMonth(Y, m, onlyClientId) {
  const out = [];
  for (const t of S().beyanTipleri) {
    let donem, label;
    if (t.periyot === 'aylik') {
      const pm = m === 1 ? 12 : m - 1, py = m === 1 ? Y - 1 : Y;
      donem = `${py}-${pad(pm)}`; label = `${AYLAR[pm - 1]} ${py}`;
    } else if (t.periyot === 'ucaylik') {
      const q = { 5: 1, 8: 2, 11: 3 }[m];
      if (!q) continue;
      donem = `${Y}-Q${q}`; label = `${Y} / ${q}. Dönem`;
    } else if (t.periyot === 'yillik') {
      if (m !== Number(t.ay)) continue;
      donem = `${Y - 1}`; label = `${Y - 1} Yılı`;
    } else continue;
    const son = dueDate(Y, m, t.gun);
    for (const c of data.clients) {
      if (c.pasif || !(c.beyannameler || []).includes(t.kod)) continue;
      if (onlyClientId && c.id !== onlyClientId) continue;
      if (son < takipBaslangic(c)) continue; // müşteri eklenmeden önceki dönemler takip edilmez
      const key = `${c.id}|${t.kod}|${donem}`;
      const st = data.beyanDurum[key];
      out.push({ c, t, donem, label, son, key, verildi: !!st, verildiTarih: st && st.tarih });
    }
  }
  return out;
}
function upcomingItems() {
  const t0 = today();
  const lim = new Date(t0); lim.setDate(lim.getDate() + Number(S().uyariGun || 7));
  const items = [];
  for (let off = -3; off <= 1; off++) {
    const d = new Date(t0.getFullYear(), t0.getMonth() + off, 1);
    items.push(...itemsForFilingMonth(d.getFullYear(), d.getMonth() + 1));
  }
  return items.filter((i) => !i.verildi && i.son <= lim).sort((a, b) => a.son - b.son || a.c.unvan.localeCompare(b.c.unvan, 'tr'));
}

const clientEvraklar = (c) => (c.evraklar || S().evrakListesi).filter((e) => S().evrakListesi.includes(e));
const evrakKey = (cid, donem, ad) => `${cid}|${donem}|${ad}`;
const missingEvrak = (c, donem) => clientEvraklar(c).filter((e) => !data.evrakDurum[evrakKey(c.id, donem, e)]);

function waPhone(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '9' + d;
  else if (d.length === 10) d = '90' + d;
  return d;
}

// ---------- Arayüz durumu ve yönlendirme ----------
let route = { view: 'ozet' };
const ui = {
  q: '', musteriFiltre: 'aktif',
  beyanAy: (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1 }; })(),
  beyanFiltre: 'bekleyen',
  evrakDonem: shiftPeriod(currentPeriod(), -1),
  evrakFiltre: 'eksik',
  detayTab: 'cari'
};

function go(view, params = {}, push = true) {
  route = { view, ...params };
  if (push) history.pushState(route, ''); else history.replaceState(route, '');
  render();
  window.scrollTo(0, 0);
}

let modalOpen = false, afterModalClose = null;
window.addEventListener('popstate', (e) => {
  if (modalOpen) {
    closeModalNow();
    const fn = afterModalClose; afterModalClose = null;
    if (fn) fn();
    return;
  }
  route = e.state && e.state.view ? e.state : { view: 'ozet' };
  render();
});

function openModal(title, html, onMount) {
  if (modalOpen) closeModalNow();
  modalOpen = true;
  history.pushState({ ...route, modal: true }, '');
  $('#modalRoot').innerHTML = `
    <div class="modal-backdrop">
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-act="modal-close" aria-label="Kapat">${ICON.close}</button></div>
        <div class="modal-body">${html}</div>
      </div>
    </div>`;
  document.body.style.overflow = 'hidden';
  if (onMount) onMount($('#modalRoot .modal-body'));
}
function closeModalNow() {
  modalOpen = false;
  $('#modalRoot').innerHTML = '';
  document.body.style.overflow = '';
}
// Geri tuşuyla uyumlu kapatma; "then" kapandıktan sonra çalışır.
function closeModal(then) {
  if (!modalOpen) { if (then) then(); return; }
  afterModalClose = then || null;
  history.back();
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function pickFile(accept) {
  return new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept;
    i.onchange = () => res(i.files[0] || null);
    i.click();
  });
}

// ---------- Ana çizim ----------
const TITLES = { ozet: 'Özet', musteriler: 'Müşteriler', beyan: 'Beyanname Takvimi', evrak: 'Evrak Takibi', ayarlar: 'Ayarlar' };

function render() {
  const v = route.view;
  const tab = v === 'detay' ? 'musteriler' : v;
  $$('.bottomnav button').forEach((b) => b.classList.toggle('active', b.dataset.view === tab));
  $('#backBtn').hidden = v !== 'detay';
  $('#topActions').innerHTML = '';
  const main = $('#main');
  if (v === 'detay') {
    const c = clientById(route.id);
    if (!c) { go('musteriler', {}, false); return; }
    $('#pageTitle').textContent = c.unvan;
    $('#topActions').innerHTML = `<button class="icon-btn" data-act="client-edit" data-id="${c.id}" aria-label="Düzenle">${ICON.edit}</button>`;
    main.innerHTML = viewDetay(c);
  } else {
    $('#pageTitle').textContent = TITLES[v] || 'Müşteri Takip';
    main.innerHTML = ({ ozet: viewOzet, musteriler: viewMusteriler, beyan: viewBeyan, evrak: viewEvrak, ayarlar: viewAyarlar }[v] || viewOzet)();
  }
}

// ---------- Özet ----------
function viewOzet() {
  if (!data.clients.length) {
    return `
      <div class="card hero">
        <div class="avatar" style="margin:0 auto 10px;width:56px;height:56px">${ICON.users}</div>
        <div class="name">Hoş geldiniz</div>
        <div class="meta" style="margin:6px 0 16px">Başlamak için ilk müşterinizi ekleyin veya mevcut listenizi Excel'den aktarın.</div>
        <div class="btn-row">
          <button class="btn primary" data-act="client-new">${ICON.plus} Müşteri ekle</button>
          <button class="btn" data-act="import-excel">${ICON.upload} Excel'den aktar</button>
        </div>
      </div>
      <div class="alert info">${ICON.info}<div>Tüm veriler yalnızca bu telefonda saklanır. Telefon kaybolursa veriler de kaybolur, bu yüzden <b>Ayarlar → Yedek al</b> ile düzenli yedek almayı unutmayın.</div></div>`;
  }
  const bal = balances();
  const act = activeClients();
  const toplamAlacak = round2(act.reduce((a, c) => a + Math.max(0, bal[c.id] || 0), 0));
  const borclu = act.filter((c) => (bal[c.id] || 0) > 0.009);
  const t0 = today();
  const up = upcomingItems();
  const geciken = up.filter((i) => i.son < t0).length;
  const thisMonth = itemsForFilingMonth(t0.getFullYear(), t0.getMonth() + 1);
  const bekleyen = thisMonth.filter((i) => !i.verildi).length;
  const evDonem = shiftPeriod(currentPeriod(), -1);
  const eksikEvrak = act.filter((c) => missingEvrak(c, evDonem).length).length;

  let html = '';
  const lastBackup = data.sonYedek ? new Date(data.sonYedek) : null;
  if (!lastBackup || daysBetween(lastBackup, new Date()) >= 7) {
    html += `<div class="alert warn">${ICON.warn}<div>${lastBackup ? `Son yedek ${daysBetween(lastBackup, new Date())} gün önce alındı.` : 'Henüz hiç yedek almadınız.'} Verilerinizi korumak için <button class="link" data-act="backup">şimdi yedek alın</button>.</div></div>`;
  }

  html += `
    <div class="stats">
      <div class="stat ${toplamAlacak > 0 ? 'danger' : ''}"><div class="label">Toplam alacak</div><div class="value">${fmtTL(toplamAlacak)}</div></div>
      <div class="stat"><div class="label">Aktif müşteri</div><div class="value">${act.length}</div></div>
      <div class="stat ${geciken ? 'danger' : bekleyen ? 'warn' : 'ok'}"><div class="label">Bu ay bekleyen beyanname</div><div class="value">${bekleyen}${geciken ? ` <span class="badge danger">${geciken} gecikmiş</span>` : ''}</div></div>
      <div class="stat ${eksikEvrak ? 'warn' : 'ok'}"><div class="label">Eksik evrak (${AYLAR[Number(evDonem.split('-')[1]) - 1]})</div><div class="value">${eksikEvrak} müşteri</div></div>
    </div>`;

  html += `<div class="section-title">Yaklaşan ve geciken beyannameler</div>`;
  if (!up.length) {
    html += `<div class="list"><div class="empty">${ICON.check}<div>Önümüzdeki ${S().uyariGun} gün içinde bekleyen beyanname yok.</div></div></div>`;
  } else {
    html += `<div class="list">${up.slice(0, 30).map(beyanRow).join('')}</div>`;
    if (up.length > 30) html += `<button class="btn block" data-act="tab" data-view="beyan">Tümünü gör (${up.length})</button>`;
  }

  if (borclu.length) {
    html += `<div class="section-title">En yüksek bakiyeler</div><div class="list">` +
      borclu.sort((a, b) => bal[b.id] - bal[a.id]).slice(0, 5).map((c) => clientRow(c, bal)).join('') + `</div>`;
  }
  return html;
}

function beyanRow(i) {
  const t0 = today();
  const kalan = daysBetween(t0, i.son);
  let badge;
  if (i.verildi) badge = `<span class="badge ok">Verildi ${i.verildiTarih ? fmtDate(i.verildiTarih) : ''}</span>`;
  else if (kalan < 0) badge = `<span class="badge danger">${-kalan} gün gecikti</span>`;
  else if (kalan === 0) badge = `<span class="badge danger">Bugün son gün</span>`;
  else if (kalan <= 3) badge = `<span class="badge warn">${kalan} gün kaldı</span>`;
  else badge = `<span class="badge">${kalan} gün kaldı</span>`;
  return `
    <div class="row">
      <button class="check ${i.verildi ? 'on' : ''}" data-act="beyan-toggle" data-key="${esc(i.key)}" aria-label="Verildi olarak işaretle">${ICON.check}</button>
      <div class="main tap" data-act="open-client" data-id="${i.c.id}">
        <div class="title">${esc(i.c.unvan)}</div>
        <div class="sub">${esc(i.t.ad)} · ${esc(i.label)} · Son gün ${fmtD(i.son)}</div>
      </div>
      <div class="end">${badge}</div>
    </div>`;
}

function clientRow(c, bal) {
  const b = bal[c.id] || 0;
  const cls = b > 0.009 ? 'amount-pos' : b < -0.009 ? 'amount-neg' : 'amount-zero';
  return `
    <div class="row tap" data-act="open-client" data-id="${c.id}">
      <div class="avatar">${esc(initials(c.unvan))}</div>
      <div class="main">
        <div class="title">${esc(c.unvan)}${c.pasif ? ' <span class="badge">Pasif</span>' : ''}</div>
        <div class="sub">${esc([c.tur, c.vkn].filter(Boolean).join(' · ') || 'Bilgi girilmemiş')}</div>
      </div>
      <div class="end"><div class="${cls}">${fmtTL(Math.abs(b))}</div><div class="sub">${b > 0.009 ? 'borçlu' : b < -0.009 ? 'alacaklı' : 'kapalı'}</div></div>
    </div>`;
}

// ---------- Müşteriler ----------
function viewMusteriler() {
  return `
    <div class="toolbar">
      <div class="search">${ICON.search}<input type="search" id="q" placeholder="Unvan, VKN, telefon ara…" value="${esc(ui.q)}" autocomplete="off"></div>
    </div>
    <div class="toolbar">
      <div class="seg">
        ${[['aktif', 'Aktif'], ['borclu', 'Borçlu'], ['pasif', 'Pasif'], ['tumu', 'Tümü']].map(([k, l]) => `<button class="${ui.musteriFiltre === k ? 'active' : ''}" data-act="musteri-filtre" data-f="${k}">${l}</button>`).join('')}
      </div>
    </div>
    <div id="clientList">${clientListHtml()}</div>
    <button class="fab" data-act="client-new" aria-label="Yeni müşteri">${ICON.plus}</button>`;
}
function clientListHtml() {
  const bal = balances();
  const q = trNorm(ui.q.trim());
  let list = data.clients.slice().sort((a, b) => a.unvan.localeCompare(b.unvan, 'tr'));
  if (ui.musteriFiltre === 'aktif') list = list.filter((c) => !c.pasif);
  if (ui.musteriFiltre === 'pasif') list = list.filter((c) => c.pasif);
  if (ui.musteriFiltre === 'borclu') list = list.filter((c) => (bal[c.id] || 0) > 0.009);
  if (q) list = list.filter((c) => trNorm([c.unvan, c.vkn, c.telefon, c.yetkili, c.vergiDairesi].join(' ')).includes(q));
  if (!list.length) {
    return `<div class="list"><div class="empty">${ICON.users}<div>${data.clients.length ? 'Aramaya uyan müşteri yok.' : 'Henüz müşteri eklenmedi.'}</div></div></div>`;
  }
  const total = round2(list.reduce((a, c) => a + (bal[c.id] || 0), 0));
  return `<div class="list">${list.map((c) => clientRow(c, bal)).join('')}</div>
    <div class="hint" style="text-align:center">${list.length} müşteri · Net bakiye ${fmtTL(total)}</div>`;
}

function clientForm(c) {
  const isNew = !c;
  c = c || { tur: '', beyannameler: ['KDV', 'MUHSGK'], evraklar: S().evrakListesi.slice() };
  const evr = c.evraklar || S().evrakListesi;
  openModal(isNew ? 'Yeni müşteri' : 'Müşteriyi düzenle', `
    <form id="clientForm" autocomplete="off">
      <div class="field"><label>Unvan / Ad Soyad *</label><input name="unvan" required value="${esc(c.unvan)}"></div>
      <div class="field-row">
        <div class="field"><label>Mükellef türü</label><select name="tur"><option value="">Seçiniz</option>${MUSTERI_TURLERI.map((t) => `<option ${c.tur === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field"><label>VKN / TCKN</label><input name="vkn" inputmode="numeric" maxlength="11" value="${esc(c.vkn)}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Vergi dairesi</label><input name="vergiDairesi" value="${esc(c.vergiDairesi)}"></div>
        <div class="field"><label>Aylık ücret (₺)</label><input name="aylikUcret" inputmode="decimal" value="${c.aylikUcret ? esc(fmtNum(c.aylikUcret)) : ''}" placeholder="0,00"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Yetkili kişi</label><input name="yetkili" value="${esc(c.yetkili)}"></div>
        <div class="field"><label>Telefon</label><input name="telefon" type="tel" value="${esc(c.telefon)}" placeholder="05xx xxx xx xx"></div>
      </div>
      <div class="field"><label>E-posta</label><input name="eposta" type="email" value="${esc(c.eposta)}"></div>
      <div class="field"><label>Adres</label><input name="adres" value="${esc(c.adres)}"></div>
      <div class="field"><label>Verdiği beyannameler</label><div class="checks">
        ${S().beyanTipleri.map((t) => `<label><input type="checkbox" name="beyan" value="${esc(t.kod)}" ${(c.beyannameler || []).includes(t.kod) ? 'checked' : ''}>${esc(t.ad)}</label>`).join('')}
      </div></div>
      <div class="field"><label>Takip edilecek evraklar</label><div class="checks">
        ${S().evrakListesi.map((e) => `<label><input type="checkbox" name="evrak" value="${esc(e)}" ${evr.includes(e) ? 'checked' : ''}>${esc(e)}</label>`).join('')}
      </div></div>
      <div class="field"><label>Notlar</label><textarea name="notlar">${esc(c.notlar)}</textarea></div>
      ${isNew ? '' : `<div class="field"><div class="checks"><label><input type="checkbox" name="pasif" ${c.pasif ? 'checked' : ''}>Pasif müşteri (artık çalışmıyoruz)</label></div></div>`}
      <button class="btn primary block" type="submit">${isNew ? 'Müşteriyi kaydet' : 'Değişiklikleri kaydet'}</button>
      ${isNew ? '' : `<button class="btn danger block" type="button" data-act="client-delete" data-id="${c.id}" style="margin-top:10px">${ICON.trash} Müşteriyi sil</button>`}
    </form>`, (body) => {
    $('form', body).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const unvan = String(f.get('unvan') || '').trim();
      if (!unvan) return;
      const vkn = String(f.get('vkn') || '').replace(/\D/g, '');
      if (vkn && data.clients.some((x) => x.vkn === vkn && x.id !== c.id) && !confirm('Bu VKN/TCKN ile kayıtlı başka bir müşteri var. Yine de kaydedilsin mi?')) return;
      const obj = {
        unvan, vkn,
        tur: f.get('tur') || '',
        vergiDairesi: String(f.get('vergiDairesi') || '').trim(),
        aylikUcret: parseMoney(f.get('aylikUcret')),
        yetkili: String(f.get('yetkili') || '').trim(),
        telefon: String(f.get('telefon') || '').trim(),
        eposta: String(f.get('eposta') || '').trim(),
        adres: String(f.get('adres') || '').trim(),
        beyannameler: f.getAll('beyan'),
        evraklar: f.getAll('evrak'),
        notlar: String(f.get('notlar') || '').trim(),
        pasif: !!f.get('pasif')
      };
      if (isNew) data.clients.push({ id: uid(), createdAt: new Date().toISOString(), ...obj });
      else Object.assign(clientById(c.id), obj);
      await save();
      closeModal(() => { render(); toast(isNew ? 'Müşteri eklendi' : 'Kaydedildi'); });
    });
  });
}

// ---------- Müşteri detayı ----------
function viewDetay(c) {
  const bal = balances()[c.id] || 0;
  const cls = bal > 0.009 ? 'amount-pos' : bal < -0.009 ? 'amount-neg' : 'amount-zero';
  const wa = waPhone(c.telefon);
  let html = `
    <div class="card hero">
      <div class="name">${esc(c.unvan)}${c.pasif ? ' <span class="badge">Pasif</span>' : ''}</div>
      <div class="meta">${esc([c.tur, c.vkn && `VKN/TCKN ${c.vkn}`, c.vergiDairesi && `${c.vergiDairesi} VD`].filter(Boolean).join(' · '))}</div>
      <div class="balance ${cls}">${fmtTL(Math.abs(bal))}</div>
      <div class="balance-label">${bal > 0.009 ? 'Müşteri borçlu' : bal < -0.009 ? 'Müşteri alacaklı (fazla ödeme)' : 'Hesap kapalı'}${c.aylikUcret ? ` · Aylık ücret ${fmtTL(c.aylikUcret)}` : ''}</div>
      ${(c.telefon || c.eposta) ? `<div class="contact-row">
        ${c.telefon ? `<a href="tel:${esc(c.telefon.replace(/\s/g, ''))}">${ICON.phone} Ara</a>` : ''}
        ${wa ? `<a href="https://wa.me/${wa}" target="_blank" rel="noopener">${ICON.chat} WhatsApp</a>` : ''}
        ${c.eposta ? `<a href="mailto:${esc(c.eposta)}">${ICON.mail} E-posta</a>` : ''}
      </div>` : ''}
    </div>
    <div class="tabs">
      ${[['cari', 'Cari hesap'], ['beyan', 'Beyanname'], ['evrak', 'Evrak'], ['bilgi', 'Bilgiler']].map(([k, l]) => `<button class="${ui.detayTab === k ? 'active' : ''}" data-act="detay-tab" data-tab="${k}">${l}</button>`).join('')}
    </div>`;

  if (ui.detayTab === 'cari') html += detayCari(c, bal);
  else if (ui.detayTab === 'beyan') html += detayBeyan(c);
  else if (ui.detayTab === 'evrak') html += detayEvrak(c);
  else html += detayBilgi(c);
  return html;
}

function sortedHareketler(cid) {
  return data.hareketler.filter((h) => h.clientId === cid)
    .sort((a, b) => a.tarih.localeCompare(b.tarih) || String(a.createdAt).localeCompare(String(b.createdAt)));
}

function detayCari(c, bal) {
  const hs = sortedHareketler(c.id);
  let run = 0;
  const rows = hs.map((h) => { run = round2(run + (h.tip === 'borc' ? h.tutar : -h.tutar)); return { h, run }; }).reverse();
  let html = `
    <div class="btn-row" style="margin-bottom:12px">
      <button class="btn" data-act="hareket-new" data-id="${c.id}" data-tip="borc">${ICON.plus} Borç / Ücret</button>
      <button class="btn ok" data-act="hareket-new" data-id="${c.id}" data-tip="alacak">${ICON.money} Tahsilat</button>
    </div>
    <div class="btn-row" style="margin-bottom:12px">
      <button class="btn sm" data-act="ekstre" data-id="${c.id}">${ICON.print} PDF ekstre</button>
      ${waPhone(c.telefon) && bal > 0.009 ? `<button class="btn sm" data-act="wa-bakiye" data-id="${c.id}">${ICON.chat} Bakiye hatırlat</button>` : ''}
    </div>`;
  if (!rows.length) return html + `<div class="list"><div class="empty">${ICON.money}<div>Henüz hareket yok.</div></div></div>`;
  html += `<div class="list">` + rows.map(({ h, run }) => `
    <div class="row tap" data-act="hareket-edit" data-hid="${h.id}">
      <div class="main">
        <div class="title">${esc(h.aciklama || (h.tip === 'borc' ? 'Borç' : 'Tahsilat'))}</div>
        <div class="sub">${fmtDate(h.tarih)} · Bakiye ${fmtTL(run)}</div>
      </div>
      <div class="end ${h.tip === 'borc' ? 'amount-pos' : 'amount-neg'}">${h.tip === 'borc' ? '+' : '−'}${fmtTL(h.tutar)}</div>
    </div>`).join('') + `</div>`;
  return html;
}

function detayBeyan(c) {
  if (!(c.beyannameler || []).length) {
    return `<div class="list"><div class="empty">${ICON.cal}<div>Bu müşteri için beyanname türü seçilmemiş.<br><button class="btn sm" style="margin-top:10px" data-act="client-edit" data-id="${c.id}">Beyanname türlerini seç</button></div></div></div>`;
  }
  const t0 = today();
  const items = [];
  for (let off = 1; off >= -11; off--) {
    const d = new Date(t0.getFullYear(), t0.getMonth() + off, 1);
    items.push(...itemsForFilingMonth(d.getFullYear(), d.getMonth() + 1, c.id));
  }
  items.sort((a, b) => b.son - a.son);
  const geciken = items.filter((i) => !i.verildi && i.son < t0).length;
  return (geciken ? `<div class="alert danger">${ICON.warn}<div>${geciken} beyanname son günü geçtiği halde verildi olarak işaretlenmemiş.</div></div>` : '') +
    `<div class="hint" style="margin:0 4px 8px">Son 12 ay ve gelecek ay. Verildi olarak işaretlemek için kutuya dokunun.</div>` +
    `<div class="list">${items.map(beyanRow).join('')}</div>`;
}

function detayEvrak(c) {
  const donem = ui.evrakDonem;
  const evs = clientEvraklar(c);
  let html = monthNav('evrak-donem', periodLabel(donem), 'Evrak dönemi');
  if (!evs.length) return html + `<div class="list"><div class="empty">${ICON.doc}<div>Bu müşteri için takip edilen evrak yok.</div></div></div>`;
  const miss = missingEvrak(c, donem);
  html += `<div class="list">` + evs.map((e) => {
    const on = !!data.evrakDurum[evrakKey(c.id, donem, e)];
    return `<div class="row">
      <button class="check ${on ? 'on' : ''}" data-act="evrak-toggle" data-cid="${c.id}" data-ad="${esc(e)}" aria-label="Geldi olarak işaretle">${ICON.check}</button>
      <div class="main"><div class="title">${esc(e)}</div><div class="sub">${on ? `Geldi · ${fmtDate(data.evrakDurum[evrakKey(c.id, donem, e)])}` : 'Bekleniyor'}</div></div>
    </div>`;
  }).join('') + `</div>`;
  if (miss.length && waPhone(c.telefon)) html += `<button class="btn block" data-act="wa-evrak" data-id="${c.id}">${ICON.chat} Eksik evrakları WhatsApp ile hatırlat</button>`;
  return html;
}

function detayBilgi(c) {
  const kv = [
    ['Unvan', c.unvan], ['Mükellef türü', c.tur], ['VKN / TCKN', c.vkn], ['Vergi dairesi', c.vergiDairesi],
    ['Yetkili', c.yetkili], ['Telefon', c.telefon], ['E-posta', c.eposta], ['Adres', c.adres],
    ['Aylık ücret', c.aylikUcret ? fmtTL(c.aylikUcret) : ''],
    ['Beyannameler', (c.beyannameler || []).map((k) => (S().beyanTipleri.find((t) => t.kod === k) || {}).ad).filter(Boolean).join(', ')],
    ['Kayıt tarihi', c.createdAt ? fmtDate(c.createdAt) : '']
  ].filter(([, v]) => v);
  return `<div class="card"><dl class="kv">${kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>` +
    (c.notlar ? `<div class="card"><h2>Notlar</h2><div style="white-space:pre-wrap">${esc(c.notlar)}</div></div>` : '') +
    `<button class="btn block" data-act="client-edit" data-id="${c.id}">${ICON.edit} Bilgileri düzenle</button>`;
}

function hareketForm(cid, tip, h) {
  const isNew = !h;
  h = h || { tip, tarih: ymd(new Date()), tutar: '', aciklama: '' };
  const c = clientById(cid || h.clientId);
  if (isNew && h.tip === 'borc' && c.aylikUcret) { h.tutar = c.aylikUcret; h.aciklama = `${AYLAR[new Date().getMonth()]} ${new Date().getFullYear()} muhasebe ücreti`; }
  openModal(isNew ? (h.tip === 'borc' ? 'Borç / ücret ekle' : 'Tahsilat ekle') : 'Hareketi düzenle', `
    <form autocomplete="off">
      <div class="hint" style="margin-bottom:12px">${esc(c.unvan)}</div>
      <div class="field"><label>İşlem türü</label><div class="seg" style="display:flex">
        <button type="button" class="${h.tip === 'borc' ? 'active' : ''}" data-tipsel="borc" style="flex:1">Borç / Ücret</button>
        <button type="button" class="${h.tip === 'alacak' ? 'active' : ''}" data-tipsel="alacak" style="flex:1">Tahsilat</button>
      </div></div>
      <div class="field-row">
        <div class="field"><label>Tarih</label><input type="date" name="tarih" required value="${esc(h.tarih)}"></div>
        <div class="field"><label>Tutar (₺)</label><input name="tutar" inputmode="decimal" required value="${h.tutar ? esc(fmtNum(h.tutar)) : ''}" placeholder="0,00"></div>
      </div>
      <div class="field"><label>Açıklama</label><input name="aciklama" value="${esc(h.aciklama)}" placeholder="${h.tip === 'borc' ? 'Örn. Kasım 2026 muhasebe ücreti' : 'Örn. Havale / Nakit'}"></div>
      <button class="btn primary block" type="submit">Kaydet</button>
      ${isNew ? '' : `<button class="btn danger block" type="button" data-act="hareket-delete" data-hid="${h.id}" style="margin-top:10px">${ICON.trash} Hareketi sil</button>`}
    </form>`, (body) => {
    let curTip = h.tip;
    $$('[data-tipsel]', body).forEach((b) => b.addEventListener('click', () => {
      curTip = b.dataset.tipsel;
      $$('[data-tipsel]', body).forEach((x) => x.classList.toggle('active', x === b));
    }));
    $('form', body).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const tutar = parseMoney(f.get('tutar'));
      if (!(tutar > 0)) { toast('Geçerli bir tutar girin'); return; }
      const obj = { tip: curTip, tarih: f.get('tarih'), tutar, aciklama: String(f.get('aciklama') || '').trim() };
      if (isNew) data.hareketler.push({ id: uid(), clientId: c.id, createdAt: new Date().toISOString(), ...obj });
      else Object.assign(data.hareketler.find((x) => x.id === h.id), obj);
      await save();
      closeModal(() => { render(); toast('Kaydedildi'); });
    });
  });
}

function ekstreForm(cid) {
  const c = clientById(cid);
  const y = new Date().getFullYear();
  openModal('Cari hesap ekstresi', `
    <form>
      <div class="hint" style="margin-bottom:12px">${esc(c.unvan)}</div>
      <div class="field-row">
        <div class="field"><label>Başlangıç</label><input type="date" name="bas" value="${y}-01-01" required></div>
        <div class="field"><label>Bitiş</label><input type="date" name="bit" value="${ymd(new Date())}" required></div>
      </div>
      <div class="hint" style="margin-bottom:12px">Açılan ekranda yazıcı olarak <b>"PDF olarak kaydet"</b> seçerek PDF dosyası oluşturabilir, ardından WhatsApp veya e-posta ile müşterinize gönderebilirsiniz.</div>
      <button class="btn primary block" type="submit">${ICON.print} PDF oluştur</button>
    </form>`, (body) => {
    $('form', body).addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const bas = f.get('bas'), bit = f.get('bit');
      closeModal(() => printEkstre(c, bas, bit));
    });
  });
}

function printEkstre(c, bas, bit) {
  const hs = sortedHareketler(c.id);
  let devir = 0;
  hs.filter((h) => h.tarih < bas).forEach((h) => { devir = round2(devir + (h.tip === 'borc' ? h.tutar : -h.tutar)); });
  const inRange = hs.filter((h) => h.tarih >= bas && h.tarih <= bit);
  let run = devir, tb = 0, ta = 0;
  const rows = inRange.map((h) => {
    if (h.tip === 'borc') { run = round2(run + h.tutar); tb += h.tutar; } else { run = round2(run - h.tutar); ta += h.tutar; }
    return `<tr><td>${fmtDate(h.tarih)}</td><td>${esc(h.aciklama || (h.tip === 'borc' ? 'Hizmet bedeli' : 'Tahsilat'))}</td>
      <td class="n">${h.tip === 'borc' ? fmtNum(h.tutar) : ''}</td><td class="n">${h.tip === 'alacak' ? fmtNum(h.tutar) : ''}</td>
      <td class="n">${fmtNum(Math.abs(run))} ${run > 0.009 ? '(B)' : run < -0.009 ? '(A)' : ''}</td></tr>`;
  }).join('');
  const ofis = S().ofisAdi || 'Mali Müşavirlik Bürosu';
  $('#printArea').innerHTML = `
    <div class="ekstre">
      <div class="head">
        <div><h1>CARİ HESAP EKSTRESİ</h1><div>${fmtDate(bas)} – ${fmtDate(bit)}</div></div>
        <div style="text-align:right"><b>${esc(ofis)}</b><div class="ofis">${esc(S().ofisBilgi)}</div></div>
      </div>
      <div><b>Sayın ${esc(c.unvan)}</b></div>
      <div>${esc([c.vkn && `VKN/TCKN: ${c.vkn}`, c.vergiDairesi && `Vergi Dairesi: ${c.vergiDairesi}`].filter(Boolean).join('   '))}</div>
      <table>
        <thead><tr><th>Tarih</th><th>Açıklama</th><th class="n">Borç</th><th class="n">Alacak</th><th class="n">Bakiye</th></tr></thead>
        <tbody>
          <tr><td>${fmtDate(bas)}</td><td><i>Devreden bakiye</i></td><td class="n"></td><td class="n"></td><td class="n">${fmtNum(Math.abs(devir))} ${devir > 0.009 ? '(B)' : devir < -0.009 ? '(A)' : ''}</td></tr>
          ${rows || '<tr><td colspan="5" style="text-align:center">Bu tarih aralığında hareket yok</td></tr>'}
        </tbody>
        <tfoot><tr><td colspan="2">Toplam</td><td class="n">${fmtNum(tb)}</td><td class="n">${fmtNum(ta)}</td><td class="n">${fmtNum(Math.abs(run))} ${run > 0.009 ? '(B)' : run < -0.009 ? '(A)' : ''}</td></tr></tfoot>
      </table>
      <p style="margin-top:14px"><b>${fmtDate(bit)} itibarıyla bakiye: ${fmtTL(Math.abs(run))} ${run > 0.009 ? 'borcunuz bulunmaktadır.' : run < -0.009 ? 'alacağınız bulunmaktadır.' : '(hesap kapalı)'}</b></p>
      <div class="foot">(B): Borç bakiyesi · (A): Alacak bakiyesi · Düzenlenme tarihi: ${fmtD(new Date())}</div>
    </div>`;
  // Yazdırma sırasında yalnızca #printArea görünür (CSS @media print). Başlık, PDF dosya adı olur.
  document.title = `Ekstre - ${c.unvan} - ${fmtDate(bit)}`;
  const done = () => { document.title = 'Müşteri Takip'; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 50);
}

// ---------- Beyanname ----------
function monthNav(act, label, sub) {
  return `<div class="month-nav">
    <button class="icon-btn" data-act="${act}" data-d="-1" aria-label="Önceki ay">${ICON.left}</button>
    <div class="label">${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</div>
    <button class="icon-btn" data-act="${act}" data-d="1" aria-label="Sonraki ay">${ICON.right}</button>
  </div>`;
}

function viewBeyan() {
  const { y, m } = ui.beyanAy;
  const items = itemsForFilingMonth(y, m);
  const done = items.filter((i) => i.verildi).length;
  let html = monthNav('beyan-ay', `${AYLAR[m - 1]} ${y}`, `Bu ay verilecekler · ${done}/${items.length} tamam`);
  html += `<div class="toolbar"><div class="seg">
    <button class="${ui.beyanFiltre === 'bekleyen' ? 'active' : ''}" data-act="beyan-filtre" data-f="bekleyen">Bekleyenler</button>
    <button class="${ui.beyanFiltre === 'tumu' ? 'active' : ''}" data-act="beyan-filtre" data-f="tumu">Tümü</button>
  </div></div>`;
  if (!items.length) {
    return html + `<div class="list"><div class="empty">${ICON.cal}<div>${data.clients.length ? 'Bu ay için beyanname yok. Müşteri kartlarında beyanname türlerini seçtiğinizden emin olun.' : 'Önce müşteri ekleyin.'}</div></div></div>`;
  }
  const groups = new Map();
  for (const i of items) {
    const k = i.t.kod;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(i);
  }
  let shown = 0;
  for (const [, list] of groups) {
    list.sort((a, b) => a.c.unvan.localeCompare(b.c.unvan, 'tr'));
    const g = list[0];
    const ok = list.filter((i) => i.verildi).length;
    const vis = ui.beyanFiltre === 'bekleyen' ? list.filter((i) => !i.verildi) : list;
    if (!vis.length && ui.beyanFiltre === 'bekleyen') continue;
    shown++;
    html += `<div class="list">
      <div class="group-head"><span class="t">${esc(g.t.ad)}</span><span class="d">${esc(g.label)} · Son gün ${fmtD(g.son)} ${GUNLER[g.son.getDay()]}</span></div>
      <div class="progress"><div style="width:${(ok / list.length) * 100}%"></div></div>
      ${vis.map(beyanRow).join('')}
      ${ui.beyanFiltre === 'bekleyen' && vis.length > 1 ? `<div class="row"><button class="btn sm" data-act="beyan-all" data-kod="${esc(g.t.kod)}">${ICON.check} Bekleyen ${vis.length} beyannamenin tümünü verildi yap</button></div>` : ''}
    </div>`;
  }
  if (!shown) html += `<div class="list"><div class="empty">${ICON.check}<div>Bu ayın tüm beyannameleri verildi. 🎉</div></div></div>`;
  html += `<div class="hint" style="margin:6px 4px">Son günler hafta sonuna denk gelirse otomatik olarak pazartesiye kaydırılır. Resmî tatiller ve süre uzatmaları hesaba katılmaz; gerekirse Ayarlar'dan günleri değiştirebilirsiniz.</div>`;
  return html;
}

// ---------- Evrak ----------
function viewEvrak() {
  const donem = ui.evrakDonem;
  const act = activeClients().filter((c) => clientEvraklar(c).length);
  const eksikler = act.filter((c) => missingEvrak(c, donem).length);
  let html = monthNav('evrak-donem', periodLabel(donem), `Evrak dönemi · ${act.length - eksikler.length}/${act.length} müşteri tamam`);
  html += `<div class="toolbar"><div class="seg">
    <button class="${ui.evrakFiltre === 'eksik' ? 'active' : ''}" data-act="evrak-filtre" data-f="eksik">Eksiği olanlar (${eksikler.length})</button>
    <button class="${ui.evrakFiltre === 'tumu' ? 'active' : ''}" data-act="evrak-filtre" data-f="tumu">Tümü</button>
  </div></div>`;
  const list = ui.evrakFiltre === 'eksik' ? eksikler : act;
  if (!list.length) {
    return html + `<div class="list"><div class="empty">${act.length ? ICON.check : ICON.doc}<div>${act.length ? 'Bu dönem için tüm evraklar tamam.' : 'Evrak takibi yapılan müşteri yok.'}</div></div></div>`;
  }
  html += list.map((c) => {
    const evs = clientEvraklar(c);
    const miss = missingEvrak(c, donem);
    return `<div class="card">
      <h2><span class="tap" data-act="open-client" data-id="${c.id}" style="cursor:pointer">${esc(c.unvan)}</span>
        <small>${miss.length ? `<span class="badge warn">${miss.length} eksik</span>` : '<span class="badge ok">Tamam</span>'}</small></h2>
      <div class="chips">${evs.map((e) => {
        const on = !!data.evrakDurum[evrakKey(c.id, donem, e)];
        return `<button class="chip ${on ? 'on' : 'miss'}" data-act="evrak-toggle" data-cid="${c.id}" data-ad="${esc(e)}">${on ? ICON.check : ''}${esc(e)}</button>`;
      }).join('')}</div>
      ${miss.length && waPhone(c.telefon) ? `<div style="margin-top:10px"><button class="btn sm" data-act="wa-evrak" data-id="${c.id}">${ICON.chat} Hatırlat</button></div>` : ''}
    </div>`;
  }).join('');
  return html;
}

// ---------- Ayarlar ----------
function viewAyarlar() {
  const s = S();
  const last = data.sonYedek ? `Son yedek: ${fmtDate(data.sonYedek)}` : 'Henüz yedek alınmadı';
  return `
    <div class="section-title">Yedekleme</div>
    <div class="card">
      <div class="hint" style="margin:0 0 10px">Veriler yalnızca bu telefonda saklanır. Yedek dosyasını Google Drive'a veya e-postanıza kaydetmeniz önerilir. ${esc(last)}.</div>
      <div class="btn-row">
        <button class="btn primary" data-act="backup">${ICON.download} Yedek al</button>
        <button class="btn" data-act="restore">${ICON.upload} Yedekten geri yükle</button>
      </div>
    </div>

    <div class="section-title">Cari hesap</div>
    <div class="card">
      <div class="hint" style="margin:0 0 10px">Aylık ücreti tanımlı tüm aktif müşterilere seçtiğiniz ay için tek seferde borç kaydı oluşturur. Aynı ay için ikinci kez kayıt oluşturulmaz.</div>
      <button class="btn primary block" data-act="tahakkuk">${ICON.money} Aylık ücret tahakkuku yap</button>
    </div>

    <div class="section-title">Excel</div>
    <div class="card">
      <div class="btn-row">
        <button class="btn" data-act="export-excel">${ICON.download} Excel'e aktar</button>
        <button class="btn" data-act="import-excel">${ICON.upload} Excel'den müşteri al</button>
      </div>
      <button class="btn sm block" style="margin-top:8px" data-act="excel-template">Boş müşteri şablonunu indir</button>
    </div>

    <div class="section-title">Ofis bilgileri (ekstrelerde görünür)</div>
    <div class="card">
      <form id="ofisForm">
        <div class="field"><label>Ofis / Unvan</label><input name="ofisAdi" value="${esc(s.ofisAdi)}" placeholder="Örn. Ahmet Yılmaz SMMM"></div>
        <div class="field"><label>Adres, telefon vb.</label><textarea name="ofisBilgi" placeholder="Adres&#10;Telefon">${esc(s.ofisBilgi)}</textarea></div>
        <div class="field"><label>Beyanname uyarısı (kaç gün önceden)</label><input name="uyariGun" type="number" min="1" max="60" value="${esc(s.uyariGun)}"></div>
        <button class="btn primary block" type="submit">Kaydet</button>
      </form>
    </div>

    <div class="section-title">Beyanname türleri ve son günler</div>
    <div class="list">
      ${s.beyanTipleri.map((t) => `
        <div class="row tap" data-act="beyan-tip-edit" data-kod="${esc(t.kod)}">
          <div class="main"><div class="title">${esc(t.ad)}</div>
          <div class="sub">${t.periyot === 'aylik' ? `Aylık · izleyen ayın ${t.gun >= 31 ? 'son günü' : t.gun + '. günü'}` : t.periyot === 'ucaylik' ? `3 aylık · dönemi izleyen 2. ayın ${t.gun}. günü` : `Yıllık · ${AYLAR[t.ay - 1]} ayının ${t.gun}. günü`}</div></div>
          ${ICON.right}
        </div>`).join('')}
      <div class="row"><button class="btn sm" data-act="beyan-tip-edit">${ICON.plus} Yeni beyanname türü</button></div>
    </div>

    <div class="section-title">Evrak listesi</div>
    <div class="card">
      <form id="evrakForm">
        <div class="field"><label>Her satıra bir evrak türü yazın</label><textarea name="liste" rows="6">${esc(s.evrakListesi.join('\n'))}</textarea></div>
        <button class="btn primary block" type="submit">Kaydet</button>
      </form>
    </div>

    <div class="section-title">Tehlikeli bölge</div>
    <div class="card">
      <button class="btn danger block" data-act="wipe">${ICON.trash} Tüm verileri sil</button>
    </div>
    <div class="hint" style="text-align:center;margin-top:16px">Müşteri Takip · Veriler cihazda saklanır, internete gönderilmez.</div>`;
}

function beyanTipForm(kod) {
  const t = kod ? S().beyanTipleri.find((x) => x.kod === kod) : { kod: '', ad: '', periyot: 'aylik', gun: 26, ay: 3 };
  const isNew = !kod;
  openModal(isNew ? 'Yeni beyanname türü' : 'Beyanname türü', `
    <form>
      <div class="field"><label>Adı</label><input name="ad" required value="${esc(t.ad)}"></div>
      <div class="field"><label>Periyot</label><select name="periyot" ${isNew ? '' : 'disabled'}>
        <option value="aylik" ${t.periyot === 'aylik' ? 'selected' : ''}>Aylık (izleyen ay verilir)</option>
        <option value="ucaylik" ${t.periyot === 'ucaylik' ? 'selected' : ''}>3 aylık (Mayıs, Ağustos, Kasım)</option>
        <option value="yillik" ${t.periyot === 'yillik' ? 'selected' : ''}>Yıllık</option>
      </select></div>
      <div class="field-row">
        <div class="field"><label>Son gün (ayın kaçı)</label><input name="gun" type="number" min="1" max="31" required value="${esc(t.gun)}"><div class="hint">31 = ayın son günü</div></div>
        <div class="field" id="ayField"><label>Ay (yıllık için)</label><select name="ay">${AYLAR.map((a, i) => `<option value="${i + 1}" ${Number(t.ay) === i + 1 ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
      </div>
      <button class="btn primary block" type="submit">Kaydet</button>
      ${isNew ? '' : `<button class="btn danger block" type="button" data-act="beyan-tip-delete" data-kod="${esc(t.kod)}" style="margin-top:10px">${ICON.trash} Bu türü sil</button>`}
    </form>`, (body) => {
    const per = $('[name=periyot]', body);
    const sync = () => { $('#ayField', body).style.visibility = per.value === 'yillik' ? 'visible' : 'hidden'; };
    per.addEventListener('change', sync); sync();
    $('form', body).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const obj = { ad: String(f.get('ad')).trim(), gun: Math.min(31, Math.max(1, Number(f.get('gun')) || 1)), ay: Number(f.get('ay')) || 3 };
      if (isNew) S().beyanTipleri.push({ kod: 'T' + uid(), periyot: f.get('periyot'), ...obj });
      else Object.assign(t, obj);
      await save();
      closeModal(() => { render(); toast('Kaydedildi'); });
    });
  });
}

function tahakkukForm() {
  const p = currentPeriod();
  openModal('Aylık ücret tahakkuku', `
    <form>
      <div class="field"><label>Ay</label><input type="month" name="ay" value="${p}" required></div>
      <div class="field"><label>Kayıt tarihi</label><input type="date" name="tarih" value="${p}-01" required></div>
      <div id="tahPreview" class="alert info"></div>
      <button class="btn primary block" type="submit">Tahakkuk oluştur</button>
    </form>`, (body) => {
    const preview = () => {
      const ay = $('[name=ay]', body).value;
      const list = activeClients().filter((c) => c.aylikUcret > 0);
      const yeni = list.filter((c) => !data.hareketler.some((h) => h.clientId === c.id && h.tahakkukDonem === ay));
      const tot = yeni.reduce((a, c) => a + c.aylikUcret, 0);
      $('#tahPreview', body).innerHTML = `${ICON.info}<div>${ay ? `<b>${esc(periodLabel(ay))}</b> için ` : ''}${yeni.length} müşteriye toplam <b>${fmtTL(tot)}</b> borç kaydı oluşturulacak.${list.length - yeni.length ? ` ${list.length - yeni.length} müşteriye bu ay zaten kayıt yapılmış.` : ''}${!list.length ? ' Aylık ücreti girilmiş aktif müşteri yok.' : ''}</div>`;
      return yeni;
    };
    $('[name=ay]', body).addEventListener('change', (e) => { if (e.target.value) $('[name=tarih]', body).value = e.target.value + '-01'; preview(); });
    preview();
    $('form', body).addEventListener('submit', async (e) => {
      e.preventDefault();
      const ay = $('[name=ay]', body).value, tarih = $('[name=tarih]', body).value;
      const yeni = preview();
      if (!yeni.length) { toast('Oluşturulacak kayıt yok'); return; }
      const now = new Date().toISOString();
      for (const c of yeni) data.hareketler.push({ id: uid(), clientId: c.id, tip: 'borc', tarih, tutar: c.aylikUcret, aciklama: `${periodLabel(ay)} muhasebe ücreti`, tahakkukDonem: ay, createdAt: now });
      await save();
      closeModal(() => { render(); toast(`${yeni.length} müşteriye tahakkuk yapıldı`); });
    });
  });
}

// ---------- Yedek ----------
async function backup() {
  data.sonYedek = new Date().toISOString();
  await save();
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  downloadBlob(blob, `musteri-takip-yedek-${ymd(new Date())}.json`);
  toast('Yedek dosyası indirildi');
  render();
}
async function restore() {
  const file = await pickFile('.json,application/json');
  if (!file) return;
  try {
    const v = JSON.parse(await file.text());
    if (!v || !Array.isArray(v.clients)) throw new Error();
    if (!confirm(`Yedekte ${v.clients.length} müşteri ve ${(v.hareketler || []).length} cari hareket var.\n\nMevcut tüm verilerin yerine yedek yüklenecek. Devam edilsin mi?`)) return;
    data = normalizeData(v);
    await save();
    render();
    toast('Yedek geri yüklendi');
  } catch (e) {
    alert('Bu dosya geçerli bir Müşteri Takip yedeği değil.');
  }
}

// ---------- Excel ----------
function exportExcel() {
  const bal = balances();
  const tipAd = (k) => (S().beyanTipleri.find((t) => t.kod === k) || {}).ad || k;
  const clients = data.clients.slice().sort((a, b) => a.unvan.localeCompare(b.unvan, 'tr'));
  const sheets = [
    { name: 'Müşteriler', rows: [
      ['Unvan', 'Mükellef Türü', 'VKN/TCKN', 'Vergi Dairesi', 'Yetkili', 'Telefon', 'E-posta', 'Adres', 'Aylık Ücret', 'Bakiye', 'Beyannameler', 'Durum', 'Notlar'],
      ...clients.map((c) => [c.unvan, c.tur, c.vkn, c.vergiDairesi, c.yetkili, c.telefon, c.eposta, c.adres, c.aylikUcret || 0, bal[c.id] || 0,
        (c.beyannameler || []).map(tipAd).join(', '), c.pasif ? 'Pasif' : 'Aktif', c.notlar])
    ] },
    { name: 'Cari Hareketler', rows: [
      ['Tarih', 'Müşteri', 'VKN/TCKN', 'İşlem', 'Açıklama', 'Borç', 'Tahsilat'],
      ...data.hareketler.slice().sort((a, b) => a.tarih.localeCompare(b.tarih)).map((h) => {
        const c = clientById(h.clientId) || {};
        return [fmtDate(h.tarih), c.unvan, c.vkn, h.tip === 'borc' ? 'Borç' : 'Tahsilat', h.aciklama, h.tip === 'borc' ? h.tutar : '', h.tip === 'alacak' ? h.tutar : ''];
      })
    ] }
  ];
  const t0 = today();
  const bRows = [['Son Gün', 'Beyanname', 'Dönem', 'Müşteri', 'Durum', 'Verildiği Tarih']];
  for (let off = -2; off <= 1; off++) {
    const d = new Date(t0.getFullYear(), t0.getMonth() + off, 1);
    itemsForFilingMonth(d.getFullYear(), d.getMonth() + 1).sort((a, b) => a.son - b.son || a.c.unvan.localeCompare(b.c.unvan, 'tr'))
      .forEach((i) => bRows.push([fmtD(i.son), i.t.ad, i.label, i.c.unvan, i.verildi ? 'Verildi' : (i.son < t0 ? 'Gecikmiş' : 'Bekliyor'), i.verildiTarih ? fmtDate(i.verildiTarih) : '']));
  }
  sheets.push({ name: 'Beyannameler', rows: bRows });
  const donem = ui.evrakDonem;
  sheets.push({ name: `Evrak ${periodLabel(donem)}`, rows: [
    ['Müşteri', 'Gelen Evraklar', 'Eksik Evraklar'],
    ...activeClients().filter((c) => clientEvraklar(c).length).map((c) => {
      const miss = missingEvrak(c, donem);
      return [c.unvan, clientEvraklar(c).filter((e) => !miss.includes(e)).join(', '), miss.join(', ')];
    })
  ] });
  downloadBlob(XLSXLite.write(sheets), `musteri-takip-${ymd(new Date())}.xlsx`);
  toast('Excel dosyası indirildi');
}

function excelTemplate() {
  downloadBlob(XLSXLite.write([{ name: 'Müşteriler', rows: [
    ['Unvan', 'Mükellef Türü', 'VKN/TCKN', 'Vergi Dairesi', 'Yetkili', 'Telefon', 'E-posta', 'Adres', 'Aylık Ücret', 'Devir Bakiye', 'Notlar'],
    ['Örnek Ticaret Ltd. Şti.', 'Limited Şirket', '1234567890', 'Kadıköy', 'Ali Veli', '0532 000 00 00', 'ornek@firma.com', 'İstanbul', 2500, 0, 'Bu satırı silip kendi müşterilerinizi yazın']
  ] }]), 'musteri-sablonu.xlsx');
}

function mapHeader(h) {
  const n = trNorm(h).replace(/[^a-z0-9]/g, '');
  if (!n) return null;
  if (n.includes('unvan') || n === 'ad' || n === 'adi' || n.includes('adsoyad') || n.includes('firma') || n.includes('musteri') || n === 'isim') return 'unvan';
  if (n.includes('vergidaire') || n === 'vd') return 'vergiDairesi';
  if (n.includes('vkn') || n.includes('tckn') || n.includes('vergino') || n.includes('vergikimlik') || n.includes('kimlikno') || n === 'tcno') return 'vkn';
  if (n.includes('mukellef') || n === 'tur' || n === 'turu' || n === 'tip') return 'tur';
  if (n.includes('yetkili')) return 'yetkili';
  if (n.includes('tel') || n.includes('gsm') || n.includes('cep')) return 'telefon';
  if (n.includes('posta') || n.includes('mail')) return 'eposta';
  if (n.includes('adres')) return 'adres';
  if (n.includes('ucret') || n.includes('aidat')) return 'aylikUcret';
  if (n.includes('bakiye') || n.includes('devir')) return 'devir';
  if (n.includes('not') || n.includes('aciklama')) return 'notlar';
  return null;
}

async function importExcel() {
  const file = await pickFile('.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv');
  if (!file) return;
  let rows;
  try {
    const buf = await file.arrayBuffer();
    if (/\.csv$/i.test(file.name)) rows = XLSXLite.readCsv(buf);
    else if (/\.xls$/i.test(file.name)) throw new Error('Eski .xls formatı desteklenmiyor. Excel\'de "Farklı Kaydet → .xlsx" yapıp tekrar deneyin.');
    else rows = await XLSXLite.read(buf);
  } catch (e) {
    alert(e.message || 'Dosya okunamadı.');
    return;
  }
  let hIdx = -1, map = [];
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const m = rows[i].map(mapHeader);
    if (m.includes('unvan')) { hIdx = i; map = m; break; }
  }
  if (hIdx < 0) { alert('Başlık satırında "Unvan" (veya "Ad Soyad", "Firma", "Müşteri") sütunu bulunamadı. Şablonu indirip ona göre düzenleyebilirsiniz.'); return; }
  const parsed = [];
  for (const r of rows.slice(hIdx + 1)) {
    const o = {};
    map.forEach((k, i) => { if (k && r[i] != null && String(r[i]).trim() !== '') o[k] = String(r[i]).trim(); });
    if (!o.unvan) continue;
    if (o.vkn) { if (/e\+/i.test(o.vkn)) o.vkn = Number(o.vkn).toFixed(0); o.vkn = o.vkn.replace(/\D/g, ''); }
    parsed.push(o);
  }
  const exists = (o) => data.clients.some((c) => (o.vkn && c.vkn === o.vkn) || trNorm(c.unvan) === trNorm(o.unvan));
  const yeni = parsed.filter((o) => !exists(o));
  const kolon = [...new Set(map.filter(Boolean))].map((k) => ({ unvan: 'Unvan', vkn: 'VKN/TCKN', vergiDairesi: 'Vergi dairesi', tur: 'Tür', yetkili: 'Yetkili', telefon: 'Telefon', eposta: 'E-posta', adres: 'Adres', aylikUcret: 'Aylık ücret', devir: 'Devir bakiye', notlar: 'Notlar' }[k]));
  openModal('Excel\'den müşteri al', `
    <div class="alert info">${ICON.info}<div><b>${parsed.length}</b> müşteri bulundu. ${parsed.length - yeni.length ? `${parsed.length - yeni.length} tanesi zaten kayıtlı olduğu için atlanacak. ` : ''}<b>${yeni.length}</b> yeni müşteri eklenecek.</div></div>
    <div class="hint" style="margin-bottom:10px">Tanınan sütunlar: ${esc(kolon.join(', '))}</div>
    <div class="list">${yeni.slice(0, 8).map((o) => `<div class="row"><div class="main"><div class="title">${esc(o.unvan)}</div><div class="sub">${esc([o.vkn, o.telefon, o.aylikUcret && fmtTL(parseMoney(o.aylikUcret))].filter(Boolean).join(' · '))}</div></div></div>`).join('')}
      ${yeni.length > 8 ? `<div class="row"><div class="sub">… ve ${yeni.length - 8} müşteri daha</div></div>` : ''}</div>
    <div class="hint" style="margin-bottom:12px">Yeni müşterilere varsayılan olarak KDV ve Muhtasar beyannameleri atanır; daha sonra müşteri kartından değiştirebilirsiniz.</div>
    <button class="btn primary block" id="doImport" ${yeni.length ? '' : 'disabled'}>${yeni.length} müşteriyi içe aktar</button>`, (body) => {
    $('#doImport', body).addEventListener('click', async () => {
      const now = new Date().toISOString();
      const tarih = ymd(new Date());
      for (const o of yeni) {
        const id = uid();
        data.clients.push({
          id, createdAt: now, unvan: o.unvan, vkn: o.vkn || '', tur: MUSTERI_TURLERI.find((t) => trNorm(t) === trNorm(o.tur)) || o.tur || '',
          vergiDairesi: o.vergiDairesi || '', yetkili: o.yetkili || '', telefon: o.telefon || '', eposta: o.eposta || '', adres: o.adres || '',
          aylikUcret: parseMoney(o.aylikUcret), notlar: o.notlar || '', beyannameler: ['KDV', 'MUHSGK'], evraklar: S().evrakListesi.slice(), pasif: false
        });
        const devir = parseMoney(o.devir);
        if (devir) data.hareketler.push({ id: uid(), clientId: id, tip: devir > 0 ? 'borc' : 'alacak', tarih, tutar: Math.abs(devir), aciklama: 'Devir bakiyesi', createdAt: now });
      }
      await save();
      closeModal(() => { go('musteriler', {}, false); toast(`${yeni.length} müşteri eklendi`); });
    });
  });
}

// ---------- WhatsApp mesajları ----------
function openWa(c, text) {
  const p = waPhone(c.telefon);
  if (!p) { toast('Telefon numarası yok'); return; }
  window.open(`https://wa.me/${p}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

// ---------- Olay yönetimi ----------
const actions = {
  back: () => history.back(),
  tab: (el) => { ui.detayTab = 'cari'; go(el.dataset.view, {}, false); },
  'modal-close': () => closeModal(),
  'open-client': (el) => go('detay', { id: el.dataset.id }),
  'client-new': () => clientForm(null),
  'client-edit': (el) => clientForm(clientById(el.dataset.id)),
  'client-delete': async (el) => {
    const c = clientById(el.dataset.id);
    const n = data.hareketler.filter((h) => h.clientId === c.id).length;
    if (!confirm(`"${c.unvan}" ve ${n} cari hareketi kalıcı olarak silinecek. Bu işlem geri alınamaz.\n\nSadece çalışmayı bıraktıysanız "Pasif müşteri" seçeneğini kullanabilirsiniz.\n\nSilinsin mi?`)) return;
    data.clients = data.clients.filter((x) => x.id !== c.id);
    data.hareketler = data.hareketler.filter((h) => h.clientId !== c.id);
    for (const k of Object.keys(data.beyanDurum)) if (k.startsWith(c.id + '|')) delete data.beyanDurum[k];
    for (const k of Object.keys(data.evrakDurum)) if (k.startsWith(c.id + '|')) delete data.evrakDurum[k];
    await save();
    closeModal(() => { go('musteriler', {}, false); toast('Müşteri silindi'); });
  },
  'musteri-filtre': (el) => { ui.musteriFiltre = el.dataset.f; render(); },
  'detay-tab': (el) => { ui.detayTab = el.dataset.tab; render(); },
  'hareket-new': (el) => hareketForm(el.dataset.id, el.dataset.tip),
  'hareket-edit': (el) => { const h = data.hareketler.find((x) => x.id === el.dataset.hid); if (h) hareketForm(h.clientId, h.tip, h); },
  'hareket-delete': async (el) => {
    if (!confirm('Bu hareket silinsin mi?')) return;
    data.hareketler = data.hareketler.filter((h) => h.id !== el.dataset.hid);
    await save();
    closeModal(() => { render(); toast('Hareket silindi'); });
  },
  ekstre: (el) => ekstreForm(el.dataset.id),
  'wa-bakiye': (el) => {
    const c = clientById(el.dataset.id);
    const b = balances()[c.id] || 0;
    openWa(c, `Sayın ${c.unvan},\n${fmtD(new Date())} tarihi itibarıyla muhasebe hizmet bedeli bakiyeniz ${fmtTL(b)} olarak görünmektedir. Bilgilerinize sunarız.\n\nSaygılarımızla${S().ofisAdi ? '\n' + S().ofisAdi : ''}`);
  },
  'wa-evrak': (el) => {
    const c = clientById(el.dataset.id);
    const miss = missingEvrak(c, ui.evrakDonem);
    openWa(c, `Sayın ${c.unvan},\n${periodLabel(ui.evrakDonem)} dönemine ait aşağıdaki evraklarınızı henüz teslim almadık:\n${miss.map((m) => '• ' + m).join('\n')}\n\nBeyannamelerin zamanında verilebilmesi için en kısa sürede iletmenizi rica ederiz.${S().ofisAdi ? '\n\n' + S().ofisAdi : ''}`);
  },
  'beyan-toggle': async (el) => {
    const k = el.dataset.key;
    if (data.beyanDurum[k]) delete data.beyanDurum[k];
    else data.beyanDurum[k] = { tarih: ymd(new Date()) };
    await save();
    render();
  },
  'beyan-all': async (el) => {
    const { y, m } = ui.beyanAy;
    const list = itemsForFilingMonth(y, m).filter((i) => i.t.kod === el.dataset.kod && !i.verildi);
    if (!confirm(`${list.length} beyanname "verildi" olarak işaretlensin mi?`)) return;
    list.forEach((i) => { data.beyanDurum[i.key] = { tarih: ymd(new Date()) }; });
    await save();
    render();
    toast(`${list.length} beyanname işaretlendi`);
  },
  'beyan-ay': (el) => {
    const d = new Date(ui.beyanAy.y, ui.beyanAy.m - 1 + Number(el.dataset.d), 1);
    ui.beyanAy = { y: d.getFullYear(), m: d.getMonth() + 1 };
    render();
  },
  'beyan-filtre': (el) => { ui.beyanFiltre = el.dataset.f; render(); },
  'evrak-donem': (el) => { ui.evrakDonem = shiftPeriod(ui.evrakDonem, Number(el.dataset.d)); render(); },
  'evrak-filtre': (el) => { ui.evrakFiltre = el.dataset.f; render(); },
  'evrak-toggle': async (el) => {
    const k = evrakKey(el.dataset.cid, ui.evrakDonem, el.dataset.ad);
    if (data.evrakDurum[k]) delete data.evrakDurum[k];
    else data.evrakDurum[k] = ymd(new Date());
    await save();
    render();
  },
  backup, restore,
  tahakkuk: () => tahakkukForm(),
  'export-excel': () => exportExcel(),
  'import-excel': () => importExcel(),
  'excel-template': () => excelTemplate(),
  'beyan-tip-edit': (el) => beyanTipForm(el.dataset.kod),
  'beyan-tip-delete': async (el) => {
    if (!confirm('Bu beyanname türü ve geçmiş işaretlemeleri silinsin mi?')) return;
    const kod = el.dataset.kod;
    S().beyanTipleri = S().beyanTipleri.filter((t) => t.kod !== kod);
    data.clients.forEach((c) => { c.beyannameler = (c.beyannameler || []).filter((k) => k !== kod); });
    for (const k of Object.keys(data.beyanDurum)) if (k.split('|')[1] === kod) delete data.beyanDurum[k];
    await save();
    closeModal(() => { render(); toast('Silindi'); });
  },
  wipe: async () => {
    if (!confirm('TÜM müşteriler, cari hareketler ve ayarlar kalıcı olarak silinecek. Bu işlem geri alınamaz.\n\nDevam etmeden önce yedek aldığınızdan emin olun. Devam edilsin mi?')) return;
    if (prompt('Onaylamak için SİL yazın') !== 'SİL') { toast('İptal edildi'); return; }
    data = emptyData();
    await save();
    go('ozet', {}, false);
    toast('Tüm veriler silindi');
  }
};

document.addEventListener('click', (e) => {
  if (e.target.classList && e.target.classList.contains('modal-backdrop')) { closeModal(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = actions[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { ui.q = e.target.value; $('#clientList').innerHTML = clientListHtml(); }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'ofisForm') {
    e.preventDefault();
    const f = new FormData(e.target);
    Object.assign(S(), { ofisAdi: String(f.get('ofisAdi')).trim(), ofisBilgi: String(f.get('ofisBilgi')).trim(), uyariGun: Math.max(1, Number(f.get('uyariGun')) || 7) });
    await save(); toast('Kaydedildi');
  } else if (e.target.id === 'evrakForm') {
    e.preventDefault();
    const list = [...new Set(String(new FormData(e.target).get('liste')).split('\n').map((s) => s.trim()).filter(Boolean))];
    const eski = S().evrakListesi;
    const eklenen = list.filter((x) => !eski.includes(x));
    S().evrakListesi = list;
    // Yeni eklenen evrak türlerini tüm müşterilerin takip listesine ekle
    data.clients.forEach((c) => { if (c.evraklar) c.evraklar = [...new Set([...c.evraklar, ...eklenen])]; });
    await save(); render(); toast('Evrak listesi kaydedildi');
  }
});

// ---------- Başlat ----------
(async function init() {
  try {
    await loadData();
  } catch (e) {
    console.error(e);
    alert('Veriler yüklenemedi: ' + e.message);
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  history.replaceState(route, '');
  render();
})();
