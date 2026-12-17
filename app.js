/* SMMG - Prototipe Sistem Manajemen Membership Gym (GTB).
 * Seluruh data disimulasikan di localStorage. */
'use strict';

// =====================================================================
// Utilitas
// =====================================================================

/** SHA-256 murni JavaScript (hasil heksadesimal), untuk simulasi hash kata sandi. */
function sha256(text) {
  const isPrime = x => {
    for (let i = 2; i * i <= x; i++) if (x % i === 0) return false;
    return true;
  };
  const primes = [];
  for (let p = 2; primes.length < 64; p++) if (isPrime(p)) primes.push(p);
  const frac32 = x => (x % 1 * 4294967296) | 0;
  const K = primes.map(p => frac32(Math.pow(p, 1 / 3)));
  const H = primes.slice(0, 8).map(p => frac32(Math.pow(p, 0.5)));
  const rotr = (v, n) => (v >>> n) | (v << (32 - n));

  const bytes = unescape(encodeURIComponent(text)); // string UTF-8
  const len = (((bytes.length + 8) >> 6) + 1) * 16;
  const w = new Array(len).fill(0);
  for (let i = 0; i < bytes.length; i++) w[i >> 2] |= bytes.charCodeAt(i) << (24 - (i % 4) * 8);
  w[bytes.length >> 2] |= 0x80 << (24 - (bytes.length % 4) * 8);
  w[len - 1] = bytes.length * 8;

  for (let j = 0; j < len; j += 16) {
    const W = w.slice(j, j + 16);
    const h = H.slice();
    for (let i = 0; i < 64; i++) {
      if (i >= 16) {
        const a = W[i - 15], c = W[i - 2];
        const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
        const s1 = rotr(c, 17) ^ rotr(c, 19) ^ (c >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }
      const S1 = rotr(h[4], 6) ^ rotr(h[4], 11) ^ rotr(h[4], 25);
      const ch = (h[4] & h[5]) ^ (~h[4] & h[6]);
      const t1 = (h[7] + S1 + ch + K[i] + W[i]) | 0;
      const S0 = rotr(h[0], 2) ^ rotr(h[0], 13) ^ rotr(h[0], 22);
      const maj = (h[0] & h[1]) ^ (h[0] & h[2]) ^ (h[1] & h[2]);
      const t2 = (S0 + maj) | 0;
      h.pop();
      h.unshift((t1 + t2) | 0);
      h[4] = (h[4] + t1) | 0;
    }
    for (let i = 0; i < 8; i++) H[i] = (H[i] + h[i]) | 0;
  }
  return H.map(x => ('00000000' + (x >>> 0).toString(16)).slice(-8)).join('');
}

const $ = (sel, root = document) => root.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Tanggal disimpan sebagai string ISO "AAAA-BB-HH".
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const TODAY = new URLSearchParams(location.search).get('today') || iso(new Date());
const utc = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const addDays = (s, n) => new Date(utc(s) + n * 864e5).toISOString().slice(0, 10);
const diff = (a, b) => Math.round((utc(a) - utc(b)) / 864e5);
const nowTime = () => new Date().toTimeString().slice(0, 5);

// Format tampilan
const rp = n => 'Rp ' + Number(n).toLocaleString('id-ID');
const tgl = s => (s ? s.slice(8, 10) + '-' + s.slice(5, 7) + '-' + s.slice(0, 4) : '-');
const sisaHari = m => Math.max(diff(m.tanggal_berakhir, TODAY), 0) + ' hari';

const THRESHOLD = 7; // hari; asumsi desain (SRS belum menetapkan), dapat dikonfigurasi
const statusOf = tanggalBerakhir => {
  const sisa = diff(tanggalBerakhir, TODAY);
  return sisa < 0 ? 'TIDAK_AKTIF' : sisa <= THRESHOLD ? 'AKAN_BERAKHIR' : 'AKTIF';
};

// =====================================================================
// Data (nama tabel/kolom sama dengan Kamus Data Bab III)
// =====================================================================

const KEY = 'smmg_db_v1';
let DB;

const nextId = (arr, key) => arr.reduce((max, x) => Math.max(max, x[key]), 0) + 1;

function seed() {
  const user = (id, nama, username, pw, role) => ({
    id_user: id, nama, username, password: sha256(pw), status_aktif: 1, role,
    created_at: TODAY + ' 08:00', created_by: 1, updated_at: null, updated_by: null,
  });
  const d = {
    users: [
      user(1, 'Admin Gym', 'admin', 'admin123', 'admin'),
      user(2, 'Bima Pratama', 'trainer1', 'trainer123', 'trainer'),
      user(3, 'Citra Lestari', 'trainer2', 'trainer123', 'trainer'),
      user(4, 'Owner Gym', 'owner', 'owner123', 'owner'),
    ],
    member: [],
    trainer: [
      { id_user: 2, no_telepon: '081200000002', spesialisasi: 'Strength' },
      { id_user: 3, no_telepon: '081200000003', spesialisasi: 'Yoga' },
    ],
    paket: [
      { id_paket: 1, nama_paket: 'Bulanan', harga: 200000, durasi: 30, status_aktif: 1 },
      { id_paket: 2, nama_paket: '3 Bulan', harga: 540000, durasi: 90, status_aktif: 1 },
      { id_paket: 3, nama_paket: 'Tahunan', harga: 1800000, durasi: 365, status_aktif: 1 },
    ],
    membership: [], pembayaran: [], riwayat: [], kunjungan: [], jadwal: [], member_jadwal: [],
  };

  const names = ['Rizky Ananda', 'Sinta Maharani', 'Dimas Prakoso', 'Laila Putri', 'Agus Setiawan', 'Nadia Safitri', 'Fajar Nugroho', 'Maya Kusuma'];
  // [id_paket, hari relatif tanggal berakhir]: variasi status
  const plans = [[1, 2], [2, 4], [1, 6], [1, -5], [2, 40], [3, 200], [1, 20], [2, -30]];

  names.forEach((nama, i) => {
    const id = 10 + i;
    d.users.push(user(id, nama, 'member' + (i + 1), 'member123', 'member'));
    d.member.push({
      id_user: id, nomor_member: 'M-' + String(i + 1).padStart(4, '0'), alamat: 'Kudus',
      no_telepon: '08120000' + String(100 + i), tanggal_daftar: addDays(TODAY, -120),
    });

    const [idPaket, rel] = plans[i];
    const paket = d.paket[idPaket - 1];
    const akhir = addDays(TODAY, rel);
    const mulai = addDays(akhir, -paket.durasi);
    d.membership.push({
      id_membership: i + 1, id_user: id, id_paket: idPaket, tanggal_mulai: mulai, tanggal_berakhir: akhir,
      status: statusOf(akhir), created_by: 1, updated_by: null,
    });
    d.pembayaran.push({
      id_pembayaran: i + 1, id_membership: i + 1, tanggal_pembayaran: mulai, jumlah: paket.harga,
      metode: ['CASH', 'TRANSFER', 'QRIS'][i % 3], status: 'LUNAS', created_by: 1, updated_by: null,
    });
    d.kunjungan.push({
      id_kunjungan: i + 1, id_user: id, tanggal_checkin: addDays(TODAY, -(i % 5)),
      waktu_checkin: '0' + (6 + i % 4) + ':30', created_by: 1,
    });
  });

  d.jadwal = [
    { id_jadwal: 1, id_user_trainer: 2, tanggal: addDays(TODAY, 1), jam_mulai: '09:00', jam_selesai: '10:00', jenis_latihan: 'Strength' },
    { id_jadwal: 2, id_user_trainer: 3, tanggal: addDays(TODAY, 2), jam_mulai: '16:00', jam_selesai: '17:00', jenis_latihan: 'Yoga' },
  ];
  d.member_jadwal = [{ id_user: 10, id_jadwal: 1 }, { id_user: 11, id_jadwal: 2 }];
  return d;
}

const save = () => localStorage.setItem(KEY, JSON.stringify(DB));

function load() {
  try { DB = JSON.parse(localStorage.getItem(KEY)); } catch (e) { DB = null; }
  if (!DB || !DB.users) {
    DB = seed();
    save();
  }
}

// Pencarian baris berdasarkan kunci
const U = id => DB.users.find(x => x.id_user === id);
const M = id => DB.member.find(x => x.id_user === id);
const PK = id => DB.paket.find(x => x.id_paket === id);
const MS = id => DB.membership.find(x => x.id_membership === id);

const byBerakhirDesc = (a, b) => b.tanggal_berakhir.localeCompare(a.tanggal_berakhir);
const latestMembership = idUser => DB.membership.filter(x => x.id_user === idUser).sort(byBerakhirDesc)[0];
const memberLabel = m => `${m.nomor_member} · ${U(m.id_user).nama}`;

/** Perbarui status membership yang berubah karena tanggal hari ini. */
function cekStatus() {
  let changed = false;
  DB.membership.forEach(m => {
    const s = statusOf(m.tanggal_berakhir);
    if (s !== m.status) { m.status = s; changed = true; }
  });
  if (changed) save();
}

// =====================================================================
// Sesi
// =====================================================================

const SESSION_KEY = 'smmg_me';
let me = null;
const sess = () => {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
};

// =====================================================================
// Helper UI
// =====================================================================

const BADGE_CLASS = { AKTIF: 'g', LUNAS: 'g', AKAN_BERAKHIR: 'y', TERTUNDA: 'y', TIDAK_AKTIF: 'r', DIBATALKAN: 'r' };
const badge = s => `<span class="b ${BADGE_CLASS[s] || 'n'}">${esc(s)}</span>`;
const activeBadge = flag => badge(flag ? 'AKTIF' : 'TIDAK_AKTIF');
const toggleLabel = flag => (flag ? 'Nonaktifkan' : 'Aktifkan');

/** Gabungkan baris tabel; tampilkan pesan kosong bila tidak ada data. */
const rows = (list, render, cols, emptyMsg) => list.map(render).join('') || `<tr><td colspan="${cols}">${emptyMsg}</td></tr>`;

function toast(msg, type = 'ok') {
  let t = $('#toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
    document.body.appendChild(t);
  }
  t.innerHTML = `<div class="alert ${type}">${esc(msg)}</div>`;
  clearTimeout(t._t);
  t._t = setTimeout(() => (t.innerHTML = ''), 4500);
}

function confirmBox(msg) {
  return new Promise(resolve => {
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Konfirmasi">
      <p id="cmsg">${esc(msg)}</p>
      <div class="btns"><button class="btn" id="cy">Ya, lanjutkan</button><button class="btn o" id="cn">Batal</button></div>
    </div>`;
    document.body.appendChild(m);
    const close = answer => { m.remove(); resolve(answer); };
    $('#cy', m).focus();
    $('#cy', m).onclick = () => close(true);
    $('#cn', m).onclick = () => close(false);
  });
}

const hasErrors = errs => Object.keys(errs).length > 0;

/** Tampilkan pesan galat di bawah tiap field (id field = kunci objek). */
function showErrors(errs) {
  document.querySelectorAll('.err').forEach(e => e.remove());
  document.querySelectorAll('.inv').forEach(e => e.classList.remove('inv'));
  let first = null;
  for (const [k, v] of Object.entries(errs)) {
    const el = document.getElementById(k);
    const p = document.createElement('div');
    p.className = 'err';
    p.id = 'err-' + k;
    p.textContent = v;
    if (el) {
      el.classList.add('inv');
      el.setAttribute('aria-invalid', 'true');
      el.insertAdjacentElement('afterend', p);
      first = first || el;
    } else {
      $('form')?.prepend(p);
    }
  }
  first?.focus();
}

const val = id => {
  const e = document.getElementById(id);
  return e ? e.value.trim() : '';
};

/** Daftar <option>; label berupa nama kolom atau fungsi. */
const opts = (arr, valueKey, label, selected) => arr.map(x => {
  const sel = String(x[valueKey]) === String(selected) ? ' selected' : '';
  const text = typeof label === 'function' ? label(x) : x[label];
  return `<option value="${esc(x[valueKey])}"${sel}>${esc(text)}</option>`;
}).join('');

/** Pemilih member dengan kotak pencarian. */
function picker(id = 'id_user', list = DB.member) {
  return `<div class="f"><label for="cari_${id}">Cari member (nama atau nomor)</label><input id="cari_${id}" placeholder="Ketik untuk mencari"></div>
    <div class="f"><label for="${id}">Member *</label><select id="${id}"><option value="">- pilih member -</option>${opts(list, 'id_user', memberLabel)}</select></div>`;
}

function bindPicker(id = 'id_user') {
  const q = $('#cari_' + id), s = $('#' + id);
  if (!q) return;
  q.oninput = () => {
    const term = q.value.toLowerCase();
    const options = [...s.options].slice(1); // lewati opsi "- pilih member -"
    options.forEach(o => (o.hidden = !o.textContent.toLowerCase().includes(term)));
    const visible = options.filter(o => !o.hidden);
    if (visible.length === 1) s.value = visible[0].value;
  };
}

// =====================================================================
// Navigasi dan halaman
// =====================================================================

const ROLE_LABEL = { admin: 'Admin Gym', member: 'Member', trainer: 'Trainer', owner: 'Owner/Manajer' };
const NAV = {
  admin: [['dashboard', 'Dashboard'], ['member', 'Data Member'], ['paket', 'Paket Membership'], ['membership', 'Membership'],
    ['pembayaran', 'Pembayaran'], ['checkin', 'Check-in'], ['trainer', 'Trainer dan Jadwal'], ['laporan', 'Laporan']],
  member: [['paket-saya', 'Paket Membership'], ['status', 'Status Membership'], ['riwayat-bayar', 'Riwayat Pembayaran'], ['riwayat-kunjungan', 'Riwayat Kunjungan']],
  trainer: [['jadwal-saya', 'Jadwal Latihan']],
  owner: [['laporan', 'Laporan']],
};
const HOME = { admin: 'dashboard', member: 'status', trainer: 'jadwal-saya', owner: 'laporan' };

/** Daftar halaman: { roles, title, view(arg) -> HTML, after(arg) untuk memasang event }. */
const P = {};

// ---------- Admin: dashboard ----------
P.dashboard = {
  roles: ['admin'],
  title: 'Dashboard Admin',
  view() {
    const ms = DB.membership;
    const aktif = ms.filter(m => m.status === 'AKTIF' || m.status === 'AKAN_BERAKHIR').length;
    const akanBerakhir = ms.filter(m => m.status === 'AKAN_BERAKHIR');
    const bulan = TODAY.slice(0, 7);
    const total = DB.pembayaran
      .filter(p => p.status === 'LUNAS' && p.tanggal_pembayaran.startsWith(bulan))
      .reduce((sum, p) => sum + Number(p.jumlah), 0);
    const checkinHariIni = DB.kunjungan.filter(k => k.tanggal_checkin === TODAY).length;

    return `<div class="kpis">
        <div class="kpi"><span>Member aktif</span><b id="k-aktif">${aktif}</b></div>
        <div class="kpi"><span>Akan berakhir (≤ ${THRESHOLD} hari)</span><b id="k-ab">${akanBerakhir.length}</b></div>
        <div class="kpi"><span>Check-in hari ini</span><b id="k-ci">${checkinHariIni}</b></div>
        <div class="kpi"><span>Pembayaran bulan ini (LUNAS)</span><b>${rp(total)}</b></div>
      </div>
      <div class="btns">
        <a class="btn" href="#/member/baru">+ Registrasi Member</a>
        <a class="btn o" href="#/pembayaran">+ Catat Pembayaran</a>
        <a class="btn o" href="#/checkin">+ Check-in</a>
      </div>
      <div class="card"><h2>Membership yang akan berakhir (UC-14)</h2><div class="scroll"><table id="t-akan">
        <tr><th>Nomor member</th><th>Nama</th><th>Paket</th><th>Berakhir</th><th>Sisa</th><th>Status</th><th></th></tr>
        ${rows(akanBerakhir, m => `<tr>
          <td>${esc(M(m.id_user).nomor_member)}</td><td>${esc(U(m.id_user).nama)}</td><td>${esc(PK(m.id_paket).nama_paket)}</td>
          <td>${tgl(m.tanggal_berakhir)}</td><td>${diff(m.tanggal_berakhir, TODAY)} hari</td><td>${badge(m.status)}</td>
          <td><a class="btn o s" href="#/membership/${m.id_membership}">Perpanjang</a></td></tr>`,
          7, 'Tidak ada membership yang akan berakhir.')}
      </table></div></div>`;
  },
};

// ---------- Admin: data member ----------
P.member = {
  roles: ['admin'],
  title: 'Data Member',
  view() {
    return `<div class="btns"><a class="btn" href="#/member/baru">+ Registrasi Member</a></div>
      <div class="card">
        <div class="f"><label for="q">Cari member (nama atau nomor member) - UC-13</label><input id="q" placeholder="Contoh: Rizky atau M-0001"></div>
        <div class="scroll"><table id="t-member">
          <tr><th>Nomor</th><th>Nama</th><th>Username</th><th>Telepon</th><th>Status membership</th><th>Akun</th><th></th></tr>
          <tbody id="tb"></tbody>
        </table></div>
      </div>`;
  },
  after() {
    const draw = () => {
      const q = val('q').toLowerCase();
      const list = DB.member.filter(m => (U(m.id_user).nama + ' ' + m.nomor_member).toLowerCase().includes(q));
      $('#tb').innerHTML = rows(list, m => {
        const u = U(m.id_user);
        const ms = latestMembership(m.id_user);
        return `<tr><td>${esc(m.nomor_member)}</td><td>${esc(u.nama)}</td><td>${esc(u.username)}</td><td>${esc(m.no_telepon || '-')}</td>
          <td>${ms ? badge(ms.status) : '-'}</td><td>${activeBadge(u.status_aktif)}</td>
          <td><a class="btn o s" href="#/member/ubah/${m.id_user}">Ubah</a> <button class="btn o s" data-tog="${m.id_user}">${toggleLabel(u.status_aktif)}</button></td></tr>`;
      }, 7, 'Tidak ada data.');
    };
    draw();
    $('#q').oninput = draw;
    $('#tb').onclick = async e => {
      const id = +e.target.dataset.tog;
      if (!id) return;
      const u = U(id);
      if (!await confirmBox(toggleLabel(u.status_aktif) + ' akun ' + u.nama + '?')) return;
      u.status_aktif = u.status_aktif ? 0 : 1;
      u.updated_at = TODAY;
      u.updated_by = me.id_user;
      save();
      toast('Status akun ' + u.nama + ' diperbarui.');
      draw();
    };
  },
};

P['member/baru'] = { roles: ['admin'], title: 'Registrasi Member', view: () => memberForm(), after: () => bindMemberForm() };
P['member/ubah'] = { roles: ['admin'], title: 'Ubah Data Member', view: a => memberForm(+a), after: a => bindMemberForm(+a) };

/** Form registrasi (tanpa id) atau ubah member (dengan id). */
function memberForm(id) {
  const m = id ? M(id) : null;
  const u = id ? U(id) : null;
  const ro = id ? 'readonly' : '';
  return `<div class="card"><p class="sub">Kolom bertanda * wajib diisi.</p><form id="f" novalidate>
    <div class="row">
      <div>
        <div class="f"><label for="nama">Nama lengkap *</label><input id="nama" value="${esc(u?.nama)}" maxlength="100"></div>
        <div class="f"><label for="username">Username *</label><input id="username" value="${esc(u?.username)}" maxlength="50" ${ro}></div>
        ${id ? '' : '<div class="f"><label for="password">Kata sandi awal * (minimal 8 karakter)</label><input id="password" type="password" autocomplete="new-password"></div>'}
        <div class="f"><label for="nomor_member">Nomor member *</label><input id="nomor_member" value="${esc(m?.nomor_member)}" maxlength="30" ${ro}></div>
      </div>
      <div>
        <div class="f"><label for="alamat">Alamat</label><textarea id="alamat" rows="3">${esc(m?.alamat)}</textarea></div>
        <div class="f"><label for="no_telepon">No. telepon (angka)</label><input id="no_telepon" value="${esc(m?.no_telepon)}" maxlength="20"></div>
        <div class="f"><label for="tanggal_daftar">Tanggal daftar *</label><input id="tanggal_daftar" type="date" value="${m?.tanggal_daftar || TODAY}"></div>
      </div>
    </div>
    <button class="btn" type="submit">Simpan</button> <a class="btn o" href="#/member">Batal</a>
  </form></div>`;
}

function bindMemberForm(id) {
  $('#f').onsubmit = e => {
    e.preventDefault();
    const nama = val('nama'), username = val('username'), password = id ? '' : val('password');
    const nomor = val('nomor_member'), telepon = val('no_telepon'), tanggalDaftar = val('tanggal_daftar');
    const sameText = (a, b) => a.toLowerCase() === b.toLowerCase();
    const er = {};

    if (!nama) er.nama = 'Nama wajib diisi.';
    if (!username) er.username = 'Username wajib diisi.';
    else if (!id && DB.users.some(x => sameText(x.username, username))) er.username = 'Username sudah digunakan.';
    if (!id) {
      if (!password) er.password = 'Kata sandi wajib diisi.';
      else if (password.length < 8) er.password = 'Kata sandi minimal 8 karakter.';
    }
    if (!nomor) er.nomor_member = 'Nomor member wajib diisi.';
    else if (!id && DB.member.some(x => sameText(x.nomor_member, nomor))) er.nomor_member = 'Nomor member sudah digunakan.';
    if (telepon && !/^\d+$/.test(telepon)) er.no_telepon = 'No. telepon hanya boleh berisi angka.';
    if (!tanggalDaftar) er.tanggal_daftar = 'Tanggal daftar wajib diisi.';
    else if (tanggalDaftar > TODAY) er.tanggal_daftar = 'Tanggal daftar tidak boleh melebihi hari ini.';
    if (hasErrors(er)) return showErrors(er);

    if (id) {
      const u = U(id), m = M(id);
      u.nama = nama;
      u.updated_at = TODAY;
      u.updated_by = me.id_user;
      Object.assign(m, { alamat: val('alamat'), no_telepon: telepon, tanggal_daftar: tanggalDaftar });
      save();
      toast('Data member diperbarui.');
    } else {
      const newId = nextId(DB.users, 'id_user');
      DB.users.push({
        id_user: newId, nama, username, password: sha256(password), status_aktif: 1, role: 'member',
        created_at: TODAY + ' ' + nowTime(), created_by: me.id_user, updated_at: null, updated_by: null,
      });
      DB.member.push({ id_user: newId, nomor_member: nomor, alamat: val('alamat'), no_telepon: telepon, tanggal_daftar: tanggalDaftar });
      save();
      toast('Member ' + nama + ' berhasil didaftarkan (nomor ' + nomor + ').');
    }
    location.hash = '#/member';
  };
}

// ---------- Admin: paket membership ----------
P.paket = {
  roles: ['admin'],
  title: 'Paket Membership',
  view() {
    return `<div class="card"><h2>Daftar paket (UC-04)</h2><div class="scroll"><table id="t-paket">
        <tr><th>Nama</th><th>Harga</th><th>Durasi</th><th>Status</th><th></th></tr>
        ${DB.paket.map(p => `<tr><td>${esc(p.nama_paket)}</td><td>${rp(p.harga)}</td><td>${p.durasi} hari</td><td>${activeBadge(p.status_aktif)}</td>
          <td><button class="btn o s" data-ed="${p.id_paket}">Ubah</button> <button class="btn o s" data-tg="${p.id_paket}">${toggleLabel(p.status_aktif)}</button></td></tr>`).join('')}
      </table></div></div>
      <div class="card"><h2 id="ft">Tambah paket</h2><form id="f" novalidate>
        <input type="hidden" id="id_paket">
        <div class="row">
          <div class="f"><label for="nama_paket">Nama paket *</label><input id="nama_paket" maxlength="100"></div>
          <div class="f"><label for="harga">Harga (Rp) *</label><input id="harga" type="number" min="0"></div>
          <div class="f"><label for="durasi">Durasi (hari) *</label><input id="durasi" type="number" min="1"></div>
        </div>
        <button class="btn" type="submit">Simpan</button>
      </form></div>`;
  },
  after() {
    $('#t-paket').onclick = async e => {
      const editId = +e.target.dataset.ed, toggleId = +e.target.dataset.tg;
      if (editId) {
        const p = PK(editId);
        $('#id_paket').value = editId;
        $('#nama_paket').value = p.nama_paket;
        $('#harga').value = p.harga;
        $('#durasi').value = p.durasi;
        $('#ft').textContent = 'Ubah paket';
        $('#nama_paket').focus();
      }
      if (toggleId) {
        const p = PK(toggleId);
        if (!await confirmBox(toggleLabel(p.status_aktif) + ' paket ' + p.nama_paket + '?')) return;
        p.status_aktif = p.status_aktif ? 0 : 1;
        save();
        toast('Status paket diperbarui.');
        route();
      }
    };
    $('#f').onsubmit = e => {
      e.preventDefault();
      const nama = val('nama_paket'), harga = val('harga'), durasi = val('durasi');
      const er = {};
      if (!nama) er.nama_paket = 'Nama paket wajib diisi.';
      if (harga === '' || +harga < 0) er.harga = 'Harga wajib diisi dan tidak boleh negatif.';
      if (!durasi || +durasi <= 0 || !Number.isInteger(+durasi)) er.durasi = 'Durasi wajib berupa bilangan bulat lebih dari 0.';
      if (hasErrors(er)) return showErrors(er);

      const data = { nama_paket: nama, harga: +harga, durasi: +durasi };
      const id = +val('id_paket');
      if (id) Object.assign(PK(id), data);
      else DB.paket.push({ id_paket: nextId(DB.paket, 'id_paket'), ...data, status_aktif: 1 });
      save();
      toast('Paket disimpan.');
      route();
    };
  },
};

// ---------- Admin: membership ----------
P.membership = {
  roles: ['admin'],
  title: 'Membership',
  view() {
    const paketAktif = DB.paket.filter(p => p.status_aktif);
    const list = DB.membership.slice().sort((a, b) => b.id_membership - a.id_membership);
    return `<div class="card"><h2>Catat pemilihan paket (UC-06)</h2><form id="f" novalidate>
        <div class="row">
          <div>${picker('id_user')}</div>
          <div>
            <div class="f"><label for="id_paket">Paket *</label><select id="id_paket"><option value="">- pilih paket -</option>${opts(paketAktif, 'id_paket', p => `${p.nama_paket} · ${rp(p.harga)} · ${p.durasi} hari`)}</select></div>
            <div class="f"><label for="tanggal_mulai">Tanggal mulai *</label><input id="tanggal_mulai" type="date" value="${TODAY}"></div>
          </div>
        </div>
        <button class="btn" type="submit">Simpan</button>
      </form></div>
      <div class="card"><h2>Daftar membership (UC-08, UC-09)</h2><div class="scroll"><table id="t-ms">
        <tr><th>Member</th><th>Paket</th><th>Mulai</th><th>Berakhir</th><th>Sisa</th><th>Status</th><th></th></tr>
        ${list.map(m => `<tr><td>${esc(memberLabel(M(m.id_user)))}</td><td>${esc(PK(m.id_paket).nama_paket)}</td>
          <td>${tgl(m.tanggal_mulai)}</td><td>${tgl(m.tanggal_berakhir)}</td><td>${sisaHari(m)}</td><td>${badge(m.status)}</td>
          <td><a class="btn o s" href="#/membership/${m.id_membership}">Detail</a></td></tr>`).join('')}
      </table></div></div>`;
  },
  after() {
    bindPicker();
    $('#f').onsubmit = e => {
      e.preventDefault();
      const idUser = val('id_user'), idPaket = val('id_paket'), mulai = val('tanggal_mulai');
      const er = {};
      if (!idUser) er.id_user = 'Pilih member terlebih dahulu.';
      if (!idPaket) er.id_paket = 'Pilih paket terlebih dahulu.';
      if (!mulai) er.tanggal_mulai = 'Tanggal mulai wajib diisi.';
      if (hasErrors(er)) return showErrors(er);

      const id = nextId(DB.membership, 'id_membership');
      const akhir = addDays(mulai, PK(+idPaket).durasi);
      DB.membership.push({
        id_membership: id, id_user: +idUser, id_paket: +idPaket, tanggal_mulai: mulai, tanggal_berakhir: akhir,
        status: statusOf(akhir), created_by: me.id_user, updated_by: null,
      });
      save();
      toast('Membership dicatat. Berlaku sampai ' + tgl(akhir) + '.');
      location.hash = '#/membership/' + id;
    };
  },
};

P['membership/detail'] = {
  roles: ['admin'],
  title: 'Detail Membership',
  view(a) {
    const m = MS(+a);
    if (!m) return '<div class="alert er">Membership tidak ditemukan (404).</div>';
    const riwayat = DB.riwayat.filter(r => r.id_membership === m.id_membership);
    const bayar = DB.pembayaran.filter(p => p.id_membership === m.id_membership);
    const field = (label, value, id) => `<tr><td><b>${label}</b></td><td${id ? ` id="${id}"` : ''}>${value}</td></tr>`;

    return `<div class="row">
        <div class="card"><h2>Data membership</h2><table id="t-det">
          ${field('Member', esc(memberLabel(M(m.id_user))))}
          ${field('Paket', esc(PK(m.id_paket).nama_paket))}
          ${field('Tanggal mulai', tgl(m.tanggal_mulai))}
          ${field('Tanggal berakhir', tgl(m.tanggal_berakhir), 'd-akhir')}
          ${field('Sisa hari', sisaHari(m))}
          ${field('Status', badge(m.status), 'd-status')}
        </table></div>
        <div class="card"><h2>Perpanjang membership (UC-10)</h2><form id="f" novalidate>
          <div class="f"><label for="tanggal_berakhir_baru">Tanggal berakhir baru *</label><input id="tanggal_berakhir_baru" type="date"></div>
          <button class="btn" type="submit">Simpan perpanjangan</button>
        </form></div>
      </div>
      <div class="card"><h2>Riwayat perpanjangan</h2><div class="scroll"><table id="t-rv">
        <tr><th>Tanggal perpanjangan</th><th>Berakhir lama</th><th>Berakhir baru</th><th>Admin</th></tr>
        ${rows(riwayat, r => `<tr><td>${tgl(r.tanggal_perpanjangan.slice(0, 10))} ${r.tanggal_perpanjangan.slice(11)}</td>
          <td>${tgl(r.tanggal_berakhir_lama)}</td><td>${tgl(r.tanggal_berakhir_baru)}</td><td>${esc(U(r.id_admin).nama)}</td></tr>`,
          4, 'Belum ada perpanjangan.')}
      </table></div></div>
      <div class="card"><h2>Pembayaran terkait</h2><div class="scroll"><table>
        <tr><th>Tanggal</th><th>Jumlah</th><th>Metode</th><th>Status</th></tr>
        ${rows(bayar, p => `<tr><td>${tgl(p.tanggal_pembayaran)}</td><td>${rp(p.jumlah)}</td><td>${p.metode}</td><td>${badge(p.status)}</td></tr>`,
          4, 'Belum ada pembayaran.')}
      </table></div></div>`;
  },
  after(a) {
    const m = MS(+a);
    if (!m) return;
    $('#f').onsubmit = async e => {
      e.preventDefault();
      const baru = val('tanggal_berakhir_baru');
      const er = {};
      if (!baru) er.tanggal_berakhir_baru = 'Tanggal berakhir baru wajib diisi.';
      else if (baru <= m.tanggal_berakhir) er.tanggal_berakhir_baru = 'Tanggal berakhir baru harus setelah tanggal berakhir lama.';
      else if (baru <= TODAY) er.tanggal_berakhir_baru = 'Tanggal berakhir baru harus setelah hari ini.';
      if (hasErrors(er)) return showErrors(er);
      if (!await confirmBox('Perpanjang membership sampai ' + tgl(baru) + '?')) return;

      DB.riwayat.push({
        id_riwayat: nextId(DB.riwayat, 'id_riwayat'), id_membership: m.id_membership, id_admin: me.id_user,
        tanggal_perpanjangan: TODAY + ' ' + nowTime(), tanggal_berakhir_lama: m.tanggal_berakhir, tanggal_berakhir_baru: baru,
      });
      m.tanggal_berakhir = baru;
      m.status = statusOf(baru);
      m.updated_by = me.id_user;
      save();
      toast('Membership diperpanjang. Status: ' + m.status + '.');
      route();
    };
  },
};

// ---------- Admin: pembayaran ----------
const radios = (name, values, checked) => values
  .map(v => `<label><input type="radio" name="${name}" value="${v}"${v === checked ? ' checked' : ''}> ${v}</label>`).join('');

P.pembayaran = {
  roles: ['admin'],
  title: 'Pembayaran',
  view() {
    const list = DB.membership.slice().sort((a, b) => b.id_membership - a.id_membership);
    const label = m => `${memberLabel(M(m.id_user))} · ${PK(m.id_paket).nama_paket} · berakhir ${tgl(m.tanggal_berakhir)}`;
    return `<div class="card"><h2>Catat pembayaran (UC-07)</h2><form id="f" novalidate>
        <div class="row">
          <div>
            <div class="f"><label for="id_membership">Membership *</label><select id="id_membership"><option value="">- pilih membership -</option>${opts(list, 'id_membership', label)}</select></div>
            <div class="f"><label for="tanggal_pembayaran">Tanggal pembayaran *</label><input id="tanggal_pembayaran" type="date" value="${TODAY}"></div>
            <div class="f"><label for="jumlah">Jumlah (Rp) *</label><input id="jumlah" type="number" step="1000"></div>
          </div>
          <div>
            <div class="f rad"><label>Metode *</label><span id="metode">${radios('metode', ['CASH', 'TRANSFER', 'QRIS'])}</span></div>
            <div class="f rad"><label>Status *</label><span id="status">${radios('status', ['LUNAS', 'TERTUNDA', 'DIBATALKAN'], 'LUNAS')}</span></div>
          </div>
        </div>
        <button class="btn" type="submit">Simpan</button>
      </form></div>
      <div class="card"><h2>Riwayat pembayaran (UC-18)</h2>${payTable(DB.pembayaran, true)}</div>`;
  },
  after() {
    $('#f').onsubmit = async e => {
      e.preventDefault();
      const idMembership = val('id_membership'), tanggal = val('tanggal_pembayaran'), jumlah = val('jumlah');
      const metode = $('input[name=metode]:checked'), status = $('input[name=status]:checked');
      const er = {};
      if (!idMembership) er.id_membership = 'Pilih membership terlebih dahulu.';
      if (!tanggal) er.tanggal_pembayaran = 'Tanggal pembayaran wajib diisi.';
      else if (tanggal > TODAY) er.tanggal_pembayaran = 'Tanggal pembayaran tidak boleh melebihi hari ini.';
      if (jumlah === '' || !(+jumlah > 0)) er.jumlah = 'Jumlah pembayaran harus lebih dari 0.';
      if (!metode) er.metode = 'Pilih metode pembayaran.';
      if (hasErrors(er)) return showErrors(er);
      if (!await confirmBox('Simpan pembayaran ' + rp(jumlah) + '?')) return;

      DB.pembayaran.push({
        id_pembayaran: nextId(DB.pembayaran, 'id_pembayaran'), id_membership: +idMembership, tanggal_pembayaran: tanggal,
        jumlah: +jumlah, metode: metode.value, status: status.value, created_by: me.id_user, updated_by: null,
      });
      save();
      toast('Pembayaran berhasil dicatat.');
      route();
    };
  },
};

/** Tabel pembayaran; showMember menambah kolom nama member. */
function payTable(list, showMember) {
  const sorted = list.slice().sort((a, b) => b.tanggal_pembayaran.localeCompare(a.tanggal_pembayaran) || b.id_pembayaran - a.id_pembayaran);
  return `<div class="scroll"><table id="t-pay">
    <tr><th>Tanggal</th>${showMember ? '<th>Member</th>' : ''}<th>Paket</th><th>Jumlah</th><th>Metode</th><th>Status</th></tr>
    ${rows(sorted, p => {
      const m = MS(p.id_membership);
      return `<tr><td>${tgl(p.tanggal_pembayaran)}</td>${showMember ? `<td>${esc(U(m.id_user).nama)}</td>` : ''}
        <td>${esc(PK(m.id_paket).nama_paket)}</td><td>${rp(p.jumlah)}</td><td>${p.metode}</td><td>${badge(p.status)}</td></tr>`;
    }, 6, 'Belum ada pembayaran.')}
  </table></div>`;
}

// ---------- Admin: check-in ----------
P.checkin = {
  roles: ['admin'],
  title: 'Check-in',
  view() {
    return `<div class="card"><h2>Catat check-in (UC-11)</h2><form id="f" novalidate>
        ${picker('id_user')}
        <button class="btn" type="submit">Catat check-in</button>
      </form></div>
      <div class="card"><h2>Kunjungan terbaru</h2>${visitTable(DB.kunjungan.slice(-10).reverse(), true)}</div>`;
  },
  after() {
    bindPicker();
    $('#f').onsubmit = e => {
      e.preventDefault();
      const idUser = +val('id_user');
      if (!idUser) return showErrors({ id_user: 'Pilih member terlebih dahulu.' });
      const u = U(idUser);
      if (!u.status_aktif) return showErrors({ id_user: 'Akun member nonaktif; check-in tidak dapat dicatat.' });

      DB.kunjungan.push({
        id_kunjungan: nextId(DB.kunjungan, 'id_kunjungan'), id_user: idUser,
        tanggal_checkin: TODAY, waktu_checkin: nowTime(), created_by: me.id_user,
      });
      save();
      const punyaMembershipAktif = DB.membership.some(m => m.id_user === idUser && m.status !== 'TIDAK_AKTIF');
      if (punyaMembershipAktif) toast('Check-in ' + u.nama + ' tercatat.');
      else toast('Check-in tercatat, tetapi membership ' + u.nama + ' tidak aktif (perlu perpanjangan).', 'wn');
      route();
    };
  },
};

/** Tabel kunjungan; showMember menambah kolom nama member. */
function visitTable(list, showMember) {
  return `<div class="scroll"><table id="t-visit">
    <tr><th>Tanggal</th><th>Waktu</th>${showMember ? '<th>Member</th>' : ''}</tr>
    ${rows(list, k => `<tr><td>${tgl(k.tanggal_checkin)}</td><td>${k.waktu_checkin}</td>${showMember ? `<td>${esc(U(k.id_user).nama)}</td>` : ''}</tr>`,
      3, 'Belum ada kunjungan.')}
  </table></div>`;
}

// ---------- Admin: trainer dan jadwal ----------
P.trainer = {
  roles: ['admin'],
  title: 'Trainer dan Jadwal Latihan',
  view() {
    const trainers = DB.trainer;
    return `<div class="card"><h2>Data trainer (UC-15)</h2><div class="scroll"><table id="t-trainer">
        <tr><th>Nama</th><th>Username</th><th>Telepon</th><th>Spesialisasi</th></tr>
        ${trainers.map(t => `<tr><td>${esc(U(t.id_user).nama)}</td><td>${esc(U(t.id_user).username)}</td><td>${esc(t.no_telepon || '-')}</td><td>${esc(t.spesialisasi || '-')}</td></tr>`).join('')}
      </table></div></div>
      <div class="card"><h2>Tambah jadwal latihan (UC-16)</h2><form id="f" novalidate>
        <div class="row">
          <div>
            <div class="f"><label for="id_user_trainer">Trainer *</label><select id="id_user_trainer"><option value="">- pilih trainer -</option>${opts(trainers, 'id_user', t => U(t.id_user).nama)}</select></div>
            <div class="f"><label for="tanggal">Tanggal *</label><input id="tanggal" type="date"></div>
            <div class="f"><label for="jam_mulai">Jam mulai *</label><input id="jam_mulai" type="time"></div>
            <div class="f"><label for="jam_selesai">Jam selesai *</label><input id="jam_selesai" type="time"></div>
            <div class="f"><label for="jenis_latihan">Jenis latihan *</label><input id="jenis_latihan" maxlength="100"></div>
          </div>
          <div class="f"><label for="peserta">Peserta (opsional, tahan Ctrl untuk memilih banyak)</label><select id="peserta" multiple size="9">${opts(DB.member, 'id_user', memberLabel)}</select></div>
        </div>
        <button class="btn" type="submit">Simpan jadwal</button>
      </form></div>
      <div class="card"><h2>Daftar jadwal</h2>${jadwalTable(DB.jadwal, true)}</div>`;
  },
  after() {
    $('#f').onsubmit = e => {
      e.preventDefault();
      const trainer = val('id_user_trainer'), tanggal = val('tanggal'), mulai = val('jam_mulai'), selesai = val('jam_selesai'), jenis = val('jenis_latihan');
      const er = {};
      if (!trainer) er.id_user_trainer = 'Pilih trainer.';
      if (!tanggal) er.tanggal = 'Tanggal wajib diisi.';
      if (!mulai) er.jam_mulai = 'Jam mulai wajib diisi.';
      if (!selesai) er.jam_selesai = 'Jam selesai wajib diisi.';
      else if (mulai && selesai <= mulai) er.jam_selesai = 'Jam selesai harus setelah jam mulai.';
      if (!jenis) er.jenis_latihan = 'Jenis latihan wajib diisi.';
      if (!hasErrors(er)) {
        const bentrok = DB.jadwal.find(x => x.id_user_trainer === +trainer && x.tanggal === tanggal && mulai < x.jam_selesai && selesai > x.jam_mulai);
        if (bentrok) er.jam_mulai = 'Jadwal berbenturan dengan jadwal ' + bentrok.jam_mulai + '-' + bentrok.jam_selesai + ' milik trainer yang sama.';
      }
      if (hasErrors(er)) return showErrors(er);

      const id = nextId(DB.jadwal, 'id_jadwal');
      DB.jadwal.push({ id_jadwal: id, id_user_trainer: +trainer, tanggal, jam_mulai: mulai, jam_selesai: selesai, jenis_latihan: jenis });
      [...$('#peserta').selectedOptions].forEach(o => DB.member_jadwal.push({ id_user: +o.value, id_jadwal: id }));
      save();
      toast('Jadwal latihan disimpan.');
      route();
    };
  },
};

/** Tabel jadwal; showTrainer menambah kolom nama trainer. */
function jadwalTable(list, showTrainer) {
  const sorted = list.slice().sort((a, b) => (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai));
  const peserta = j => DB.member_jadwal.filter(x => x.id_jadwal === j.id_jadwal).map(x => esc(U(x.id_user).nama)).join(', ') || '-';
  return `<div class="scroll"><table id="t-jadwal">
    <tr><th>Tanggal</th><th>Jam</th>${showTrainer ? '<th>Trainer</th>' : ''}<th>Jenis</th><th>Peserta</th></tr>
    ${rows(sorted, j => `<tr><td>${tgl(j.tanggal)}</td><td>${j.jam_mulai}-${j.jam_selesai}</td>
      ${showTrainer ? `<td>${esc(U(j.id_user_trainer).nama)}</td>` : ''}<td>${esc(j.jenis_latihan)}</td><td>${peserta(j)}</td></tr>`,
      5, 'Belum ada jadwal.')}
  </table></div>`;
}

// ---------- Admin & Owner: laporan ----------
P.laporan = {
  roles: ['admin', 'owner'],
  title: 'Laporan',
  view() {
    const awalBulan = TODAY.slice(0, 8) + '01';
    return `<div class="card"><form id="f" class="row" novalidate>
        <div class="f"><label for="dari">Dari tanggal</label><input id="dari" type="date" value="${awalBulan}"></div>
        <div class="f"><label for="sampai">Sampai tanggal</label><input id="sampai" type="date" value="${TODAY}"></div>
        <div class="f end"><button class="btn" type="submit">Tampilkan</button></div>
      </form></div>
      <div id="rep"></div>`;
  },
  after() {
    const draw = () => {
      const dari = val('dari'), sampai = val('sampai');
      if (!dari || !sampai || dari > sampai) {
        $('#rep').innerHTML = '<div class="alert er">Periode tidak valid: tanggal akhir harus sama atau setelah tanggal awal.</div>';
        return;
      }
      const inPeriod = t => t >= dari && t <= sampai;

      // Membership: status terakhir tiap member
      const NONE = 'Belum punya membership';
      const cnt = { AKTIF: 0, AKAN_BERAKHIR: 0, TIDAK_AKTIF: 0, [NONE]: 0 };
      DB.member.forEach(m => cnt[latestMembership(m.id_user)?.status || NONE]++);
      const baru = DB.membership.filter(m => inPeriod(m.tanggal_mulai)).length;

      // Transaksi
      const bayar = DB.pembayaran.filter(p => inPeriod(p.tanggal_pembayaran));
      const lunas = bayar.filter(p => p.status === 'LUNAS');
      const total = lunas.reduce((sum, p) => sum + Number(p.jumlah), 0);
      const perMetode = ['CASH', 'TRANSFER', 'QRIS'].map(x => `${x}: ${lunas.filter(p => p.metode === x).length}`).join(' · ');

      // Kunjungan
      const kunjungan = DB.kunjungan.filter(k => inPeriod(k.tanggal_checkin));
      const perHari = {};
      kunjungan.forEach(k => (perHari[k.tanggal_checkin] = (perHari[k.tanggal_checkin] || 0) + 1));

      const line = (label, value, id) => `<tr><td>${label}</td><td${id ? ` id="${id}"` : ''}>${value}</td></tr>`;
      $('#rep').innerHTML = `<div class="card" id="r-mem"><h2>Laporan membership (UC-19)</h2><table>
          ${line('Jumlah member', DB.member.length, 'r-total')}
          ${line('Status AKTIF', cnt.AKTIF)}
          ${line('Status AKAN_BERAKHIR', cnt.AKAN_BERAKHIR)}
          ${line('Status TIDAK_AKTIF', cnt.TIDAK_AKTIF)}
          ${line(NONE, cnt[NONE])}
          ${line('Membership baru pada periode', baru, 'r-baru')}
        </table></div>
        <div class="card" id="r-trx"><h2>Laporan transaksi (UC-20)</h2><table>
          ${line('Jumlah transaksi', bayar.length, 'r-ntrx')}
          ${line('Total pembayaran LUNAS', rp(total), 'r-sum')}
          ${line('LUNAS per metode', perMetode)}
        </table></div>
        <div class="card" id="r-kj"><h2>Laporan kunjungan (UC-21)</h2><table>
          ${line('Jumlah check-in', kunjungan.length, 'r-nkj')}
          ${line('Member berbeda', new Set(kunjungan.map(k => k.id_user)).size)}
        </table>
        <div class="scroll"><table><tr><th>Tanggal</th><th>Check-in</th></tr>
          ${rows(Object.keys(perHari).sort(), t => `<tr><td>${tgl(t)}</td><td>${perHari[t]}</td></tr>`, 2, 'Tidak ada kunjungan.')}
        </table></div></div>`;
    };
    draw();
    $('#f').onsubmit = e => { e.preventDefault(); draw(); };
  },
};

// ---------- Portal member ----------
const myMemberships = () => DB.membership.filter(m => m.id_user === me.id_user);

P['paket-saya'] = {
  roles: ['member'],
  title: 'Paket Membership',
  view() {
    return `<div class="card"><h2>Paket yang ditawarkan (UC-05)</h2><div class="scroll"><table id="t-paket">
      <tr><th>Nama paket</th><th>Harga</th><th>Durasi</th></tr>
      ${DB.paket.filter(p => p.status_aktif).map(p => `<tr><td>${esc(p.nama_paket)}</td><td>${rp(p.harga)}</td><td>${p.durasi} hari</td></tr>`).join('')}
    </table></div></div>`;
  },
};

P.status = {
  roles: ['member'],
  title: 'Status Membership',
  view() {
    const list = myMemberships().sort(byBerakhirDesc);
    return `<div class="card"><h2>Membership saya (UC-08, UC-09)</h2><div class="scroll"><table id="t-status">
      <tr><th>Paket</th><th>Mulai</th><th>Berakhir</th><th>Sisa</th><th>Status</th></tr>
      ${rows(list, m => `<tr><td>${esc(PK(m.id_paket).nama_paket)}</td><td>${tgl(m.tanggal_mulai)}</td><td>${tgl(m.tanggal_berakhir)}</td>
        <td>${sisaHari(m)}</td><td>${badge(m.status)}</td></tr>`, 5, 'Anda belum memiliki membership.')}
    </table></div></div>`;
  },
};

P['riwayat-bayar'] = {
  roles: ['member'],
  title: 'Riwayat Pembayaran',
  view() {
    const ids = myMemberships().map(m => m.id_membership);
    return `<div class="card"><h2>Pembayaran saya (UC-18)</h2>${payTable(DB.pembayaran.filter(p => ids.includes(p.id_membership)), false)}</div>`;
  },
};

P['riwayat-kunjungan'] = {
  roles: ['member'],
  title: 'Riwayat Kunjungan',
  view() {
    const list = DB.kunjungan.filter(k => k.id_user === me.id_user).reverse();
    return `<div class="card"><h2>Kunjungan saya (UC-12)</h2>${visitTable(list, false)}</div>`;
  },
};

// ---------- Portal trainer ----------
P['jadwal-saya'] = {
  roles: ['trainer'],
  title: 'Jadwal Latihan',
  view() {
    return `<div class="card"><h2>Jadwal saya (UC-17)</h2>${jadwalTable(DB.jadwal.filter(j => j.id_user_trainer === me.id_user), false)}</div>`;
  },
};

// =====================================================================
// Layout, login, dan router
// =====================================================================

function layout(title, inner) {
  return `<div class="app">
    <aside class="side">
      <div class="brand"><img src="logo.svg" alt="Logo GTB Gym"><div>GTB Gym<small>${esc(ROLE_LABEL[me.role])}</small></div></div>
      <button class="btn o s menu" id="mn" aria-expanded="false">Menu</button>
      <nav class="nav" id="nv">
        ${NAV[me.role].map(([k, label]) => `<a href="#/${k}" data-k="${k}">${label}</a>`).join('')}
        <a href="#" id="out">Keluar</a>
      </nav>
    </aside>
    <main class="main">
      <div class="top">
        <div><h1>${esc(title)}</h1><div class="sub">${tgl(TODAY)}</div></div>
        <div class="user">${esc(me.nama)} (${me.role})</div>
      </div>
      <div id="pg">${inner}</div>
    </main>
  </div>`;
}

function loginView() {
  $('#root').innerHTML = `<div class="login">
    <div class="lg"><img src="logo.svg" alt="Logo GTB Gym"><div><b>GTB Gym</b><div class="sub">Membership System</div></div></div>
    <h1>Masuk</h1>
    <form id="f" novalidate>
      <div id="lerr"></div>
      <div class="f"><label for="username">Username</label><input id="username" autocomplete="username"></div>
      <div class="f"><label for="password">Password</label><input id="password" type="password" autocomplete="current-password"></div>
      <button class="btn block" type="submit">Masuk</button>
    </form>
    <div class="demo"><b>Akun demo:</b> admin/admin123 · member1/member123 · trainer1/trainer123 · owner/owner123<br><a href="#" id="rst">Reset data demo</a></div>
  </div>`;

  const fail = msg => ($('#lerr').innerHTML = `<div class="alert er" role="alert">${msg}</div>`);

  $('#rst').onclick = e => {
    e.preventDefault();
    localStorage.removeItem(KEY);
    load();
    toast('Data demo dikembalikan.');
  };
  $('#f').onsubmit = e => {
    e.preventDefault();
    const username = val('username'), password = $('#password').value;
    if (!username || !password) return fail('Username dan password wajib diisi.');
    const u = DB.users.find(x => x.username === username && x.password === sha256(password));
    if (!u) return fail('Username atau password salah.');
    if (!u.status_aktif) return fail('Akun tidak aktif. Hubungi admin gym.');

    me = { id_user: u.id_user, nama: u.nama, role: u.role };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(me));
    location.hash = '#/' + HOME[me.role];
    route();
  };
}

/** Ubah hash URL menjadi [kunci halaman, argumen]. */
function parseHash() {
  const parts = (location.hash.replace(/^#\/?/, '') || HOME[me.role]).split('/');
  const [base, sub] = parts;
  if (base === 'member' && sub === 'baru') return ['member/baru'];
  if (base === 'member' && sub === 'ubah') return ['member/ubah', parts[2]];
  if (base === 'membership' && sub) return ['membership/detail', sub];
  return [base, sub];
}

function route() {
  if (!DB) load();
  me = sess();
  if (!me) return loginView();

  const [key, arg] = parseHash();
  const page = P[key];
  cekStatus();

  if (!page) {
    $('#root').innerHTML = layout('Halaman tidak ditemukan', '<div class="alert er">404 - Halaman tidak ditemukan.</div>');
    return wireLayout();
  }
  if (!page.roles.includes(me.role)) {
    $('#root').innerHTML = layout('Tidak berwenang', '<div class="alert er" role="alert" id="e403">403 - Anda tidak berwenang membuka halaman ini.</div>');
    return wireLayout();
  }
  $('#root').innerHTML = layout(page.title, page.view(arg));
  wireLayout(key);
  page.after?.(arg);
}

/** Tandai menu aktif dan pasang tombol Keluar / Menu. */
function wireLayout(key = '') {
  const base = key.split('/')[0];
  document.querySelectorAll('#nv a[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === base));

  $('#out').onclick = e => {
    e.preventDefault();
    sessionStorage.removeItem(SESSION_KEY);
    me = null;
    location.hash = '#/';
    route();
  };
  const menuBtn = $('#mn');
  menuBtn.onclick = () => {
    const nav = $('#nv');
    nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', nav.classList.contains('open'));
  };
}

window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', () => { load(); route(); });
