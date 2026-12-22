/**
 * SIAKAD Universitas Lampung — Application Controller
 * Kelompok 3 PSTI C (2026)
 * Full CRUD 14 Tabel, Multi-Role Session (Admin/Dosen/Mahasiswa),
 * Enforcement Aturan Bisnis A1–A4, B1–B2, Exclusive ARC Audit Log, KHS & Print, ERD, SQL Export.
 */

(function (global) {
  'use strict';

  const {
    TEAM_INFO,
    BUSINESS_RULES,
    SCHEMA_META,
    RELATIONS_META,
    TOPOLOGICAL_ORDER,
    RAW_DDL_TEXT,
    pseudoHash,
    todayDate,
    db
  } = global.SIAKAD;

  // =========================================================================
  // Application State
  // =========================================================================
  const state = {
    route: 'dashboard',
    subTabs: {
      nilai: 'input',
      jadwal: 'grid',
      kelembagaan: 'fakultas',
      kurikulum: 'mata_kuliah',
      fasilitas: 'gedung',
      referensi: 'semester',
      skema: 'erd'
    },
    search: {},
    filters: {
      mahasiswaStatus: 'ALL',
      krsStatus: 'ALL',
      nilaiKelas: 'ALL',
      khsNpm: '2515061076',
      khsSemester: '20261',
      logAksi: 'ALL',
      logTabel: 'ALL',
      logArc: 'ALL',
      jadwalFilter: 'ALL'
    },
    selectedKrsId: 'KRS-20261-2515061076',
    erd: {
      selectedTable: 'krs',
      zoom: 0.82
    },
    // Active Session & ARC Audit Actor
    session: {
      role: 'admin', // 'admin' | 'dosen' | 'mahasiswa'
      actorType: 'dosen', // 'dosen' | 'mahasiswa' (ARC XOR)
      actorId: '0231108402',
      ip: '10.20.30.14'
    }
  };

  // =========================================================================
  // Utility Helpers
  // =========================================================================
  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDateID(iso) {
    if (!iso) return '—';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const parts = String(iso).split('-');
    if (parts.length !== 3) return iso;
    const m = parseInt(parts[1], 10) - 1;
    return `${parts[2]} ${months[m] || parts[1]} ${parts[0]}`;
  }

  function getActiveActor() {
    // Ensure referenced actor still exists after edits/resets
    if (state.session.actorType === 'dosen') {
      const d = db.findByPk('dosen', state.session.actorId) || db.getAll('dosen')[0];
      if (d) {
        state.session.actorId = d.nidn;
        return { type: 'dosen', id: d.nidn, name: d.nama, code: `NIDN ${d.nidn}`, ip: state.session.ip || '10.20.30.14' };
      }
    } else {
      const m = db.findByPk('mahasiswa', state.session.actorId) || db.getAll('mahasiswa')[0];
      if (m) {
        state.session.actorId = m.npm;
        return { type: 'mahasiswa', id: m.npm, name: m.nama, code: `NPM ${m.npm}`, ip: state.session.ip || '182.3.100.5' };
      }
    }
    return { type: 'dosen', id: '0231108402', name: 'Operator SIAKAD', code: 'ADMIN', ip: '10.20.30.14' };
  }

  function getInitials(name) {
    return String(name || 'US')
      .split(/\s+/)
      .filter((w) => w && !w.endsWith('.'))
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'US';
  }

  function showToast(title, message, type = 'info') {
    const stack = document.getElementById('toast-stack');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `
      <div style="flex:1;">
        <strong>${esc(title)}</strong>
        <div style="opacity:0.92;">${esc(message)}</div>
      </div>
      <button style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:16px;padding:0 2px;" aria-label="Tutup">&times;</button>
    `;
    el.querySelector('button').onclick = () => el.remove();
    stack.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.remove();
    }, type === 'error' ? 7500 : 4500);
  }

  function statusBadge(status) {
    const map = {
      Aktif: 'badge-success',
      Disetujui: 'badge-success',
      Y: 'badge-success',
      Menunggu: 'badge-warning',
      Cuti: 'badge-warning',
      Ditolak: 'badge-danger',
      'Drop Out': 'badge-danger',
      'Non-Aktif': 'badge-slate',
      N: 'badge-slate',
      Lulus: 'badge-info',
      INSERT: 'badge-info',
      UPDATE: 'badge-warning',
      DELETE: 'badge-danger'
    };
    const cls = map[status] || 'badge-slate';
    const label = status === 'Y' ? 'Aktif (Y)' : status === 'N' ? 'Non-Aktif (N)' : status;
    return `<span class="badge ${cls}">${esc(label)}</span>`;
  }

  function gradeBadge(huruf) {
    if (!huruf) return '<span class="badge badge-slate">Belum Dinilai</span>';
    if (huruf === 'A') return `<span class="badge badge-success">${esc(huruf)}</span>`;
    if (huruf.startsWith('B')) return `<span class="badge badge-info">${esc(huruf)}</span>`;
    if (huruf.startsWith('C')) return `<span class="badge badge-warning">${esc(huruf)}</span>`;
    return `<span class="badge badge-danger">${esc(huruf)}</span>`;
  }

  function unilaCrestSVG(size = 40) {
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M32 3L58 17L52 50L32 61L12 50L6 17L32 3Z" fill="#0B4EA2" stroke="#F5B82E" stroke-width="2.5"/>
        <path d="M32 9L52 20L47 46L32 54.5L17 46L12 20L32 9Z" fill="#1363C6" opacity="0.45"/>
        <path d="M21 40C24 44 40 44 43 40L41 34C38 37 26 37 23 34L21 40Z" fill="#F5B82E"/>
        <rect x="29.5" y="23" width="5" height="14" rx="1.5" fill="#F8FAFC"/>
        <path d="M32 13C32 13 36.5 18 36.5 21C36.5 23.4 34.5 25 32 25C29.5 25 27.5 23.4 27.5 21C27.5 18 32 13 32 13Z" fill="#EF4444"/>
        <path d="M24 47L28 45L32 49L36 45L40 47" stroke="#22C55E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
  }

  // =========================================================================
  // Modal Engine
  // =========================================================================
  function openModal(title, bodyHtml, footerHtml, isWide = false) {
    const backdrop = document.getElementById('modal-backdrop');
    const dialog = document.getElementById('modal-dialog');
    dialog.className = isWide ? 'modal-dialog wide' : 'modal-dialog';
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-footer').innerHTML = footerHtml || '';
    backdrop.classList.add('open');
  }

  function closeModal() {
    document.getElementById('modal-backdrop').classList.remove('open');
  }

  // =========================================================================
  // Navigation & Shell Rendering
  // =========================================================================
  const ROUTE_META = {
    dashboard:   { title: 'Dashboard Akademik', desc: 'Ringkasan sistem SIAKAD, aturan bisnis aktif, & jejak audit Universitas Lampung' },
    krs:         { title: 'KRS & Persetujuan PA', desc: 'Pengisian Kartu Rencana Studi (KRS), rincian kelas (DETAIL_KRS), & persetujuan Dosen PA' },
    nilai:       { title: 'Input Nilai & KHS / Transkrip', desc: 'Penilaian mata kuliah (Aturan Prosedural B1 & B2) serta Kartu Hasil Studi cetak' },
    jadwal:      { title: 'Jadwal Kuliah Mingguan', desc: 'Alokasi hari, jam, ruangan, & gedung perkuliahan (deteksi bentrok otomatis)' },
    mahasiswa:   { title: 'Data Mahasiswa (MHA)', desc: 'Manajemen mahasiswa, status keaktifan, program studi, & bimbingan Dosen PA' },
    dosen:       { title: 'Data Dosen (DSN)', desc: 'Manajemen dosen pengampu mata kuliah, pembimbing akademik, & autentikasi' },
    kelembagaan: { title: 'Fakultas & Program Studi', desc: 'Struktur kelembagaan FAKULTAS (FKS) dan PROGRAM_STUDI (PSI)' },
    kurikulum:   { title: 'Mata Kuliah & Kelas Perkuliahan', desc: 'Kurikulum MATA_KULIAH (MKH) dan pembukaan rombel KELAS_PERKULIAHAN (KPN)' },
    fasilitas:   { title: 'Gedung & Ruangan', desc: 'Inventaris bangunan GEDUNG (GDG) dan kapasitas RUANGAN (RAN)' },
    referensi:   { title: 'Semester & Skala Nilai', desc: 'Periode akademik SEMESTER (SMR) dan referensi konversi SKALA_NILAI (SNI)' },
    log:         { title: 'Log Aktivitas (Audit Trail CLOB/JSON)', desc: 'Rekam jejak perubahan data (data_lama/data_baru) dengan Exclusive ARC (Dosen XOR Mahasiswa)' },
    skema:       { title: 'Skema Basis Data, ERD & SQL', desc: 'Visualisasi 14 tabel, 19 relasi, aturan bisnis, & ekspor Oracle DDL/DML' }
  };

  function updateHeaderAndSidebar() {
    const info = ROUTE_META[state.route] || ROUTE_META.dashboard;
    document.getElementById('page-title').textContent = info.title;
    document.getElementById('page-desc').textContent = info.desc;

    // Active semester pill
    const activeSem = db.getActiveSemester();
    const semEl = document.getElementById('active-semester-pill');
    if (activeSem) {
      semEl.innerHTML = `<span class="semester-dot"></span> Semester ${esc(activeSem.id_semester)} · ${esc(activeSem.tahun_ajaran)} (${esc(activeSem.jenis)})`;
    }

    // Actor chip
    const actor = getActiveActor();
    const roleLabel = state.session.role === 'admin'
      ? `Admin · Audit: ${actor.type === 'dosen' ? 'Dosen' : 'Mhs'}`
      : state.session.role === 'dosen'
        ? 'Mode Dosen'
        : 'Mode Mahasiswa';
    const chipEl = document.getElementById('actor-chip');
    chipEl.innerHTML = `
      <div class="actor-avatar ${state.session.role}">${esc(getInitials(actor.name))}</div>
      <div class="actor-meta">
        <strong>${esc(actor.name)}</strong>
        <span>${esc(roleLabel)} · ${esc(actor.id)}</span>
      </div>
    `;

    // Sidebar badges & active link
    const pendingKrs = db.getAll('krs').filter((k) => k.status_persetujuan === 'Menunggu').length;
    const logCount = db.getAll('log_aktivitas').length;
    const badgeKrs = document.getElementById('badge-krs');
    const badgeLog = document.getElementById('badge-log');
    if (badgeKrs) {
      badgeKrs.textContent = pendingKrs > 0 ? `${pendingKrs} tunggu` : db.getAll('krs').length;
      badgeKrs.className = pendingKrs > 0 ? 'nav-badge warn' : 'nav-badge';
    }
    if (badgeLog) badgeLog.textContent = logCount;

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-route') === state.route);
    });
  }

  function navigate(route, subTab) {
    state.route = route;
    if (subTab && state.subTabs[route] !== undefined) {
      state.subTabs[route] = subTab;
    }
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
    render();
  }

  function render() {
    updateHeaderAndSidebar();
    const root = document.getElementById('app-content');
    switch (state.route) {
      case 'dashboard':   renderDashboard(root); break;
      case 'krs':         renderKRS(root); break;
      case 'nilai':       renderNilaiAndKHS(root); break;
      case 'jadwal':      renderJadwal(root); break;
      case 'mahasiswa':   renderMahasiswa(root); break;
      case 'dosen':       renderDosen(root); break;
      case 'kelembagaan': renderKelembagaan(root); break;
      case 'kurikulum':   renderKurikulum(root); break;
      case 'fasilitas':   renderFasilitas(root); break;
      case 'referensi':   renderReferensi(root); break;
      case 'log':         renderLogAktivitas(root); break;
      case 'skema':       renderSkema(root); break;
      default:            renderDashboard(root);
    }
  }

  // =========================================================================
  // 1. DASHBOARD VIEW
  // =========================================================================
  function renderDashboard(root) {
    const mhsList = db.getAll('mahasiswa');
    const dsnList = db.getAll('dosen');
    const mkList = db.getAll('mata_kuliah');
    const klsList = db.getAll('kelas_perkuliahan');
    const krsList = db.getAll('krs');
    const detList = db.getAll('detail_krs');
    const logList = db.getAll('log_aktivitas').sort((a, b) => Number(b.id_log) - Number(a.id_log));
    const activeSem = db.getActiveSemester();
    const actor = getActiveActor();

    const approvedKrs = krsList.filter((k) => k.status_persetujuan === 'Disetujui').length;
    const pendingKrs = krsList.filter((k) => k.status_persetujuan === 'Menunggu');
    const activeMhs = mhsList.filter((m) => m.status === 'Aktif').length;

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
            <span class="badge badge-gold">UNIVERSITAS LAMPUNG · PSTI C 2026</span>
            <span class="badge" style="background:rgba(255,255,255,0.14);color:#fff;">14 Entitas · 19 Relasi · Oracle 12c DDL</span>
          </div>
          <h2>Portal Sistem Informasi Akademik (SIAKAD)</h2>
          <p>Implementasi web interaktif berbasis skema relasional <strong>Revisi_Final.ddl</strong> Kelompok 3 PSTI C. Sesi aktif: <strong>${esc(actor.name)}</strong> (${esc(state.session.role.toUpperCase())}) pada Semester <strong>${esc(activeSem ? `${activeSem.id_semester} ${activeSem.tahun_ajaran} ${activeSem.jenis}` : '—')}</strong>.</p>
        </div>
        <div class="hero-actions">
          <button class="btn btn-gold" onclick="APP.openActorModal()">Ganti Peran / Login</button>
          <button class="btn btn-ghost-light" onclick="APP.navigate('krs')">Kelola KRS</button>
          <button class="btn btn-ghost-light" onclick="APP.navigate('skema')">Lihat ERD 14 Tabel</button>
        </div>
      </div>

      <div class="grid-kpi">
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Mahasiswa (MHA)</div>
            <div class="kpi-value">${mhsList.length}</div>
            <div class="kpi-sub">${activeMhs} berstatus Aktif</div>
          </div>
          <div class="kpi-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
          </div>
        </div>
        <div class="kpi-card sky">
          <div>
            <div class="kpi-label">Dosen Pengajar (DSN)</div>
            <div class="kpi-value">${dsnList.length}</div>
            <div class="kpi-sub">${klsList.length} kelas · ${mkList.length} mata kuliah</div>
          </div>
          <div class="kpi-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
        </div>
        <div class="kpi-card emerald">
          <div>
            <div class="kpi-label">Status KRS (${esc(activeSem ? activeSem.id_semester : '-')})</div>
            <div class="kpi-value">${approvedKrs}/${krsList.length}</div>
            <div class="kpi-sub">${pendingKrs.length} menunggu persetujuan PA</div>
          </div>
          <div class="kpi-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
          </div>
        </div>
        <div class="kpi-card gold">
          <div>
            <div class="kpi-label">Detail KRS & Nilai</div>
            <div class="kpi-value">${detList.length}</div>
            <div class="kpi-sub">${detList.filter((d) => d.nilai_angka !== null).length} telah terkonversi skala</div>
          </div>
          <div class="kpi-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          </div>
        </div>
        <div class="kpi-card purple">
          <div>
            <div class="kpi-label">Log Audit (CLOB/ARC)</div>
            <div class="kpi-value">${logList.length}</div>
            <div class="kpi-sub">Journaling JSON otomatis</div>
          </div>
          <div class="kpi-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
        </div>
      </div>

      <div class="grid-main-aside">
        <div>
          <div class="card">
            <div class="card-header">
              <div>
                <h3>Antrean Persetujuan KRS & Status Penilaian</h3>
                <p>Persetujuan KRS oleh Dosen PA membuka akses input nilai (Aturan Prosedural B1)</p>
              </div>
              <button class="btn btn-sm btn-soft-primary" onclick="APP.navigate('krs')">Buka Modul KRS</button>
            </div>
            <div class="card-body no-pad">
              <div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>ID KRS</th>
                      <th>Mahasiswa</th>
                      <th>Dosen PA</th>
                      <th>Status</th>
                      <th>Aksi Cepat</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${krsList.map((k) => {
                      const mhs = db.findByPk('mahasiswa', k.npm);
                      const pa = mhs ? db.findByPk('dosen', mhs.nidn_pa) : null;
                      return `
                        <tr>
                          <td><span class="code-pill">${esc(k.id_krs)}</span></td>
                          <td><strong>${esc(mhs ? mhs.nama : k.npm)}</strong><div style="font-size:11px;color:var(--ink-muted);font-family:var(--font-mono);">${esc(k.npm)}</div></td>
                          <td style="font-size:12.2px;">${esc(pa ? pa.nama : '—')}</td>
                          <td>${statusBadge(k.status_persetujuan)}</td>
                          <td class="actions-cell">
                            ${k.status_persetujuan === 'Menunggu'
                              ? `<button class="btn btn-xs btn-success" onclick="APP.approveKrs('${esc(k.id_krs)}')">Setujui PA</button>`
                              : `<button class="btn btn-xs btn-outline" onclick="APP.viewKhsFor('${esc(k.npm)}','${esc(k.id_semester)}')">Lihat KHS</button>`
                            }
                            <button class="btn btn-xs btn-soft-primary" onclick="APP.openKrsDetail('${esc(k.id_krs)}')">Rincian</button>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3>Laboratorium Uji Aturan Bisnis Basis Data (Live Demo)</h3>
                <p>Klik tombol pengujian untuk memverifikasi constraint laporan kelompok secara langsung</p>
              </div>
            </div>
            <div class="card-body">
              <div class="grid-2">
                <div class="rule-card">
                  <div class="rule-card-head">
                    <span class="badge badge-danger">Aturan Prosedural B1</span>
                    <button class="btn btn-xs btn-soft-danger" onclick="APP.runRuleTest('B1')">Uji Tolak Nilai</button>
                  </div>
                  <div style="font-size:12px;color:var(--ink-secondary);">Mencoba mengisi <code>nilai_angka = 85</code> pada KRS berstatus <strong>Menunggu</strong>. Sistem wajib menolak dengan <code>ORA-20001</code>.</div>
                </div>
                <div class="rule-card">
                  <div class="rule-card-head">
                    <span class="badge badge-info">Aturan Struktural A1</span>
                    <button class="btn btn-xs btn-soft-primary" onclick="APP.runRuleTest('A1')">Uji Duplikat KRS</button>
                  </div>
                  <div style="font-size:12px;color:var(--ink-secondary);">Mencoba membuat KRS ganda untuk <code>(npm, id_semester)</code> yang sama. Ditolak oleh <code>KRS_NPM_SMR_UN</code>.</div>
                </div>
                <div class="rule-card">
                  <div class="rule-card-head">
                    <span class="badge badge-purple">Aturan Struktural A3</span>
                    <button class="btn btn-xs btn-soft-primary" onclick="APP.runRuleTest('A3')">Uji Duplikat Gedung</button>
                  </div>
                  <div style="font-size:12px;color:var(--ink-secondary);">Mencoba menambah gedung bernama <strong>"Gedung H"</strong> lagi. Ditolak oleh <code>GEDUNG_NAMA_GEDUNG_UN</code>.</div>
                </div>
                <div class="rule-card">
                  <div class="rule-card-head">
                    <span class="badge badge-warning">Exclusive ARC (Relasi 18 & 19)</span>
                    <button class="btn btn-xs btn-soft-danger" onclick="APP.runRuleTest('ARC')">Uji Pelanggaran XOR</button>
                  </div>
                  <div style="font-size:12px;color:var(--ink-secondary);">Mencoba mencatat <code>LOG_AKTIVITAS</code> dengan pengubah Dosen & Mahasiswa sekaligus. Ditolak oleh ARC XOR.</div>
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3>Aktivitas Audit Terbaru (LOG_AKTIVITAS)</h3>
                <p>Jejak perubahan otomatis dalam dokumen CLOB / JSON</p>
              </div>
              <button class="btn btn-sm btn-outline" onclick="APP.navigate('log')">Semua Log</button>
            </div>
            <div class="card-body no-pad">
              <div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Waktu</th>
                      <th>Aksi & Target</th>
                      <th>Pengubah (ARC)</th>
                      <th>JSON</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${logList.slice(0, 5).map((l) => {
                      const actorBadge = l.nidn_pengubah
                        ? `<span class="badge badge-info">Dosen: ${esc(l.nidn_pengubah)}</span>`
                        : `<span class="badge badge-success">Mhs: ${esc(l.npm_pengubah)}</span>`;
                      return `
                        <tr>
                          <td style="font-family:var(--font-mono);">#${l.id_log}</td>
                          <td style="font-family:var(--font-mono);font-size:11.8px;">${esc(l.waktu_akses)}</td>
                          <td>${statusBadge(l.aksi)} <span class="code-pill">${esc(l.tabel_target)}:${esc(l.id_record_target)}</span></td>
                          <td>${actorBadge}</td>
                          <td><button class="btn btn-xs btn-outline" onclick="APP.openLogDiff(${l.id_log})">Diff</button></td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div class="card">
            <div class="card-header">
              <div>
                <h3>Identitas Projek Kelompok</h3>
                <p>${esc(TEAM_INFO.faculty)} · ${esc(TEAM_INFO.institution)}</p>
              </div>
              <span class="badge badge-gold">${esc(TEAM_INFO.group)}</span>
            </div>
            <div class="card-body">
              <div style="font-size:12.2px;color:var(--ink-secondary);margin-bottom:12px;">
                <strong>${esc(TEAM_INFO.department)}</strong><br/>
                ${esc(TEAM_INFO.program)} (${esc(TEAM_INFO.year)})
              </div>
              <div style="display:flex;flex-direction:column;gap:7px;margin-bottom:16px;">
                ${TEAM_INFO.members.map((m) => `
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;background:var(--surface-subtle);border:1px solid var(--border);border-radius:6px;font-size:12.4px;">
                    <span><strong>${m.no}.</strong> ${esc(m.nama)}</span>
                    <span class="code-pill">${esc(m.npm)}</span>
                  </div>
                `).join('')}
              </div>
              <div style="border-top:1px solid var(--border);padding-top:12px;display:flex;flex-direction:column;gap:8px;">
                <div style="font-size:11.5px;font-weight:700;color:var(--ink-muted);text-transform:uppercase;">Pengaturan Dataset Demo</div>
                <button class="btn btn-sm btn-soft-primary" onclick="APP.loadExtendedDemo()">Muat Data Simulasi Lengkap (+Anggota Kelompok 3)</button>
                <button class="btn btn-sm btn-outline" onclick="APP.resetReportSeed()">Reset ke Data Sampel Asli Laporan PDF</button>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3>Ringkasan 14 Tabel Aktif</h3>
                <p>Klik entitas untuk membuka modul</p>
              </div>
            </div>
            <div class="card-body">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
                ${TOPOLOGICAL_ORDER.map((t) => {
                  const meta = SCHEMA_META[t];
                  const cnt = db.getAll(t).length;
                  const targetRoute = tableToRoute(t);
                  return `
                    <button class="btn btn-xs btn-outline" style="justify-content:space-between;padding:7px 9px;" onclick="APP.navigate('${targetRoute.route}','${targetRoute.sub || ''}')">
                      <span style="font-family:var(--font-mono);font-size:11px;">${meta.alias} · ${meta.title}</span>
                      <span class="badge badge-slate">${cnt}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function tableToRoute(table) {
    const map = {
      fakultas: { route: 'kelembagaan', sub: 'fakultas' },
      program_studi: { route: 'kelembagaan', sub: 'program_studi' },
      dosen: { route: 'dosen' },
      mahasiswa: { route: 'mahasiswa' },
      gedung: { route: 'fasilitas', sub: 'gedung' },
      ruangan: { route: 'fasilitas', sub: 'ruangan' },
      semester: { route: 'referensi', sub: 'semester' },
      mata_kuliah: { route: 'kurikulum', sub: 'mata_kuliah' },
      kelas_perkuliahan: { route: 'kurikulum', sub: 'kelas_perkuliahan' },
      jadwal_kuliah: { route: 'jadwal', sub: 'table' },
      krs: { route: 'krs' },
      detail_krs: { route: 'nilai', sub: 'input' },
      skala_nilai: { route: 'referensi', sub: 'skala_nilai' },
      log_aktivitas: { route: 'log' }
    };
    return map[table] || { route: 'dashboard' };
  }

  // =========================================================================
  // 2. KRS & PERSETUJUAN PA VIEW
  // =========================================================================
  function renderKRS(root) {
    let krsList = db.getAll('krs');
    const actor = getActiveActor();

    // Role-based contextual banner & filtering
    let roleBanner = '';
    if (state.session.role === 'mahasiswa') {
      krsList = krsList.filter((k) => k.npm === actor.id);
      roleBanner = `<div class="callout info"><strong>Mode Mahasiswa Aktif:</strong> Menampilkan lembar KRS milik <strong>${esc(actor.name)} (${esc(actor.id)})</strong>. Setiap penambahan kelas akan dicatat otomatis ke <code>LOG_AKTIVITAS</code> dengan <code>npm_pengubah = '${esc(actor.id)}'</code>.</div>`;
    } else if (state.session.role === 'dosen') {
      const bimbinganNpms = new Set(db.getAll('mahasiswa').filter((m) => m.nidn_pa === actor.id).map((m) => m.npm));
      krsList = krsList.filter((k) => bimbinganNpms.has(k.npm));
      roleBanner = `<div class="callout info"><strong>Mode Dosen PA Aktif:</strong> Menampilkan KRS mahasiswa bimbingan <strong>${esc(actor.name)} (${esc(actor.id)})</strong>. Persetujuan akan mengisi <code>nidn_penyetujuan</code> dan mencatat log audit dengan <code>nidn_pengubah</code>.</div>`;
    }

    if (state.filters.krsStatus !== 'ALL') {
      krsList = krsList.filter((k) => k.status_persetujuan === state.filters.krsStatus);
    }

    if (!krsList.some((k) => k.id_krs === state.selectedKrsId)) {
      state.selectedKrsId = krsList[0] ? krsList[0].id_krs : null;
    }

    const selectedKrs = state.selectedKrsId ? db.findByPk('krs', state.selectedKrsId) : null;
    const selectedDetails = selectedKrs
      ? db.getAll('detail_krs').filter((d) => d.id_krs === selectedKrs.id_krs)
      : [];
    const selectedMhs = selectedKrs ? db.findByPk('mahasiswa', selectedKrs.npm) : null;
    const selectedSem = selectedKrs ? db.findByPk('semester', selectedKrs.id_semester) : null;
    const selectedApprover = selectedKrs && selectedKrs.nidn_penyetujuan ? db.findByPk('dosen', selectedKrs.nidn_penyetujuan) : null;

    const totalSksSelected = selectedDetails.reduce((acc, d) => {
      const kls = db.findByPk('kelas_perkuliahan', d.id_kelas);
      const mk = kls ? db.findByPk('mata_kuliah', kls.kode_mk) : null;
      return acc + (mk ? Number(mk.sks) : 0);
    }, 0);

    root.innerHTML = `
      ${roleBanner}
      <div class="card">
        <div class="card-header">
          <div>
            <h3>Daftar Kartu Rencana Studi (KRS)</h3>
            <p>Unique Constraint A1: <code>(npm, id_semester)</code> wajib unik per mahasiswa per semester</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <select class="form-control" style="width:auto;" onchange="APP.setFilter('krsStatus', this.value)">
              <option value="ALL" ${state.filters.krsStatus === 'ALL' ? 'selected' : ''}>Semua Status</option>
              <option value="Disetujui" ${state.filters.krsStatus === 'Disetujui' ? 'selected' : ''}>Disetujui</option>
              <option value="Menunggu" ${state.filters.krsStatus === 'Menunggu' ? 'selected' : ''}>Menunggu</option>
              <option value="Ditolak" ${state.filters.krsStatus === 'Ditolak' ? 'selected' : ''}>Ditolak</option>
            </select>
            <button class="btn btn-primary" onclick="APP.openKrsForm()">+ Ajukan KRS Baru</button>
          </div>
        </div>
        <div class="card-body no-pad">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>ID KRS</th>
                  <th>Mahasiswa</th>
                  <th>Semester</th>
                  <th>Tgl Pengisian</th>
                  <th>Status</th>
                  <th>Penyetuju (PA)</th>
                  <th>Kelas / SKS</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${krsList.length ? krsList.map((k) => {
                  const mhs = db.findByPk('mahasiswa', k.npm);
                  const sem = db.findByPk('semester', k.id_semester);
                  const appDsn = k.nidn_penyetujuan ? db.findByPk('dosen', k.nidn_penyetujuan) : null;
                  const dets = db.getAll('detail_krs').filter((d) => d.id_krs === k.id_krs);
                  const sks = dets.reduce((s, d) => {
                    const kl = db.findByPk('kelas_perkuliahan', d.id_kelas);
                    const mk = kl ? db.findByPk('mata_kuliah', kl.kode_mk) : null;
                    return s + (mk ? Number(mk.sks) : 0);
                  }, 0);
                  const isSel = k.id_krs === state.selectedKrsId;
                  return `
                    <tr style="${isSel ? 'background:#eef5ff;' : ''}">
                      <td><span class="code-pill">${esc(k.id_krs)}</span></td>
                      <td>
                        <strong>${esc(mhs ? mhs.nama : k.npm)}</strong>
                        <div style="font-size:11px;color:var(--ink-muted);font-family:var(--font-mono);">${esc(k.npm)}</div>
                      </td>
                      <td>${esc(k.id_semester)} <span style="font-size:11px;color:var(--ink-muted);">(${esc(sem ? sem.jenis : '')})</span></td>
                      <td>${formatDateID(k.tgl_pengisian)}</td>
                      <td>${statusBadge(k.status_persetujuan)}</td>
                      <td style="font-size:12px;">
                        ${appDsn ? `${esc(appDsn.nama)}<div style="font-size:10.8px;color:var(--ink-muted);">${formatDateID(k.tgl_persetujuan)}</div>` : '<span style="color:var(--ink-muted);">Belum disetujui</span>'}
                      </td>
                      <td><span class="badge badge-slate">${dets.length} kelas · ${sks} SKS</span></td>
                      <td class="actions-cell">
                        <button class="btn btn-xs ${isSel ? 'btn-primary' : 'btn-soft-primary'}" onclick="APP.selectKrs('${esc(k.id_krs)}')">Detail</button>
                        ${state.session.role !== 'mahasiswa' && k.status_persetujuan !== 'Disetujui'
                          ? `<button class="btn btn-xs btn-success" onclick="APP.approveKrs('${esc(k.id_krs)}')">Setujui</button>` : ''}
                        ${state.session.role !== 'mahasiswa' && k.status_persetujuan === 'Menunggu'
                          ? `<button class="btn btn-xs btn-soft-danger" onclick="APP.rejectKrs('${esc(k.id_krs)}')">Tolak</button>` : ''}
                        <button class="btn btn-xs btn-outline" onclick="APP.openKrsForm('${esc(k.id_krs)}')">Edit</button>
                        <button class="btn btn-xs btn-soft-danger" onclick="APP.deleteRecord('krs','${esc(k.id_krs)}')">Hapus</button>
                      </td>
                    </tr>
                  `;
                }).join('') : `<tr><td colspan="8"><div class="empty-state"><strong>Belum ada data KRS</strong>Klik "+ Ajukan KRS Baru" untuk membuat lembar rencana studi.</div></td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      ${selectedKrs ? `
        <div class="card">
          <div class="card-header">
            <div>
              <h3>Rincian Kelas dalam ${esc(selectedKrs.id_krs)} (DETAIL_KRS)</h3>
              <p>Mahasiswa: <strong>${esc(selectedMhs ? selectedMhs.nama : selectedKrs.npm)}</strong> · Semester: <strong>${esc(selectedSem ? `${selectedSem.tahun_ajaran} ${selectedSem.jenis}` : selectedKrs.id_semester)}</strong> · Total: <strong>${totalSksSelected} SKS</strong> · Status: ${statusBadge(selectedKrs.status_persetujuan)}</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${state.session.role !== 'mahasiswa' && selectedKrs.status_persetujuan !== 'Disetujui'
                ? `<button class="btn btn-sm btn-success" onclick="APP.approveKrs('${esc(selectedKrs.id_krs)}')">Setujui KRS Ini</button>` : ''}
              <button class="btn btn-sm btn-primary" onclick="APP.openAddDetailKrsForm('${esc(selectedKrs.id_krs)}')">+ Ambil Kelas Mata Kuliah</button>
              <button class="btn btn-sm btn-outline" onclick="APP.viewKhsFor('${esc(selectedKrs.npm)}','${esc(selectedKrs.id_semester)}')">Buka KHS</button>
            </div>
          </div>
          <div class="card-body no-pad">
            ${selectedKrs.status_persetujuan !== 'Disetujui'
              ? `<div style="padding:12px 18px 0;"><div class="callout warn"><strong>Aturan Prosedural B1 Aktif:</strong> KRS ini berstatus <strong>${esc(selectedKrs.status_persetujuan)}</strong>. Nilai angka belum dapat diinput sebelum disetujui oleh Dosen PA${selectedApprover ? ` (${esc(selectedApprover.nama)})` : ''}.</div></div>`
              : ''}
            <div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>ID Detail</th>
                    <th>Kelas & Mata Kuliah</th>
                    <th>SKS</th>
                    <th>Dosen Pengampu</th>
                    <th>Jadwal & Ruangan</th>
                    <th>Nilai Angka</th>
                    <th>Skala / Huruf</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${selectedDetails.length ? selectedDetails.map((d) => {
                    const kls = db.findByPk('kelas_perkuliahan', d.id_kelas);
                    const mk = kls ? db.findByPk('mata_kuliah', kls.kode_mk) : null;
                    const dsn = kls ? db.findByPk('dosen', kls.nidn_dosen) : null;
                    const jadwals = db.getAll('jadwal_kuliah').filter((j) => j.id_kelas === d.id_kelas);
                    const skala = d.id_skala ? db.findByPk('skala_nilai', d.id_skala) : null;
                    const jadwalStr = jadwals.map((j) => {
                      const r = db.findByPk('ruangan', j.id_ruangan);
                      return `${j.hari} ${j.jam_mulai}–${j.jam_selesai} (${r ? r.nama_ruangan : j.id_ruangan})`;
                    }).join('<br/>') || '—';
                    return `
                      <tr>
                        <td style="font-family:var(--font-mono);">#${d.id_detail_krs}</td>
                        <td>
                          <span class="code-pill">${esc(d.id_kelas)}</span> <strong>${esc(mk ? mk.nama_mk : '—')}</strong>
                          <div style="font-size:11.2px;color:var(--ink-muted);">${esc(kls ? `${kls.kode_mk} · Kelas ${kls.nama_kelas}` : '')}</div>
                        </td>
                        <td><strong>${mk ? mk.sks : 0}</strong></td>
                        <td style="font-size:12.2px;">${esc(dsn ? dsn.nama : '—')}</td>
                        <td style="font-size:12px;">${jadwalStr}</td>
                        <td style="font-family:var(--font-mono);font-weight:700;">${d.nilai_angka !== null ? Number(d.nilai_angka).toFixed(2) : '<span style="color:var(--ink-muted);font-weight:400;">NULL</span>'}</td>
                        <td>${skala ? `${gradeBadge(skala.nilai_huruf)} <span style="font-size:11px;color:var(--ink-muted);">(${Number(skala.bobot).toFixed(2)})</span>` : gradeBadge(null)}</td>
                        <td class="actions-cell">
                          <button class="btn btn-xs btn-soft-danger" onclick="APP.deleteRecord('detail_krs', ${d.id_detail_krs})">Batalkan</button>
                        </td>
                      </tr>
                    `;
                  }).join('') : `<tr><td colspan="8"><div class="empty-state"><strong>Belum ada mata kuliah diambil</strong>Klik "+ Ambil Kelas Mata Kuliah" untuk mengisi rincian KRS.</div></td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ` : ''}
    `;
  }

  // =========================================================================
  // 3. INPUT NILAI & KHS / TRANSKRIP VIEW
  // =========================================================================
  function renderNilaiAndKHS(root) {
    const tab = state.subTabs.nilai;
    root.innerHTML = `
      <div class="tabs-bar no-print">
        <button class="tab-btn ${tab === 'input' ? 'active' : ''}" onclick="APP.setSubTab('nilai','input')">Input Nilai Perkuliahan (Aturan B1 & B2)</button>
        <button class="tab-btn ${tab === 'khs' ? 'active' : ''}" onclick="APP.setSubTab('nilai','khs')">Kartu Hasil Studi (KHS) & Cetak</button>
      </div>
      <div id="nilai-tab-body"></div>
    `;

    const body = document.getElementById('nilai-tab-body');
    if (tab === 'input') {
      renderInputNilaiTab(body);
    } else {
      renderKHSTab(body);
    }
  }

  function renderInputNilaiTab(container) {
    const actor = getActiveActor();
    let details = db.getAll('detail_krs');
    const kelasList = db.getAll('kelas_perkuliahan');

    if (state.session.role === 'dosen') {
      const taughtIds = new Set(kelasList.filter((k) => k.nidn_dosen === actor.id).map((k) => k.id_kelas));
      details = details.filter((d) => taughtIds.has(d.id_kelas));
    } else if (state.session.role === 'mahasiswa') {
      const myKrsIds = new Set(db.getAll('krs').filter((k) => k.npm === actor.id).map((k) => k.id_krs));
      details = details.filter((d) => myKrsIds.has(d.id_krs));
    }

    if (state.filters.nilaiKelas !== 'ALL') {
      details = details.filter((d) => d.id_kelas === state.filters.nilaiKelas);
    }

    const canEdit = state.session.role !== 'mahasiswa';

    container.innerHTML = `
      <div class="callout info">
        <div>
          <strong>Penegakan Aturan Prosedural B1 & B2:</strong>
          (1) Nilai angka <strong>tidak dapat disimpan</strong> jika KRS belum berstatus <strong>Disetujui</strong>.
          (2) Nilai angka (0–100) otomatis dikonversi menjadi <code>id_skala</code>, <code>nilai_huruf</code>, & <code>bobot</code> dari tabel <code>SKALA_NILAI</code> serta dicatat ke <code>LOG_AKTIVITAS</code>.
        </div>
      </div>
      <div class="card">
        <div class="card-header">
          <div>
            <h3>Daftar Penilaian Mahasiswa (DETAIL_KRS)</h3>
            <p>Ubah nilai angka lalu tekan Simpan untuk memicu konversi otomatis & logging CLOB/JSON</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <select class="form-control" style="width:auto;" onchange="APP.setFilter('nilaiKelas', this.value)">
              <option value="ALL" ${state.filters.nilaiKelas === 'ALL' ? 'selected' : ''}>Semua Kelas Perkuliahan</option>
              ${kelasList.map((k) => {
                const mk = db.findByPk('mata_kuliah', k.kode_mk);
                return `<option value="${esc(k.id_kelas)}" ${state.filters.nilaiKelas === k.id_kelas ? 'selected' : ''}>${esc(k.id_kelas)} — ${esc(mk ? mk.nama_mk : k.kode_mk)} (${esc(k.nama_kelas)})</option>`;
              }).join('')}
            </select>
          </div>
        </div>
        <div class="card-body no-pad">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Mahasiswa & KRS</th>
                  <th>Kelas & Mata Kuliah</th>
                  <th>Status KRS</th>
                  <th>Nilai Angka (0–100)</th>
                  <th>Konversi Skala (B2)</th>
                  ${canEdit ? '<th>Aksi</th>' : ''}
                </tr>
              </thead>
              <tbody>
                ${details.length ? details.map((d) => {
                  const krs = db.findByPk('krs', d.id_krs);
                  const mhs = krs ? db.findByPk('mahasiswa', krs.npm) : null;
                  const kls = db.findByPk('kelas_perkuliahan', d.id_kelas);
                  const mk = kls ? db.findByPk('mata_kuliah', kls.kode_mk) : null;
                  const skala = d.id_skala ? db.findByPk('skala_nilai', d.id_skala) : null;
                  const isApproved = krs && krs.status_persetujuan === 'Disetujui';
                  return `
                    <tr>
                      <td style="font-family:var(--font-mono);">#${d.id_detail_krs}</td>
                      <td>
                        <strong>${esc(mhs ? mhs.nama : '—')}</strong>
                        <div style="font-size:11px;color:var(--ink-muted);font-family:var(--font-mono);">${esc(d.id_krs)}</div>
                      </td>
                      <td>
                        <span class="code-pill">${esc(d.id_kelas)}</span> ${esc(mk ? mk.nama_mk : '—')}
                        <div style="font-size:11px;color:var(--ink-muted);">Kelas ${esc(kls ? kls.nama_kelas : '')} · ${mk ? mk.sks : 0} SKS</div>
                      </td>
                      <td>${statusBadge(krs ? krs.status_persetujuan : '—')}</td>
                      <td>
                        ${canEdit ? `
                          <div class="grade-input-row">
                            <input type="number" step="0.01" min="0" max="100" class="grade-input" id="grade-input-${d.id_detail_krs}" value="${d.nilai_angka !== null ? d.nilai_angka : ''}" placeholder="NULL" oninput="APP.previewGradeScale(${d.id_detail_krs}, this.value)" />
                          </div>
                        ` : `<strong>${d.nilai_angka !== null ? Number(d.nilai_angka).toFixed(2) : '—'}</strong>`}
                      </td>
                      <td id="grade-preview-${d.id_detail_krs}">
                        ${skala ? `${gradeBadge(skala.nilai_huruf)} <span class="code-pill">${esc(skala.id_skala)}</span> <span style="font-size:11.5px;color:var(--ink-muted);">Bobot ${Number(skala.bobot).toFixed(2)}</span>` : '<span class="badge badge-slate">Belum ada nilai</span>'}
                      </td>
                      ${canEdit ? `
                        <td class="actions-cell">
                          <button class="btn btn-xs ${isApproved ? 'btn-primary' : 'btn-soft-danger'}" onclick="APP.saveGrade(${d.id_detail_krs})" title="${isApproved ? 'Simpan & Konversi Otomatis' : 'Akan memicu penolakan Aturan B1'}">
                            ${isApproved ? 'Simpan Nilai' : 'Uji Simpan (B1)'}
                          </button>
                          ${d.nilai_angka !== null ? `<button class="btn btn-xs btn-outline" onclick="APP.clearGrade(${d.id_detail_krs})">Kosongkan</button>` : ''}
                        </td>
                      ` : ''}
                    </tr>
                  `;
                }).join('') : `<tr><td colspan="7"><div class="empty-state"><strong>Tidak ada data penilaian</strong></div></td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderKHSTab(container) {
    const actor = getActiveActor();
    const mhsList = db.getAll('mahasiswa');
    const semList = db.getAll('semester');

    if (state.session.role === 'mahasiswa') {
      state.filters.khsNpm = actor.id;
    }
    if (!mhsList.some((m) => m.npm === state.filters.khsNpm) && mhsList[0]) {
      state.filters.khsNpm = mhsList[0].npm;
    }
    if (!semList.some((s) => s.id_semester === state.filters.khsSemester) && semList[0]) {
      const act = db.getActiveSemester();
      state.filters.khsSemester = act ? act.id_semester : semList[0].id_semester;
    }

    const khs = db.calculateKHS(state.filters.khsNpm, state.filters.khsSemester);
    const fak = khs && khs.prodi ? db.findByPk('fakultas', khs.prodi.id_fakultas) : null;

    container.innerHTML = `
      <div class="card no-print">
        <div class="card-body" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <label style="font-size:12px;font-weight:700;color:var(--ink-secondary);">Mahasiswa:</label>
            <select class="form-control" style="width:auto;" ${state.session.role === 'mahasiswa' ? 'disabled' : ''} onchange="APP.setFilter('khsNpm', this.value)">
              ${mhsList.map((m) => `<option value="${esc(m.npm)}" ${m.npm === state.filters.khsNpm ? 'selected' : ''}>${esc(m.npm)} — ${esc(m.nama)}</option>`).join('')}
            </select>
            <label style="font-size:12px;font-weight:700;color:var(--ink-secondary);">Semester:</label>
            <select class="form-control" style="width:auto;" onchange="APP.setFilter('khsSemester', this.value)">
              ${semList.map((s) => `<option value="${esc(s.id_semester)}" ${s.id_semester === state.filters.khsSemester ? 'selected' : ''}>${esc(s.id_semester)} — ${esc(s.tahun_ajaran)} (${esc(s.jenis)})</option>`).join('')}
            </select>
          </div>
          <button class="btn btn-primary" onclick="window.print()">Cetak KHS / Simpan PDF</button>
        </div>
      </div>

      ${khs ? `
        <div class="khs-sheet">
          <div class="khs-header">
            ${unilaCrestSVG(56)}
            <div class="khs-header-text">
              <h3>Kementerian Pendidikan Tinggi, Sains, dan Teknologi — Universitas Lampung</h3>
              <p><strong>${esc(fak ? fak.nama_fakultas : 'Fakultas Teknik')}</strong> · Program Studi ${esc(khs.prodi ? `${khs.prodi.jenjang} ${khs.prodi.nama_prodi}` : '—')}</p>
              <p style="font-size:13.5px;font-weight:700;color:var(--unila-blue);margin-top:4px;">KARTU HASIL STUDI (KHS)</p>
            </div>
          </div>

          <div class="khs-meta-grid">
            <div class="khs-meta-row"><span>NPM</span><strong>: ${esc(khs.mahasiswa.npm)}</strong></div>
            <div class="khs-meta-row"><span>Semester</span><strong>: ${esc(khs.semester ? `${khs.semester.tahun_ajaran} (${khs.semester.jenis})` : state.filters.khsSemester)}</strong></div>
            <div class="khs-meta-row"><span>Nama Mahasiswa</span><strong>: ${esc(khs.mahasiswa.nama)}</strong></div>
            <div class="khs-meta-row"><span>Nomor KRS</span><strong>: ${esc(khs.krs ? khs.krs.id_krs : 'Belum Mengajukan KRS')}</strong></div>
            <div class="khs-meta-row"><span>Program Studi</span><strong>: ${esc(khs.prodi ? `${khs.prodi.jenjang} ${khs.prodi.nama_prodi}` : '—')}</strong></div>
            <div class="khs-meta-row"><span>Status KRS</span><strong>: ${khs.krs ? statusBadge(khs.krs.status_persetujuan) : '<span class="badge badge-slate">Tidak Ada</span>'}</strong></div>
            <div class="khs-meta-row"><span>Dosen PA</span><strong>: ${esc(khs.pa ? khs.pa.nama : '—')}</strong></div>
            <div class="khs-meta-row"><span>Status Mahasiswa</span><strong>: ${statusBadge(khs.mahasiswa.status)}</strong></div>
          </div>

          <div class="table-scroll">
            <table class="data-table" style="border:1px solid var(--border);">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Kode MK</th>
                  <th>Mata Kuliah</th>
                  <th>Kelas</th>
                  <th>SKS</th>
                  <th>Nilai Angka</th>
                  <th>Huruf Mutu</th>
                  <th>Bobot</th>
                  <th>Mutu (SKS × Bobot)</th>
                </tr>
              </thead>
              <tbody>
                ${khs.items.length ? khs.items.map((item, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td style="font-family:var(--font-mono);">${esc(item.mata_kuliah ? item.mata_kuliah.kode_mk : '—')}</td>
                    <td><strong>${esc(item.mata_kuliah ? item.mata_kuliah.nama_mk : '—')}</strong></td>
                    <td>${esc(item.kelas ? item.kelas.nama_kelas : '—')}</td>
                    <td>${item.sks}</td>
                    <td style="font-family:var(--font-mono);">${item.nilai_angka !== null ? Number(item.nilai_angka).toFixed(2) : '—'}</td>
                    <td>${gradeBadge(item.skala ? item.skala.nilai_huruf : null)}</td>
                    <td style="font-family:var(--font-mono);">${item.bobot !== null ? item.bobot.toFixed(2) : '—'}</td>
                    <td style="font-family:var(--font-mono);font-weight:700;">${item.mutu !== null ? item.mutu.toFixed(2) : '—'}</td>
                  </tr>
                `).join('') : `<tr><td colspan="9"><div class="empty-state">Tidak ada rincian mata kuliah pada semester ini.</div></td></tr>`}
              </tbody>
            </table>
          </div>

          <div class="khs-summary-bar">
            <div class="khs-metric"><span>SKS Diambil</span><strong>${khs.totalSksDiambil}</strong></div>
            <div class="khs-metric"><span>Total Mutu</span><strong>${khs.totalMutu.toFixed(2)}</strong></div>
            <div class="khs-metric"><span>IPS Semester</span><strong>${khs.ips.toFixed(2)}</strong></div>
            <div class="khs-metric"><span>IPK Kumulatif</span><strong>${khs.ipk.toFixed(2)}</strong></div>
          </div>

          <div style="display:flex;justify-content:space-between;margin-top:26px;font-size:12px;color:var(--ink-secondary);">
            <div>Dicetak melalui SIAKAD Universitas Lampung · Kelompok 3 PSTI C</div>
            <div style="text-align:right;">
              Bandar Lampung, ${formatDateID(todayDate())}<br/>
              <strong>Pembimbing Akademik</strong><br/><br/>
              <strong>${esc(khs.pa ? khs.pa.nama : '—')}</strong><br/>
              NIDN. ${esc(khs.pa ? khs.pa.nidn : '—')}
            </div>
          </div>
        </div>
      ` : ''}
    `;
  }

  // =========================================================================
  // 4. JADWAL KULIAH VIEW
  // =========================================================================
  function renderJadwal(root) {
    const tab = state.subTabs.jadwal;
    const jadwals = db.getAll('jadwal_kuliah').sort((a, b) => a.jam_mulai.localeCompare(b.jam_mulai));
    const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

    root.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
        <div class="tabs-bar" style="margin-bottom:0;border-bottom:none;">
          <button class="tab-btn ${tab === 'grid' ? 'active' : ''}" onclick="APP.setSubTab('jadwal','grid')">Tampilan Kalender Mingguan</button>
          <button class="tab-btn ${tab === 'table' ? 'active' : ''}" onclick="APP.setSubTab('jadwal','table')">Tabel & Kelola JADWAL_KULIAH (${jadwals.length})</button>
        </div>
        <button class="btn btn-primary" onclick="APP.openGenericForm('jadwal_kuliah')">+ Tambah Jadwal Kuliah</button>
      </div>

      ${tab === 'grid' ? `
        <div class="card">
          <div class="card-header">
            <div>
              <h3>Jadwal Perkuliahan Mingguan</h3>
              <p>Menampilkan alokasi kelas, dosen pengampu, ruangan, dan gedung (deteksi bentrok ruangan otomatis aktif)</p>
            </div>
          </div>
          <div class="card-body">
            <div class="timetable-grid">
              ${days.map((day) => {
                const items = jadwals.filter((j) => j.hari.toLowerCase() === day.toLowerCase());
                return `
                  <div class="day-column">
                    <div class="day-header">
                      <span>${day}</span>
                      <span class="badge badge-info">${items.length}</span>
                    </div>
                    <div class="day-body">
                      ${items.length ? items.map((j) => {
                        const kls = db.findByPk('kelas_perkuliahan', j.id_kelas);
                        const mk = kls ? db.findByPk('mata_kuliah', kls.kode_mk) : null;
                        const dsn = kls ? db.findByPk('dosen', kls.nidn_dosen) : null;
                        const rng = db.findByPk('ruangan', j.id_ruangan);
                        const gdg = rng ? db.findByPk('gedung', rng.id_gedung) : null;
                        return `
                          <div class="schedule-card">
                            <div class="schedule-time">${esc(j.jam_mulai)} – ${esc(j.jam_selesai)}</div>
                            <div class="schedule-title">${esc(mk ? mk.nama_mk : j.id_kelas)}</div>
                            <div class="schedule-meta">
                              <span class="code-pill">${esc(kls ? `${kls.id_kelas} · ${kls.nama_kelas}` : j.id_kelas)}</span><br/>
                              ${esc(dsn ? dsn.nama : '—')}<br/>
                              <strong>${esc(rng ? rng.nama_ruangan : j.id_ruangan)}</strong>${gdg ? ` (${esc(gdg.nama_gedung)})` : ''}
                            </div>
                          </div>
                        `;
                      }).join('') : `<div style="font-size:11.8px;color:var(--ink-muted);text-align:center;padding:24px 6px;">Tidak ada jadwal</div>`}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      ` : renderCrudTableCard('jadwal_kuliah', {
        title: 'Tabel JADWAL_KULIAH (JKH)',
        subtitle: 'FK ke KELAS_PERKULIAHAN dan RUANGAN dengan validasi bentrok waktu',
        hideAddBtn: true,
        customRow: (r) => {
          const kls = db.findByPk('kelas_perkuliahan', r.id_kelas);
          const mk = kls ? db.findByPk('mata_kuliah', kls.kode_mk) : null;
          const rng = db.findByPk('ruangan', r.id_ruangan);
          const gdg = rng ? db.findByPk('gedung', rng.id_gedung) : null;
          return [
            `<span class="code-pill">${esc(r.id_jadwal)}</span>`,
            `<strong>${esc(r.hari)}</strong>`,
            `<span style="font-family:var(--font-mono);">${esc(r.jam_mulai)} – ${esc(r.jam_selesai)}</span>`,
            `<span class="code-pill">${esc(r.id_kelas)}</span> ${esc(mk ? `${mk.nama_mk} (${kls.nama_kelas})` : '')}`,
            `<strong>${esc(rng ? rng.nama_ruangan : r.id_ruangan)}</strong><div style="font-size:11px;color:var(--ink-muted);">${esc(gdg ? gdg.nama_gedung : '')}</div>`
          ];
        },
        headers: ['ID Jadwal', 'Hari', 'Jam', 'Kelas & Mata Kuliah', 'Ruangan & Gedung']
      })}
    `;
  }

  // =========================================================================
  // 5. MAHASISWA VIEW
  // =========================================================================
  function renderMahasiswa(root) {
    const q = (state.search.mahasiswa || '').toLowerCase();
    let rows = db.getAll('mahasiswa');
    if (state.filters.mahasiswaStatus !== 'ALL') {
      rows = rows.filter((m) => m.status === state.filters.mahasiswaStatus);
    }
    if (q) {
      rows = rows.filter((m) =>
        m.npm.toLowerCase().includes(q) ||
        m.nama.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    }

    root.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3>Data Mahasiswa (MAHASISWA / MHA)</h3>
            <p>Unique Key: <code>email</code> · Foreign Key: <code>id_prodi</code> & <code>nidn_pa</code> (Dosen PA)</p>
          </div>
          <button class="btn btn-primary" onclick="APP.openGenericForm('mahasiswa')">+ Tambah Mahasiswa</button>
        </div>
        <div class="table-toolbar">
          <div class="search-box">
            <input type="text" placeholder="Cari NPM, nama, atau email..." value="${esc(state.search.mahasiswa || '')}" oninput="APP.setSearch('mahasiswa', this.value)" />
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <select class="form-control" style="width:auto;" onchange="APP.setFilter('mahasiswaStatus', this.value)">
              <option value="ALL" ${state.filters.mahasiswaStatus === 'ALL' ? 'selected' : ''}>Semua Status</option>
              ${['Aktif', 'Cuti', 'Non-Aktif', 'Lulus', 'Drop Out'].map((st) =>
                `<option value="${st}" ${state.filters.mahasiswaStatus === st ? 'selected' : ''}>${st}</option>`
              ).join('')}
            </select>
          </div>
        </div>
        <div class="card-body no-pad">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>NPM</th>
                  <th>Nama & Email</th>
                  <th>L/P · Lahir</th>
                  <th>Prodi & Angkatan</th>
                  <th>Dosen PA</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${rows.length ? rows.map((m) => {
                  const prodi = db.findByPk('program_studi', m.id_prodi);
                  const pa = db.findByPk('dosen', m.nidn_pa);
                  return `
                    <tr>
                      <td><span class="code-pill">${esc(m.npm)}</span></td>
                      <td>
                        <strong>${esc(m.nama)}</strong>
                        <div style="font-size:11.5px;color:var(--ink-muted);">${esc(m.email)}${m.alamat ? ` · ${esc(m.alamat)}` : ''}</div>
                      </td>
                      <td style="font-size:12px;">${m.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'}<div style="font-size:11px;color:var(--ink-muted);">${formatDateID(m.tgl_lahir)}</div></td>
                      <td>${esc(prodi ? `${prodi.jenjang} ${prodi.nama_prodi}` : m.id_prodi)}<div style="font-size:11px;color:var(--ink-muted);">Angkatan ${esc(m.angkatan)}</div></td>
                      <td style="font-size:12px;">${esc(pa ? pa.nama : m.nidn_pa)}</td>
                      <td>${statusBadge(m.status)}</td>
                      <td class="actions-cell">
                        <button class="btn btn-xs btn-soft-primary" onclick="APP.viewKhsFor('${esc(m.npm)}')">KHS</button>
                        <button class="btn btn-xs btn-outline" onclick="APP.openGenericForm('mahasiswa','${esc(m.npm)}')">Edit</button>
                        <button class="btn btn-xs btn-soft-danger" onclick="APP.deleteRecord('mahasiswa','${esc(m.npm)}')">Hapus</button>
                      </td>
                    </tr>
                  `;
                }).join('') : `<tr><td colspan="7"><div class="empty-state">Tidak ditemukan mahasiswa yang cocok.</div></td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 6. DOSEN VIEW
  // =========================================================================
  function renderDosen(root) {
    root.innerHTML = renderCrudTableCard('dosen', {
      title: 'Data Dosen (DOSEN / DSN)',
      subtitle: 'Unique Key: email · Pembimbing Akademik (PA) & Pengampu Kelas (1 Dosen Utama per kelas)',
      headers: ['NIDN', 'Nama & Email', 'No. HP', 'Program Studi', 'Beban Akademik'],
      customRow: (d) => {
        const prodi = db.findByPk('program_studi', d.id_prodi);
        const mhsPa = db.getAll('mahasiswa').filter((m) => m.nidn_pa === d.nidn).length;
        const kelasAmpu = db.getAll('kelas_perkuliahan').filter((k) => k.nidn_dosen === d.nidn).length;
        return [
          `<span class="code-pill">${esc(d.nidn)}</span>`,
          `<strong>${esc(d.nama)}</strong><div style="font-size:11.5px;color:var(--ink-muted);">${esc(d.email)}</div>`,
          `<span style="font-family:var(--font-mono);font-size:12px;">${esc(d.no_hp || '—')}</span>`,
          esc(prodi ? `${prodi.jenjang} ${prodi.nama_prodi}` : d.id_prodi),
          `<span class="badge badge-info">${mhsPa} Mhs PA</span> <span class="badge badge-purple">${kelasAmpu} Kelas</span>`
        ];
      }
    });
  }

  // =========================================================================
  // 7. KELEMBAGAAN (FAKULTAS & PROGRAM STUDI)
  // =========================================================================
  function renderKelembagaan(root) {
    const tab = state.subTabs.kelembagaan;
    root.innerHTML = `
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'fakultas' ? 'active' : ''}" onclick="APP.setSubTab('kelembagaan','fakultas')">Fakultas (FKS · ${db.getAll('fakultas').length})</button>
        <button class="tab-btn ${tab === 'program_studi' ? 'active' : ''}" onclick="APP.setSubTab('kelembagaan','program_studi')">Program Studi (PSI · ${db.getAll('program_studi').length})</button>
      </div>
      ${tab === 'fakultas'
        ? renderCrudTableCard('fakultas', {
            title: 'Master Fakultas (FAKULTAS)',
            subtitle: 'Relasi 1:N menaungi PROGRAM_STUDI',
            headers: ['ID Fakultas', 'Nama Fakultas', 'Jumlah Prodi'],
            customRow: (f) => {
              const cnt = db.getAll('program_studi').filter((p) => p.id_fakultas === f.id_fakultas).length;
              return [
                `<span class="code-pill">${esc(f.id_fakultas)}</span>`,
                `<strong>${esc(f.nama_fakultas)}</strong>`,
                `<span class="badge badge-info">${cnt} Program Studi</span>`
              ];
            }
          })
        : renderCrudTableCard('program_studi', {
            title: 'Master Program Studi (PROGRAM_STUDI)',
            subtitle: 'Relasi N:1 ke FAKULTAS · 1:N ke DOSEN, MAHASISWA, MATA_KULIAH',
            headers: ['ID Prodi', 'Nama Program Studi', 'Jenjang', 'Fakultas', 'Statistik'],
            customRow: (p) => {
              const fak = db.findByPk('fakultas', p.id_fakultas);
              const dsn = db.getAll('dosen').filter((d) => d.id_prodi === p.id_prodi).length;
              const mhs = db.getAll('mahasiswa').filter((m) => m.id_prodi === p.id_prodi).length;
              const mk = db.getAll('mata_kuliah').filter((m) => m.id_prodi === p.id_prodi).length;
              return [
                `<span class="code-pill">${esc(p.id_prodi)}</span>`,
                `<strong>${esc(p.nama_prodi)}</strong>`,
                `<span class="badge badge-gold">${esc(p.jenjang)}</span>`,
                esc(fak ? `${fak.id_fakultas} — ${fak.nama_fakultas}` : p.id_fakultas),
                `<span class="badge badge-slate">${dsn} Dsn · ${mhs} Mhs · ${mk} MK</span>`
              ];
            }
          })}
    `;
  }

  // =========================================================================
  // 8. KURIKULUM (MATA KULIAH & KELAS PERKULIAHAN)
  // =========================================================================
  function renderKurikulum(root) {
    const tab = state.subTabs.kurikulum;
    root.innerHTML = `
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'mata_kuliah' ? 'active' : ''}" onclick="APP.setSubTab('kurikulum','mata_kuliah')">Mata Kuliah (MKH · ${db.getAll('mata_kuliah').length})</button>
        <button class="tab-btn ${tab === 'kelas_perkuliahan' ? 'active' : ''}" onclick="APP.setSubTab('kurikulum','kelas_perkuliahan')">Kelas Perkuliahan (KPN · ${db.getAll('kelas_perkuliahan').length})</button>
      </div>
      ${tab === 'mata_kuliah'
        ? renderCrudTableCard('mata_kuliah', {
            title: 'Daftar Mata Kuliah (MATA_KULIAH)',
            subtitle: 'Kurikulum mata kuliah per program studi beserta SKS dan semester paket',
            headers: ['Kode MK', 'Nama Mata Kuliah', 'SKS', 'Jenis', 'Semester Paket', 'Program Studi'],
            customRow: (mk) => {
              const prodi = db.findByPk('program_studi', mk.id_prodi);
              return [
                `<span class="code-pill">${esc(mk.kode_mk)}</span>`,
                `<strong>${esc(mk.nama_mk)}</strong>`,
                `<span class="badge badge-info">${mk.sks} SKS</span>`,
                `<span class="badge ${mk.jenis_mk === 'Wajib' ? 'badge-purple' : 'badge-slate'}">${esc(mk.jenis_mk)}</span>`,
                `Semester ${mk.semester_paket}`,
                esc(prodi ? prodi.nama_prodi : mk.id_prodi)
              ];
            }
          })
        : renderCrudTableCard('kelas_perkuliahan', {
            title: 'Daftar Kelas Perkuliahan (KELAS_PERKULIAHAN)',
            subtitle: 'Asumsi Desain 1: Setiap kelas perkuliahan diampu oleh 1 Dosen Utama (nidn_dosen)',
            headers: ['ID Kelas', 'Mata Kuliah & Rombel', 'Semester', 'Dosen Pengampu', 'Terisi / Kuota'],
            customRow: (k) => {
              const mk = db.findByPk('mata_kuliah', k.kode_mk);
              const dsn = db.findByPk('dosen', k.nidn_dosen);
              const sem = db.findByPk('semester', k.id_semester);
              const enrolled = db.getAll('detail_krs').filter((d) => d.id_kelas === k.id_kelas).length;
              const pct = Math.min(100, Math.round((enrolled / Math.max(1, Number(k.kuota))) * 100));
              const fillCls = pct >= 100 ? 'full' : pct >= 80 ? 'high' : '';
              return [
                `<span class="code-pill">${esc(k.id_kelas)}</span>`,
                `<strong>${esc(mk ? mk.nama_mk : k.kode_mk)}</strong> <span class="badge badge-gold">${esc(k.nama_kelas)}</span><div style="font-size:11px;color:var(--ink-muted);font-family:var(--font-mono);">${esc(k.kode_mk)}</div>`,
                `${esc(k.id_semester)} <span style="font-size:11px;color:var(--ink-muted);">(${esc(sem ? sem.jenis : '')})</span>`,
                `<span style="font-size:12.2px;">${esc(dsn ? dsn.nama : k.nidn_dosen)}</span>`,
                `<div style="white-space:nowrap;"><span class="quota-bar"><span class="quota-fill ${fillCls}" style="width:${pct}%"></span></span><span style="font-family:var(--font-mono);font-size:12px;">${enrolled}/${k.kuota}</span></div>`
              ];
            }
          })}
    `;
  }

  // =========================================================================
  // 9. FASILITAS (GEDUNG & RUANGAN)
  // =========================================================================
  function renderFasilitas(root) {
    const tab = state.subTabs.fasilitas;
    root.innerHTML = `
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'gedung' ? 'active' : ''}" onclick="APP.setSubTab('fasilitas','gedung')">Gedung (GDG · ${db.getAll('gedung').length})</button>
        <button class="tab-btn ${tab === 'ruangan' ? 'active' : ''}" onclick="APP.setSubTab('fasilitas','ruangan')">Ruangan (RAN · ${db.getAll('ruangan').length})</button>
      </div>
      ${tab === 'gedung'
        ? renderCrudTableCard('gedung', {
            title: 'Master Gedung Kampus (GEDUNG)',
            subtitle: 'Aturan Struktural A3: nama_gedung bersifat Unik (GEDUNG_NAMA_GEDUNG_UN)',
            headers: ['ID Gedung', 'Nama Gedung (UK)', 'Jumlah Lantai', 'Ruangan Terdaftar'],
            customRow: (g) => {
              const cnt = db.getAll('ruangan').filter((r) => r.id_gedung === g.id_gedung).length;
              return [
                `<span class="code-pill">${esc(g.id_gedung)}</span>`,
                `<strong>${esc(g.nama_gedung)}</strong>`,
                `${g.jumlah_lantai} Lantai`,
                `<span class="badge badge-info">${cnt} Ruangan</span>`
              ];
            }
          })
        : renderCrudTableCard('ruangan', {
            title: 'Master Ruangan Kelas & Lab (RUANGAN)',
            subtitle: 'Relasi N:1 berada di GEDUNG · 1:N digunakan pada JADWAL_KULIAH',
            headers: ['ID Ruangan', 'Nama Ruangan', 'Kapasitas', 'Lokasi Gedung'],
            customRow: (r) => {
              const g = db.findByPk('gedung', r.id_gedung);
              return [
                `<span class="code-pill">${esc(r.id_ruangan)}</span>`,
                `<strong>${esc(r.nama_ruangan)}</strong>`,
                `<span class="badge badge-slate">${r.kapasitas} kursi</span>`,
                esc(g ? `${g.id_gedung} — ${g.nama_gedung}` : r.id_gedung)
              ];
            }
          })}
    `;
  }

  // =========================================================================
  // 10. REFERENSI (SEMESTER & SKALA NILAI)
  // =========================================================================
  function renderReferensi(root) {
    const tab = state.subTabs.referensi;
    root.innerHTML = `
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'semester' ? 'active' : ''}" onclick="APP.setSubTab('referensi','semester')">Semester (SMR · ${db.getAll('semester').length})</button>
        <button class="tab-btn ${tab === 'skala_nilai' ? 'active' : ''}" onclick="APP.setSubTab('referensi','skala_nilai')">Skala Nilai (SNI · ${db.getAll('skala_nilai').length})</button>
      </div>
      ${tab === 'semester'
        ? renderCrudTableCard('semester', {
            title: 'Periode Akademik (SEMESTER)',
            subtitle: 'Mengatur tahun ajaran aktif (status_aktif = Y)',
            headers: ['ID Semester', 'Tahun Ajaran', 'Jenis', 'Rentang Tanggal', 'Status Aktif'],
            customRow: (s) => [
              `<span class="code-pill">${esc(s.id_semester)}</span>`,
              `<strong>${esc(s.tahun_ajaran)}</strong>`,
              `<span class="badge badge-info">${esc(s.jenis)}</span>`,
              `${formatDateID(s.tgl_mulai)} s/d ${formatDateID(s.tgl_selesai)}`,
              `${statusBadge(s.status_aktif)} ${s.status_aktif !== 'Y' ? `<button class="btn btn-xs btn-soft-primary" style="margin-left:6px;" onclick="APP.activateSemester('${esc(s.id_semester)}')">Aktifkan</button>` : ''}`
            ]
          })
        : `
          <div class="card">
            <div class="card-header">
              <div>
                <h3>Simulator Konversi Otomatis (Aturan Prosedural B2)</h3>
                <p>Masukkan nilai angka (0–100) untuk menguji pemetaan otomatis ke SKALA_NILAI</p>
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <input type="number" step="0.01" min="0" max="100" value="79" class="grade-input" oninput="APP.runScaleSimulator(this.value)" />
                <div id="scale-sim-result">${gradeBadge('A')} <span class="code-pill">SNI001</span> <span style="font-size:12px;">Bobot 4.00</span></div>
              </div>
            </div>
          </div>
          ${renderCrudTableCard('skala_nilai', {
            title: 'Tabel Referensi Skala Nilai (SKALA_NILAI)',
            subtitle: 'Aturan Struktural A4: nilai_huruf dan nilai_minimum masing-masing bersifat Unik',
            headers: ['ID Skala', 'Nilai Huruf (UK)', 'Bobot', 'Nilai Minimum (UK)', 'Nilai Maksimum'],
            customRow: (s) => [
              `<span class="code-pill">${esc(s.id_skala)}</span>`,
              gradeBadge(s.nilai_huruf),
              `<strong style="font-family:var(--font-mono);">${Number(s.bobot).toFixed(2)}</strong>`,
              `<span style="font-family:var(--font-mono);">${Number(s.nilai_minimum).toFixed(2)}</span>`,
              `<span style="font-family:var(--font-mono);">${Number(s.nilai_maksimum).toFixed(2)}</span>`
            ]
          })}
        `}
    `;
  }

  // =========================================================================
  // 11. LOG AKTIVITAS VIEW (CLOB JSON & EXCLUSIVE ARC)
  // =========================================================================
  function renderLogAktivitas(root) {
    let logs = db.getAll('log_aktivitas').sort((a, b) => Number(b.id_log) - Number(a.id_log));
    const uniqueTables = [...new Set(logs.map((l) => l.tabel_target))];

    if (state.filters.logAksi !== 'ALL') {
      logs = logs.filter((l) => l.aksi === state.filters.logAksi);
    }
    if (state.filters.logTabel !== 'ALL') {
      logs = logs.filter((l) => l.tabel_target === state.filters.logTabel);
    }
    if (state.filters.logArc === 'DOSEN') {
      logs = logs.filter((l) => l.nidn_pengubah !== null);
    } else if (state.filters.logArc === 'MAHASISWA') {
      logs = logs.filter((l) => l.npm_pengubah !== null);
    }

    root.innerHTML = `
      <div class="callout info">
        <div>
          <strong>Asumsi Desain 2 (CLOB/JSON) & Exclusive ARC (Relasi 18 & 19):</strong>
          Setiap operasi <code>INSERT</code>, <code>UPDATE</code>, dan <code>DELETE</code> pada sistem otomatis dicatat dalam format JSON (<code>data_lama</code> & <code>data_baru</code>) dengan tepat satu aktor pengubah: <strong>DOSEN (nidn_pengubah)</strong> XOR <strong>MAHASISWA (npm_pengubah)</strong>.
        </div>
      </div>
      <div class="card">
        <div class="card-header">
          <div>
            <h3>Jejak Audit Sistem (LOG_AKTIVITAS / LAS)</h3>
            <p>Menampilkan ${logs.length} rekaman audit trail terbaru</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-sm btn-soft-danger" onclick="APP.runRuleTest('ARC')">Uji Pelanggaran ARC (XOR)</button>
            <button class="btn btn-sm btn-outline" onclick="APP.openGenericForm('log_aktivitas')">+ Tambah Log Manual</button>
          </div>
        </div>
        <div class="table-toolbar">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <select class="form-control" style="width:auto;" onchange="APP.setFilter('logAksi', this.value)">
              <option value="ALL" ${state.filters.logAksi === 'ALL' ? 'selected' : ''}>Semua Aksi</option>
              <option value="INSERT" ${state.filters.logAksi === 'INSERT' ? 'selected' : ''}>INSERT</option>
              <option value="UPDATE" ${state.filters.logAksi === 'UPDATE' ? 'selected' : ''}>UPDATE</option>
              <option value="DELETE" ${state.filters.logAksi === 'DELETE' ? 'selected' : ''}>DELETE</option>
            </select>
            <select class="form-control" style="width:auto;" onchange="APP.setFilter('logTabel', this.value)">
              <option value="ALL" ${state.filters.logTabel === 'ALL' ? 'selected' : ''}>Semua Tabel Target</option>
              ${uniqueTables.map((t) => `<option value="${esc(t)}" ${state.filters.logTabel === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
            </select>
            <select class="form-control" style="width:auto;" onchange="APP.setFilter('logArc', this.value)">
              <option value="ALL" ${state.filters.logArc === 'ALL' ? 'selected' : ''}>Semua Pengubah (ARC)</option>
              <option value="DOSEN" ${state.filters.logArc === 'DOSEN' ? 'selected' : ''}>Hanya DOSEN (nidn_pengubah)</option>
              <option value="MAHASISWA" ${state.filters.logArc === 'MAHASISWA' ? 'selected' : ''}>Hanya MAHASISWA (npm_pengubah)</option>
            </select>
          </div>
        </div>
        <div class="card-body no-pad">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>ID Log</th>
                  <th>Waktu Akses</th>
                  <th>Aksi</th>
                  <th>Tabel & Record Target</th>
                  <th>Alamat IP</th>
                  <th>Pengubah (Exclusive ARC)</th>
                  <th>CLOB / JSON</th>
                </tr>
              </thead>
              <tbody>
                ${logs.length ? logs.map((l) => {
                  const dsn = l.nidn_pengubah ? db.findByPk('dosen', l.nidn_pengubah) : null;
                  const mhs = l.npm_pengubah ? db.findByPk('mahasiswa', l.npm_pengubah) : null;
                  const arcHtml = l.nidn_pengubah
                    ? `<span class="badge badge-info">DOSEN</span> <strong style="font-size:12px;">${esc(dsn ? dsn.nama : l.nidn_pengubah)}</strong><div style="font-size:10.8px;color:var(--ink-muted);font-family:var(--font-mono);">nidn: ${esc(l.nidn_pengubah)} · npm: NULL</div>`
                    : `<span class="badge badge-success">MAHASISWA</span> <strong style="font-size:12px;">${esc(mhs ? mhs.nama : l.npm_pengubah)}</strong><div style="font-size:10.8px;color:var(--ink-muted);font-family:var(--font-mono);">npm: ${esc(l.npm_pengubah)} · nidn: NULL</div>`;
                  return `
                    <tr>
                      <td style="font-family:var(--font-mono);font-weight:700;">#${l.id_log}</td>
                      <td style="font-family:var(--font-mono);font-size:11.8px;white-space:nowrap;">${esc(l.waktu_akses)}</td>
                      <td>${statusBadge(l.aksi)}</td>
                      <td><span class="code-pill">${esc(l.tabel_target)}</span> <span style="font-family:var(--font-mono);font-size:11.8px;">ID: ${esc(l.id_record_target)}</span></td>
                      <td style="font-family:var(--font-mono);font-size:11.8px;">${esc(l.alamat_ip)}</td>
                      <td>${arcHtml}</td>
                      <td><button class="btn btn-xs btn-soft-primary" onclick="APP.openLogDiff(${l.id_log})">Lihat JSON Diff</button></td>
                    </tr>
                  `;
                }).join('') : `<tr><td colspan="7"><div class="empty-state">Belum ada log aktivitas untuk filter ini.</div></td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 12. SKEMA BASIS DATA, ERD INTERAKTIF & SQL EXPORT
  // =========================================================================
  function renderSkema(root) {
    const tab = state.subTabs.skema;
    root.innerHTML = `
      <div class="tabs-bar">
        <button class="tab-btn ${tab === 'erd' ? 'active' : ''}" onclick="APP.setSubTab('skema','erd')">Diagram ERD Relasional Interaktif (14 Tabel)</button>
        <button class="tab-btn ${tab === 'dict' ? 'active' : ''}" onclick="APP.setSubTab('skema','dict')">Kamus Data, 19 Relasi & Aturan Bisnis</button>
        <button class="tab-btn ${tab === 'sql' ? 'active' : ''}" onclick="APP.setSubTab('skema','sql')">Oracle SQL DDL (Revisi_Final.ddl) & Export DML</button>
      </div>
      <div id="skema-tab-body"></div>
    `;

    const body = document.getElementById('skema-tab-body');
    if (tab === 'erd') {
      body.innerHTML = `
        <div class="erd-shell">
          <div class="card" style="margin-bottom:0;">
            <div class="erd-toolbar">
              <div class="erd-legend">
                <span class="erd-legend-item"><span class="erd-swatch" style="background:#fbbf24;"></span>PK (Primary Key)</span>
                <span class="erd-legend-item"><span class="erd-swatch" style="background:#60a5fa;"></span>FK (Foreign Key)</span>
                <span class="erd-legend-item"><span class="erd-swatch" style="background:#c084fc;"></span>UK (Unique Key)</span>
                <span class="erd-legend-item"><span class="erd-swatch" style="background:#f59e0b;"></span>Exclusive ARC (XOR)</span>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <button class="btn btn-xs btn-ghost-light" onclick="APP.zoomErd(-0.1)">−</button>
                <span id="erd-zoom-label" style="font-family:var(--font-mono);min-width:44px;text-align:center;">${Math.round(state.erd.zoom * 100)}%</span>
                <button class="btn btn-xs btn-ghost-light" onclick="APP.zoomErd(0.1)">+</button>
                <button class="btn btn-xs btn-ghost-light" onclick="APP.resetErdZoom()">Reset</button>
              </div>
            </div>
            <div id="erd-canvas-wrap" class="erd-canvas-wrap"></div>
          </div>
          <div id="erd-inspector" class="erd-inspector"></div>
        </div>
      `;
      global.SIAKAD_ERD.renderERD(
        document.getElementById('erd-canvas-wrap'),
        document.getElementById('erd-inspector'),
        state.erd
      );
    } else if (tab === 'dict') {
      body.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <div class="card-header"><div><h3>Aturan Bisnis Struktural (A1–A4)</h3><p>Constraint unik yang ditegakkan oleh engine database</p></div></div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:10px;">
              ${BUSINESS_RULES.structural.map((r) => `
                <div class="rule-card">
                  <div class="rule-card-head">
                    <strong>${esc(r.code)}. ${esc(r.title)}</strong>
                    <span class="code-pill">${esc(r.constraint)}</span>
                  </div>
                  <div style="font-size:12.2px;color:var(--ink-secondary);">${esc(r.desc)}</div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="card">
            <div class="card-header"><div><h3>Aturan Prosedural (B1–B2) & Asumsi Desain</h3><p>Logika transaksional, trigger konversi, & arsitektur audit</p></div></div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:10px;">
              ${[...BUSINESS_RULES.procedural, ...BUSINESS_RULES.assumptions].map((r) => `
                <div class="rule-card">
                  <div class="rule-card-head">
                    <strong>${esc(r.code)}. ${esc(r.title)}</strong>
                    <span class="badge ${r.code.startsWith('B') ? 'badge-danger' : 'badge-info'}">${r.code.startsWith('B') ? 'Prosedural' : 'Asumsi Desain'}</span>
                  </div>
                  <div style="font-size:12.2px;color:var(--ink-secondary);">${esc(r.desc)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div><h3>Daftar Lengkap 19 Relasi Entitas</h3><p>Mencakup 17 relasi 1:N standar dan 2 relasi Exclusive ARC (Relasi #18 & #19)</p></div></div>
          <div class="card-body no-pad">
            <div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr><th>No</th><th>Entitas Induk (1)</th><th>Relasi</th><th>Entitas Anak (N)</th><th>Foreign Key</th><th>Kardinalitas</th></tr>
                </thead>
                <tbody>
                  ${RELATIONS_META.map((r) => `
                    <tr>
                      <td>${r.no}</td>
                      <td><span class="code-pill">${esc(r.from.toUpperCase())}</span></td>
                      <td>${esc(r.label)}</td>
                      <td><span class="code-pill">${esc(r.to.toUpperCase())}</span></td>
                      <td style="font-family:var(--font-mono);font-size:12px;">${esc(r.fk)}</td>
                      <td><span class="badge ${r.arc ? 'badge-warning' : 'badge-info'}">${esc(r.card)}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else {
      const liveDml = db.generateOracleDML();
      body.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3>Skema Oracle DDL (Revisi_Final.ddl)</h3>
              <p>14 CREATE TABLE · 2 CREATE INDEX · 38 ALTER TABLE (PK, UK, 19 FK)</p>
            </div>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-sm btn-outline" onclick="APP.copyText('ddl')">Salin DDL</button>
              <button class="btn btn-sm btn-primary" onclick="APP.downloadText('Revisi_Final_SIAKAD.ddl', 'ddl')">Unduh .ddl</button>
            </div>
          </div>
          <div class="card-body">
            <pre class="sql-viewer" id="sql-ddl-box">${esc(RAW_DDL_TEXT)}</pre>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3>Generator Oracle DML Live (INSERT INTO sesuai Data Web Saat Ini)</h3>
              <p>Otomatis disusun dalam urutan topologis Foreign Key — siap dijalankan di Oracle APEX / SQL Developer</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-sm btn-outline" onclick="APP.copyText('dml')">Salin SQL INSERT</button>
              <button class="btn btn-sm btn-primary" onclick="APP.downloadText('SIAKAD_UNILA_DML.sql', 'dml')">Unduh .sql</button>
              <button class="btn btn-sm btn-soft-primary" onclick="APP.downloadText('SIAKAD_UNILA_Backup.json', 'json')">Ekspor JSON</button>
            </div>
          </div>
          <div class="card-body">
            <pre class="sql-viewer" id="sql-dml-box">${esc(liveDml)}</pre>
          </div>
        </div>
      `;
    }
  }

  // =========================================================================
  // Generic Reusable CRUD Table Renderer
  // =========================================================================
  function renderCrudTableCard(tableName, cfg) {
    const meta = SCHEMA_META[tableName];
    const q = (state.search[tableName] || '').toLowerCase();
    let rows = db.getAll(tableName);
    if (q) {
      rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
    }

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h3>${esc(cfg.title)}</h3>
            <p>${esc(cfg.subtitle)}</p>
          </div>
          ${cfg.hideAddBtn ? '' : `<button class="btn btn-primary" onclick="APP.openGenericForm('${tableName}')">+ Tambah ${esc(meta.title)}</button>`}
        </div>
        <div class="table-toolbar">
          <div class="search-box">
            <input type="text" placeholder="Cari data ${esc(meta.title.toLowerCase()) }..." value="${esc(state.search[tableName] || '')}" oninput="APP.setSearch('${tableName}', this.value)" />
          </div>
          <span class="badge badge-slate">Total: ${rows.length} baris</span>
        </div>
        <div class="card-body no-pad">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  ${cfg.headers.map((h) => `<th>${esc(h)}</th>`).join('')}
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${rows.length ? rows.map((r) => {
                  const pkVal = r[meta.pk];
                  const cells = cfg.customRow(r);
                  return `
                    <tr>
                      ${cells.map((c) => `<td>${c}</td>`).join('')}
                      <td class="actions-cell">
                        <button class="btn btn-xs btn-outline" onclick="APP.openGenericForm('${tableName}', '${esc(pkVal)}')">Edit</button>
                        <button class="btn btn-xs btn-soft-danger" onclick="APP.deleteRecord('${tableName}', '${esc(pkVal)}')">Hapus</button>
                      </td>
                    </tr>
                  `;
                }).join('') : `<tr><td colspan="${cfg.headers.length + 1}"><div class="empty-state">Tidak ada data pada tabel ${esc(tableName.toUpperCase())}.</div></td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Dynamic Schema-Driven Form Modal for ALL 14 Tables
  // =========================================================================
  function getSelectOptionsForField(table, colName) {
    if (colName === 'id_fakultas') {
      return db.getAll('fakultas').map((f) => ({ v: f.id_fakultas, l: `${f.id_fakultas} — ${f.nama_fakultas}` }));
    }
    if (colName === 'id_prodi') {
      return db.getAll('program_studi').map((p) => ({ v: p.id_prodi, l: `${p.id_prodi} — ${p.jenjang} ${p.nama_prodi}` }));
    }
    if (colName === 'nidn_pa' || colName === 'nidn_dosen' || colName === 'nidn_penyetujuan' || colName === 'nidn_pengubah') {
      return db.getAll('dosen').map((d) => ({ v: d.nidn, l: `${d.nidn} — ${d.nama}` }));
    }
    if (colName === 'npm' || colName === 'npm_pengubah') {
      return db.getAll('mahasiswa').map((m) => ({ v: m.npm, l: `${m.npm} — ${m.nama}` }));
    }
    if (colName === 'id_gedung') {
      return db.getAll('gedung').map((g) => ({ v: g.id_gedung, l: `${g.id_gedung} — ${g.nama_gedung}` }));
    }
    if (colName === 'id_ruangan') {
      return db.getAll('ruangan').map((r) => {
        const g = db.findByPk('gedung', r.id_gedung);
        return { v: r.id_ruangan, l: `${r.id_ruangan} — ${r.nama_ruangan} (${g ? g.nama_gedung : r.id_gedung}, kap. ${r.kapasitas})` };
      });
    }
    if (colName === 'id_semester') {
      return db.getAll('semester').map((s) => ({ v: s.id_semester, l: `${s.id_semester} — ${s.tahun_ajaran} ${s.jenis}${s.status_aktif === 'Y' ? ' [Aktif]' : ''}` }));
    }
    if (colName === 'kode_mk') {
      return db.getAll('mata_kuliah').map((m) => ({ v: m.kode_mk, l: `${m.kode_mk} — ${m.nama_mk} (${m.sks} SKS)` }));
    }
    if (colName === 'id_kelas') {
      return db.getAll('kelas_perkuliahan').map((k) => {
        const mk = db.findByPk('mata_kuliah', k.kode_mk);
        return { v: k.id_kelas, l: `${k.id_kelas} — ${mk ? mk.nama_mk : k.kode_mk} (${k.nama_kelas} · Sem ${k.id_semester})` };
      });
    }
    if (colName === 'id_krs') {
      return db.getAll('krs').map((k) => {
        const m = db.findByPk('mahasiswa', k.npm);
        return { v: k.id_krs, l: `${k.id_krs} — ${m ? m.nama : k.npm} (${k.status_persetujuan})` };
      });
    }
    if (colName === 'jenjang') return ['S1', 'D3', 'D4', 'S2', 'S3'].map((x) => ({ v: x, l: x }));
    if (colName === 'jenis_kelamin') return [{ v: 'L', l: 'L — Laki-laki' }, { v: 'P', l: 'P — Perempuan' }];
    if (colName === 'status' && table === 'mahasiswa') return ['Aktif', 'Cuti', 'Non-Aktif', 'Lulus', 'Drop Out'].map((x) => ({ v: x, l: x }));
    if (colName === 'jenis' && table === 'semester') return ['Ganjil', 'Genap'].map((x) => ({ v: x, l: x }));
    if (colName === 'status_aktif') return [{ v: 'Y', l: 'Y — Semester Aktif' }, { v: 'N', l: 'N — Tidak Aktif' }];
    if (colName === 'jenis_mk') return ['Wajib', 'Pilihan'].map((x) => ({ v: x, l: x }));
    if (colName === 'hari') return ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((x) => ({ v: x, l: x }));
    if (colName === 'status_persetujuan') return ['Menunggu', 'Disetujui', 'Ditolak'].map((x) => ({ v: x, l: x }));
    if (colName === 'aksi' && table === 'log_aktivitas') return ['INSERT', 'UPDATE', 'DELETE'].map((x) => ({ v: x, l: x }));
    return null;
  }

  function suggestNextPk(table) {
    const rows = db.getAll(table);
    if (table === 'jadwal_kuliah') return db.nextNumericId('jadwal_kuliah', 'id_jadwal', 5050001);
    if (table === 'detail_krs') return db.nextNumericId('detail_krs', 'id_detail_krs', 1);
    if (table === 'log_aktivitas') return db.nextNumericId('log_aktivitas', 'id_log', 1);
    if (table === 'gedung') return `GD${String(rows.length + 1).padStart(3, '0')}`;
    if (table === 'ruangan') return `R${String(rows.length + 1).padStart(4, '0')}`;
    if (table === 'kelas_perkuliahan') return `KLS${String(rows.length + 1).padStart(3, '0')}`;
    if (table === 'skala_nilai') return `SNI${String(rows.length + 1).padStart(3, '0')}`;
    return '';
  }

  function openGenericForm(table, pkVal = null) {
    const meta = SCHEMA_META[table];
    const isEdit = pkVal !== null && pkVal !== undefined && pkVal !== '';
    const existing = isEdit ? db.findByPk(table, pkVal) : {};

    const fieldsHtml = meta.columns.map((col) => {
      let val = isEdit ? existing[col.name] : '';
      if (!isEdit && col.pk) val = suggestNextPk(table);
      if (!isEdit && col.name === 'waktu_akses') val = global.SIAKAD.nowTimestamp();
      if (!isEdit && col.name === 'alamat_ip') val = getActiveActor().ip;
      if (!isEdit && col.name === 'angkatan') val = '2025';
      if (!isEdit && col.name === 'jam_mulai') val = '08:00';
      if (!isEdit && col.name === 'jam_selesai') val = '10:30';
      if (val === null || val === undefined) val = '';

      const tags = [
        col.pk ? '<span class="key-tag pk">PK</span>' : '',
        col.fk ? '<span class="key-tag fk">FK</span>' : '',
        col.uk ? '<span class="key-tag uk">UK</span>' : '',
        col.arc ? '<span class="key-tag arc">ARC</span>' : ''
      ].join('');

      const options = getSelectOptionsForField(table, col.name);
      const isFull = col.type === 'CLOB' || col.name === 'alamat' || col.name === 'nama' || col.name === 'nama_mk' || col.name === 'nama_gedung';
      const reqStar = col.nullable ? '' : ' <span style="color:var(--danger);">*</span>';

      let inputHtml = '';
      if (options) {
        inputHtml = `
          <select class="form-control" name="${col.name}" ${col.nullable ? '' : 'required'}>
            ${col.nullable ? '<option value="">— NULL (Kosong) —</option>' : '<option value="">— Pilih —</option>'}
            ${options.map((o) => `<option value="${esc(o.v)}" ${String(val) === String(o.v) ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}
          </select>
        `;
      } else if (col.type === 'DATE') {
        inputHtml = `<input type="date" class="form-control" name="${col.name}" value="${esc(val)}" ${col.nullable ? '' : 'required'} />`;
      } else if (col.type === 'CLOB') {
        inputHtml = `<textarea class="form-control" rows="2" name="${col.name}" style="font-family:var(--font-mono);font-size:12px;" placeholder='{"kolom":"nilai"}'>${esc(val)}</textarea>`;
      } else if (col.name === 'password') {
        inputHtml = `<input type="text" class="form-control" name="${col.name}" value="${esc(val)}" placeholder="${isEdit ? 'Biarkan hash saat ini atau ketik baru' : 'Ketik password (otomatis di-hash)'}" ${isEdit ? '' : 'required'} />`;
      } else if (col.numeric) {
        const step = col.type.includes(',') ? '0.01' : '1';
        inputHtml = `<input type="number" step="${step}" ${col.min !== undefined ? `min="${col.min}"` : ''} ${col.max !== undefined ? `max="${col.max}"` : ''} class="form-control" name="${col.name}" value="${esc(val)}" ${col.nullable ? '' : 'required'} />`;
      } else {
        inputHtml = `<input type="text" class="form-control" name="${col.name}" value="${esc(val)}" ${col.maxLen ? `maxlength="${col.maxLen}"` : ''} ${col.nullable ? '' : 'required'} />`;
      }

      return `
        <div class="form-group ${isFull ? 'full' : ''}">
          <label>${tags} ${esc(col.name)}${reqStar}</label>
          ${inputHtml}
          <span class="form-hint">${esc(col.type)}${col.fk ? ` → ${esc(col.fk)}` : ''}</span>
        </div>
      `;
    }).join('');

    openModal(
      `${isEdit ? 'Edit' : 'Tambah'} ${meta.title} (${table.toUpperCase()})`,
      `<form id="generic-crud-form" class="form-grid">${fieldsHtml}</form>`,
      `
        <button class="btn btn-outline" onclick="APP.closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="APP.submitGenericForm('${table}', ${isEdit ? `'${esc(pkVal)}'` : 'null'})">${isEdit ? 'Simpan Perubahan' : 'Simpan Data'}</button>
      `,
      meta.columns.length > 6
    );
  }

  function submitGenericForm(table, existingPk) {
    const form = document.getElementById('generic-crud-form');
    const fd = new FormData(form);
    const payload = {};
    for (const [k, v] of fd.entries()) {
      payload[k] = v;
    }

    // Hash plaintext password if newly typed (keep 32-hex hash as is)
    if ((table === 'dosen' || table === 'mahasiswa') && payload.password) {
      if (!/^[a-f0-9]{32}$/i.test(payload.password.trim())) {
        payload.password = pseudoHash(payload.password.trim());
      }
    }

    try {
      const actor = getActiveActor();
      if (existingPk !== null && existingPk !== undefined) {
        db.update(table, existingPk, payload, actor);
        showToast('Perubahan Disimpan', `Data ${table.toUpperCase()} (${existingPk}) berhasil diperbarui & dicatat pada LOG_AKTIVITAS.`, 'success');
      } else {
        const inserted = db.insert(table, payload, actor);
        const newPk = inserted[SCHEMA_META[table].pk];
        showToast('Data Ditambahkan', `Record baru '${newPk}' berhasil disimpan ke ${table.toUpperCase()} & dicatat pada LOG_AKTIVITAS.`, 'success');
      }
      closeModal();
      render();
    } catch (err) {
      showToast('Validasi Basis Data Menolak', err.message, 'error');
    }
  }

  // =========================================================================
  // Specialized KRS & Detail KRS Forms
  // =========================================================================
  function openKrsForm(existingId = null) {
    const isEdit = Boolean(existingId);
    const krs = isEdit ? db.findByPk('krs', existingId) : null;
    const actor = getActiveActor();
    const activeSem = db.getActiveSemester();
    const mhsList = db.getAll('mahasiswa');
    const semList = db.getAll('semester');
    const dsnList = db.getAll('dosen');

    const defaultNpm = isEdit
      ? krs.npm
      : (state.session.role === 'mahasiswa' ? actor.id : (mhsList[0] ? mhsList[0].npm : ''));
    const defaultSem = isEdit
      ? krs.id_semester
      : (activeSem ? activeSem.id_semester : (semList[0] ? semList[0].id_semester : '20261'));
    const defaultId = isEdit ? krs.id_krs : `KRS-${defaultSem}-${defaultNpm}`;

    openModal(
      isEdit ? `Edit KRS ${existingId}` : 'Ajukan Kartu Rencana Studi (KRS) Baru',
      `
        <div class="callout info">Aturan Struktural A1: Kombinasi <code>(npm, id_semester)</code> harus unik. Satu mahasiswa hanya memiliki satu lembar KRS per semester.</div>
        <form id="krs-custom-form" class="form-grid">
          <div class="form-group">
            <label><span class="key-tag pk">PK</span> id_krs *</label>
            <input type="text" class="form-control" id="krs-id-input" name="id_krs" value="${esc(defaultId)}" maxlength="20" required />
          </div>
          <div class="form-group">
            <label>tgl_pengisian *</label>
            <input type="date" class="form-control" name="tgl_pengisian" value="${esc(isEdit ? krs.tgl_pengisian : todayDate())}" required />
          </div>
          <div class="form-group">
            <label><span class="key-tag fk">FK</span><span class="key-tag uk">UK</span> Mahasiswa (npm) *</label>
            <select class="form-control" name="npm" id="krs-npm-sel" ${state.session.role === 'mahasiswa' && !isEdit ? 'disabled' : ''} onchange="APP.syncKrsIdField()">
              ${mhsList.map((m) => `<option value="${esc(m.npm)}" ${m.npm === defaultNpm ? 'selected' : ''}>${esc(m.npm)} — ${esc(m.nama)}</option>`).join('')}
            </select>
            ${state.session.role === 'mahasiswa' && !isEdit ? `<input type="hidden" name="npm" value="${esc(defaultNpm)}" />` : ''}
          </div>
          <div class="form-group">
            <label><span class="key-tag fk">FK</span><span class="key-tag uk">UK</span> Semester (id_semester) *</label>
            <select class="form-control" name="id_semester" id="krs-sem-sel" onchange="APP.syncKrsIdField()">
              ${semList.map((s) => `<option value="${esc(s.id_semester)}" ${s.id_semester === defaultSem ? 'selected' : ''}>${esc(s.id_semester)} — ${esc(s.tahun_ajaran)} (${esc(s.jenis)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>status_persetujuan *</label>
            <select class="form-control" name="status_persetujuan" ${state.session.role === 'mahasiswa' ? 'disabled' : ''}>
              ${['Menunggu', 'Disetujui', 'Ditolak'].map((st) => `<option value="${st}" ${(isEdit ? krs.status_persetujuan : 'Menunggu') === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
            ${state.session.role === 'mahasiswa' ? `<input type="hidden" name="status_persetujuan" value="${esc(isEdit ? krs.status_persetujuan : 'Menunggu')}" />` : ''}
          </div>
          <div class="form-group">
            <label><span class="key-tag fk">FK</span> Dosen Penyetuju (nidn_penyetujuan)</label>
            <select class="form-control" name="nidn_penyetujuan" ${state.session.role === 'mahasiswa' ? 'disabled' : ''}>
              <option value="">— NULL (Belum Disetujui) —</option>
              ${dsnList.map((d) => `<option value="${esc(d.nidn)}" ${isEdit && krs.nidn_penyetujuan === d.nidn ? 'selected' : ''}>${esc(d.nidn)} — ${esc(d.nama)}</option>`).join('')}
            </select>
            ${state.session.role === 'mahasiswa' && isEdit && krs.nidn_penyetujuan ? `<input type="hidden" name="nidn_penyetujuan" value="${esc(krs.nidn_penyetujuan)}" />` : ''}
          </div>
          <div class="form-group full">
            <label>tgl_persetujuan (Opsional — terisi otomatis saat Disetujui)</label>
            <input type="date" class="form-control" name="tgl_persetujuan" value="${esc(isEdit && krs.tgl_persetujuan ? krs.tgl_persetujuan : '')}" ${state.session.role === 'mahasiswa' ? 'disabled' : ''} />
            ${state.session.role === 'mahasiswa' && isEdit && krs.tgl_persetujuan ? `<input type="hidden" name="tgl_persetujuan" value="${esc(krs.tgl_persetujuan)}" />` : ''}
          </div>
        </form>
      `,
      `
        <button class="btn btn-outline" onclick="APP.closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="APP.submitKrsForm(${isEdit ? `'${esc(existingId)}'` : 'null'})">Simpan KRS</button>
      `
    );
  }

  function syncKrsIdField() {
    const idInp = document.getElementById('krs-id-input');
    const npmSel = document.getElementById('krs-npm-sel');
    const semSel = document.getElementById('krs-sem-sel');
    if (idInp && npmSel && semSel) {
      idInp.value = `KRS-${semSel.value}-${npmSel.value}`;
    }
  }

  function submitKrsForm(existingId) {
    const form = document.getElementById('krs-custom-form');
    const fd = new FormData(form);
    const payload = {};
    for (const [k, v] of fd.entries()) payload[k] = v;

    try {
      const actor = getActiveActor();
      if (existingId) {
        db.update('krs', existingId, payload, actor);
        showToast('KRS Diperbarui', `KRS ${payload.id_krs} berhasil disimpan.`, 'success');
      } else {
        const created = db.insert('krs', payload, actor);
        state.selectedKrsId = created.id_krs;
        showToast('KRS Berhasil Diajukan', `Lembar KRS ${created.id_krs} dibuat. Silakan tambahkan kelas mata kuliah.`, 'success');
      }
      closeModal();
      render();
    } catch (err) {
      showToast('Penolakan Constraint KRS', err.message, 'error');
    }
  }

  function openAddDetailKrsForm(idKrs) {
    const krs = db.findByPk('krs', idKrs);
    if (!krs) return;
    const kelasList = db.getAll('kelas_perkuliahan').filter((k) => k.id_semester === krs.id_semester);
    const allKelas = kelasList.length ? kelasList : db.getAll('kelas_perkuliahan');

    openModal(
      `Ambil Kelas untuk ${idKrs}`,
      `
        <div class="callout info">Aturan Struktural A2: Kombinasi <code>(id_krs, id_kelas)</code> bersifat unik (tidak dapat mengambil kelas yang sama dua kali dalam satu KRS).</div>
        <form id="detail-krs-form" class="form-grid">
          <input type="hidden" name="id_detail_krs" value="${db.nextNumericId('detail_krs', 'id_detail_krs', 1)}" />
          <input type="hidden" name="id_krs" value="${esc(idKrs)}" />
          <div class="form-group full">
            <label><span class="key-tag fk">FK</span><span class="key-tag uk">UK</span> Pilih Kelas Perkuliahan (id_kelas) *</label>
            <select class="form-control" name="id_kelas" required>
              ${allKelas.map((k) => {
                const mk = db.findByPk('mata_kuliah', k.kode_mk);
                const dsn = db.findByPk('dosen', k.nidn_dosen);
                const terisi = db.getAll('detail_krs').filter((d) => d.id_kelas === k.id_kelas).length;
                return `<option value="${esc(k.id_kelas)}">${esc(k.id_kelas)} — ${esc(mk ? mk.nama_mk : k.kode_mk)} (${esc(k.nama_kelas)}, ${mk ? mk.sks : 0} SKS) · ${esc(dsn ? dsn.nama : '')} [${terisi}/${k.kuota}]</option>`;
              }).join('')}
            </select>
          </div>
          <div class="form-group full">
            <label>nilai_angka (Opsional — kosongkan jika belum dinilai)</label>
            <input type="number" step="0.01" min="0" max="100" class="form-control" name="nilai_angka" placeholder="${krs.status_persetujuan === 'Disetujui' ? 'Contoh: 82.50 (otomatis terkonversi ke SKALA_NILAI)' : 'KRS belum Disetujui — mengisi nilai akan ditolak Aturan B1'}" />
            <span class="form-hint">Status KRS saat ini: <strong>${esc(krs.status_persetujuan)}</strong></span>
          </div>
        </form>
      `,
      `
        <button class="btn btn-outline" onclick="APP.closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="APP.submitDetailKrsForm()">Tambahkan ke KRS</button>
      `
    );
  }

  function submitDetailKrsForm() {
    const form = document.getElementById('detail-krs-form');
    const fd = new FormData(form);
    const payload = { id_skala: null };
    for (const [k, v] of fd.entries()) payload[k] = v;

    try {
      db.insert('detail_krs', payload, getActiveActor());
      showToast('Kelas Ditambahkan', `Kelas ${payload.id_kelas} berhasil masuk ke ${payload.id_krs}.`, 'success');
      closeModal();
      render();
    } catch (err) {
      showToast('Validasi DETAIL_KRS Menolak', err.message, 'error');
    }
  }

  // =========================================================================
  // Actions: Approve/Reject KRS, Grade Entry, Delete, Log Diff, Actor Switcher
  // =========================================================================
  function approveKrs(idKrs) {
    try {
      const krs = db.findByPk('krs', idKrs);
      const mhs = krs ? db.findByPk('mahasiswa', krs.npm) : null;
      const actor = getActiveActor();
      const approverNidn = actor.type === 'dosen' ? actor.id : (mhs ? mhs.nidn_pa : db.getAll('dosen')[0].nidn);

      db.update('krs', idKrs, {
        status_persetujuan: 'Disetujui',
        tgl_persetujuan: todayDate(),
        nidn_penyetujuan: approverNidn
      }, actor);
      showToast('KRS Disetujui', `KRS ${idKrs} telah disetujui oleh NIDN ${approverNidn}. Input nilai kini terbuka.`, 'success');
      render();
    } catch (err) {
      showToast('Gagal Menyetujui KRS', err.message, 'error');
    }
  }

  function rejectKrs(idKrs) {
    try {
      db.update('krs', idKrs, {
        status_persetujuan: 'Ditolak',
        tgl_persetujuan: null,
        nidn_penyetujuan: null
      }, getActiveActor());
      showToast('KRS Ditolak', `Status KRS ${idKrs} diubah menjadi Ditolak.`, 'warning');
      render();
    } catch (err) {
      showToast('Gagal Mengubah Status KRS', err.message, 'error');
    }
  }

  function previewGradeScale(detailId, rawVal) {
    const el = document.getElementById(`grade-preview-${detailId}`);
    if (!el) return;
    if (rawVal === '' || rawVal === null) {
      el.innerHTML = '<span class="badge badge-slate">NULL (Kosong)</span>';
      return;
    }
    try {
      const sk = db.resolveSkala(rawVal);
      el.innerHTML = `${gradeBadge(sk.nilai_huruf)} <span class="code-pill">${esc(sk.id_skala)}</span> <span style="font-size:11.5px;color:var(--ink-muted);">Bobot ${Number(sk.bobot).toFixed(2)}</span>`;
    } catch (err) {
      el.innerHTML = `<span class="badge badge-danger">Di luar rentang</span>`;
    }
  }

  function saveGrade(detailId) {
    const input = document.getElementById(`grade-input-${detailId}`);
    if (!input) return;
    const raw = input.value.trim();
    const nilai = raw === '' ? null : Number(raw);

    try {
      const updated = db.update('detail_krs', detailId, { nilai_angka: nilai }, getActiveActor());
      const sk = updated.id_skala ? db.findByPk('skala_nilai', updated.id_skala) : null;
      showToast(
        'Nilai Tersimpan & Terkonversi (Aturan B2)',
        sk
          ? `DETAIL_KRS #${detailId}: nilai ${Number(updated.nilai_angka).toFixed(2)} otomatis dikonversi ke ${sk.id_skala} (${sk.nilai_huruf} / bobot ${Number(sk.bobot).toFixed(2)}) & dicatat ke LOG_AKTIVITAS.`
          : `Nilai pada DETAIL_KRS #${detailId} dikosongkan (NULL).`,
        'success'
      );
      render();
    } catch (err) {
      showToast('Penolakan Aturan Bisnis', err.message, 'error');
    }
  }

  function clearGrade(detailId) {
    try {
      db.update('detail_krs', detailId, { nilai_angka: null, id_skala: null }, getActiveActor());
      showToast('Nilai Dikosongkan', `Nilai pada DETAIL_KRS #${detailId} direset menjadi NULL.`, 'info');
      render();
    } catch (err) {
      showToast('Gagal Mengosongkan Nilai', err.message, 'error');
    }
  }

  function deleteRecord(table, pkVal) {
    const meta = SCHEMA_META[table];
    openModal(
      `Konfirmasi Hapus ${meta.title}`,
      `
        <p style="margin-top:0;">Apakah Anda yakin ingin menghapus record <span class="code-pill">${esc(pkVal)}</span> dari tabel <strong>${table.toUpperCase()}</strong>?</p>
        <div class="callout warn" style="margin-bottom:0;">Sistem akan memeriksa integritas referensial Foreign Key (<code>ORA-02292</code>). Jika masih dirujuk tabel anak, penghapusan akan otomatis ditolak.</div>
      `,
      `
        <button class="btn btn-outline" onclick="APP.closeModal()">Batal</button>
        <button class="btn btn-danger" onclick="APP.confirmDelete('${table}', '${esc(pkVal)}')">Hapus Permanen</button>
      `
    );
  }

  function confirmDelete(table, pkVal) {
    try {
      db.remove(table, pkVal, getActiveActor());
      closeModal();
      showToast('Data Dihapus', `Record '${pkVal}' pada ${table.toUpperCase()} dihapus & dicatat di LOG_AKTIVITAS.`, 'success');
      render();
    } catch (err) {
      closeModal();
      showToast('Integritas Referensial (FK) Menolak', err.message, 'error');
    }
  }

  function openLogDiff(idLog) {
    const log = db.findByPk('log_aktivitas', idLog);
    if (!log) return;
    const pretty = (str) => {
      if (!str) return 'NULL';
      try {
        return JSON.stringify(JSON.parse(str), null, 2);
      } catch (_) {
        return str;
      }
    };
    const dsn = log.nidn_pengubah ? db.findByPk('dosen', log.nidn_pengubah) : null;
    const mhs = log.npm_pengubah ? db.findByPk('mahasiswa', log.npm_pengubah) : null;

    openModal(
      `Detail Audit CLOB / JSON — LOG #${log.id_log}`,
      `
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          ${statusBadge(log.aksi)}
          <span class="code-pill">${esc(log.tabel_target)} · ID: ${esc(log.id_record_target)}</span>
          <span class="code-pill">IP: ${esc(log.alamat_ip)}</span>
          <span class="code-pill">${esc(log.waktu_akses)}</span>
        </div>
        <div class="callout info">
          <strong>Validasi Exclusive ARC (XOR):</strong>
          ${log.nidn_pengubah
            ? `Dilakukan oleh <strong>DOSEN</strong>: ${esc(dsn ? dsn.nama : log.nidn_pengubah)} (<code>nidn_pengubah = '${esc(log.nidn_pengubah)}'</code>, <code>npm_pengubah = NULL</code>)`
            : `Dilakukan oleh <strong>MAHASISWA</strong>: ${esc(mhs ? mhs.nama : log.npm_pengubah)} (<code>npm_pengubah = '${esc(log.npm_pengubah)}'</code>, <code>nidn_pengubah = NULL</code>)`}
        </div>
        <div class="json-diff-grid">
          <div>
            <div style="font-size:11.5px;font-weight:700;color:var(--ink-secondary);margin-bottom:6px;">DATA_LAMA (CLOB / JSON)</div>
            <pre class="json-box old">${esc(pretty(log.data_lama))}</pre>
          </div>
          <div>
            <div style="font-size:11.5px;font-weight:700;color:var(--ink-secondary);margin-bottom:6px;">DATA_BARU (CLOB / JSON)</div>
            <pre class="json-box new">${esc(pretty(log.data_baru))}</pre>
          </div>
        </div>
      `,
      `<button class="btn btn-primary" onclick="APP.closeModal()">Tutup</button>`,
      true
    );
  }

  // =========================================================================
  // Interactive Business Rule Test Lab (Live Demo Showcase)
  // =========================================================================
  function runRuleTest(ruleCode) {
    try {
      if (ruleCode === 'B1') {
        const pendingDetail = db.getAll('detail_krs').find((d) => {
          const k = db.findByPk('krs', d.id_krs);
          return k && k.status_persetujuan !== 'Disetujui';
        });
        if (!pendingDetail) {
          showToast('Info Uji B1', 'Saat ini semua KRS sudah disetujui. Buat atau ubah salah satu KRS ke "Menunggu" terlebih dahulu untuk menguji B1.', 'warning');
          return;
        }
        db.update('detail_krs', pendingDetail.id_detail_krs, { nilai_angka: 85 }, getActiveActor());
      } else if (ruleCode === 'A1') {
        const existing = db.getAll('krs')[0];
        if (!existing) return;
        db.insert('krs', {
          id_krs: 'KRS-DUP-TEST',
          tgl_pengisian: todayDate(),
          status_persetujuan: 'Menunggu',
          tgl_persetujuan: null,
          nidn_penyetujuan: null,
          npm: existing.npm,
          id_semester: existing.id_semester
        }, getActiveActor());
      } else if (ruleCode === 'A3') {
        const existingGdg = db.getAll('gedung')[0];
        if (!existingGdg) return;
        db.insert('gedung', {
          id_gedung: 'GD999',
          nama_gedung: existingGdg.nama_gedung,
          jumlah_lantai: 2
        }, getActiveActor());
      } else if (ruleCode === 'ARC') {
        const dsn = db.getAll('dosen')[0];
        const mhs = db.getAll('mahasiswa')[0];
        db.insert('log_aktivitas', {
          id_log: db.nextNumericId('log_aktivitas', 'id_log', 1),
          waktu_akses: global.SIAKAD.nowTimestamp(),
          aksi: 'UPDATE',
          tabel_target: 'DETAIL_KRS',
          id_record_target: '1',
          alamat_ip: '127.0.0.1',
          data_lama: null,
          data_baru: '{"test":"arc_violation"}',
          nidn_pengubah: dsn ? dsn.nidn : '0231108402',
          npm_pengubah: mhs ? mhs.npm : '2515061076'
        }, getActiveActor());
      }
    } catch (err) {
      showToast(`Uji Aturan ${ruleCode} BERHASIL Ditegakkan!`, err.message, 'error');
    }
  }

  // =========================================================================
  // Role & Actor Switcher Modal
  // =========================================================================
  function openActorModal() {
    const dsnList = db.getAll('dosen');
    const mhsList = db.getAll('mahasiswa');
    const r = state.session.role;

    openModal(
      'Pengaturan Sesi Peran & Aktor Audit (ARC)',
      `
        <p style="margin-top:0;font-size:12.8px;color:var(--ink-secondary);">Pilih peran portal untuk mensimulasikan hak akses SIAKAD. Setiap aksi penyimpanan otomatis mencatat <code>nidn_pengubah</code> (Dosen) <strong>XOR</strong> <code>npm_pengubah</code> (Mahasiswa) di <code>LOG_AKTIVITAS</code>.</p>
        <div class="role-option-grid">
          <button type="button" class="role-option ${r === 'admin' ? 'selected' : ''}" data-role="admin" onclick="APP.pickModalRole('admin')">
            <strong>Admin / Operator</strong>
            <span>Akses penuh seluruh 14 tabel & bebas pilih aktor audit.</span>
          </button>
          <button type="button" class="role-option ${r === 'dosen' ? 'selected' : ''}" data-role="dosen" onclick="APP.pickModalRole('dosen')">
            <strong>Portal Dosen</strong>
            <span>Setujui KRS bimbingan PA & input nilai kelas yang diampu.</span>
          </button>
          <button type="button" class="role-option ${r === 'mahasiswa' ? 'selected' : ''}" data-role="mahasiswa" onclick="APP.pickModalRole('mahasiswa')">
            <strong>Portal Mahasiswa</strong>
            <span>Isi KRS semester aktif, cek jadwal, & cetak KHS pribadi.</span>
          </button>
        </div>

        <input type="hidden" id="modal-role-val" value="${esc(r)}" />
        <div class="form-grid">
          <div class="form-group full" id="modal-actor-type-wrap" style="${r === 'admin' ? '' : 'display:none;'}">
            <label>Tipe Aktor Audit ARC saat Mode Admin</label>
            <select class="form-control" id="modal-actor-type" onchange="APP.syncActorSelects()">
              <option value="dosen" ${state.session.actorType === 'dosen' ? 'selected' : ''}>Catat sebagai DOSEN (nidn_pengubah)</option>
              <option value="mahasiswa" ${state.session.actorType === 'mahasiswa' ? 'selected' : ''}>Catat sebagai MAHASISWA (npm_pengubah)</option>
            </select>
          </div>
          <div class="form-group full" id="modal-dosen-wrap">
            <label>Pilih Akun Dosen (DOSEN.nidn)</label>
            <select class="form-control" id="modal-dosen-sel">
              ${dsnList.map((d) => `<option value="${esc(d.nidn)}" ${state.session.actorId === d.nidn ? 'selected' : ''}>${esc(d.nidn)} — ${esc(d.nama)} (${esc(d.email)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group full" id="modal-mhs-wrap">
            <label>Pilih Akun Mahasiswa (MAHASISWA.npm)</label>
            <select class="form-control" id="modal-mhs-sel">
              ${mhsList.map((m) => `<option value="${esc(m.npm)}" ${state.session.actorId === m.npm ? 'selected' : ''}>${esc(m.npm)} — ${esc(m.nama)} (${esc(m.email)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group full">
            <label>Alamat IP Sesi (untuk LOG_AKTIVITAS.alamat_ip)</label>
            <input type="text" class="form-control" id="modal-ip-input" value="${esc(state.session.ip)}" />
          </div>
        </div>
      `,
      `
        <button class="btn btn-outline" onclick="APP.closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="APP.applyActorModal()">Aktifkan Sesi</button>
      `
    );
    syncActorSelects();
  }

  function pickModalRole(role) {
    document.getElementById('modal-role-val').value = role;
    document.querySelectorAll('.role-option').forEach((el) => {
      el.classList.toggle('selected', el.getAttribute('data-role') === role);
    });
    const typeWrap = document.getElementById('modal-actor-type-wrap');
    typeWrap.style.display = role === 'admin' ? '' : 'none';
    if (role === 'dosen') document.getElementById('modal-actor-type').value = 'dosen';
    if (role === 'mahasiswa') document.getElementById('modal-actor-type').value = 'mahasiswa';
    syncActorSelects();
  }

  function syncActorSelects() {
    const role = document.getElementById('modal-role-val').value;
    const actorType = role === 'admin' ? document.getElementById('modal-actor-type').value : role;
    document.getElementById('modal-dosen-wrap').style.display = actorType === 'dosen' ? '' : 'none';
    document.getElementById('modal-mhs-wrap').style.display = actorType === 'mahasiswa' ? '' : 'none';
  }

  function applyActorModal() {
    const role = document.getElementById('modal-role-val').value;
    const actorType = role === 'admin' ? document.getElementById('modal-actor-type').value : role;
    const actorId = actorType === 'dosen'
      ? document.getElementById('modal-dosen-sel').value
      : document.getElementById('modal-mhs-sel').value;
    const ip = document.getElementById('modal-ip-input').value.trim() || (actorType === 'dosen' ? '10.20.30.14' : '182.3.100.5');

    state.session = { role, actorType, actorId, ip };
    closeModal();
    const actor = getActiveActor();
    showToast('Sesi Diperbarui', `Aktif sebagai ${actor.name} (${role.toUpperCase()}). Audit ARC akan memakai ${actor.code}.`, 'success');
    render();
  }

  // =========================================================================
  // Export & Utility Actions
  // =========================================================================
  function getExportPayload(kind) {
    if (kind === 'ddl') return RAW_DDL_TEXT;
    if (kind === 'dml') return db.generateOracleDML();
    return JSON.stringify(db.data, null, 2);
  }

  function copyText(kind) {
    const text = getExportPayload(kind);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        showToast('Disalin ke Clipboard', `Kode ${kind.toUpperCase()} berhasil disalin.`, 'success');
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('Disalin ke Clipboard', `Kode ${kind.toUpperCase()} berhasil disalin.`, 'success');
    }
  }

  function downloadText(filename, kind) {
    const text = getExportPayload(kind);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Berkas Diunduh', `File ${filename} berhasil diekspor.`, 'success');
  }

  // =========================================================================
  // Public API exposed to inline handlers
  // =========================================================================
  global.APP = {
    navigate,
    closeModal,
    openActorModal,
    pickModalRole,
    syncActorSelects,
    applyActorModal,
    setSubTab(route, tab) {
      state.subTabs[route] = tab;
      render();
    },
    setSearch(key, val) {
      state.search[key] = val;
      render();
      // Keep focus in search input
      const inp = document.querySelector('.search-box input');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    },
    setFilter(key, val) {
      state.filters[key] = val;
      render();
    },
    selectKrs(idKrs) {
      state.selectedKrsId = idKrs;
      render();
    },
    openKrsDetail(idKrs) {
      state.selectedKrsId = idKrs;
      navigate('krs');
    },
    viewKhsFor(npm, idSemester) {
      state.filters.khsNpm = npm;
      if (idSemester) state.filters.khsSemester = idSemester;
      navigate('nilai', 'khs');
    },
    openGenericForm,
    submitGenericForm,
    openKrsForm,
    syncKrsIdField,
    submitKrsForm,
    openAddDetailKrsForm,
    submitDetailKrsForm,
    approveKrs,
    rejectKrs,
    previewGradeScale,
    saveGrade,
    clearGrade,
    deleteRecord,
    confirmDelete,
    openLogDiff,
    runRuleTest,
    activateSemester(idSem) {
      try {
        db.update('semester', idSem, { status_aktif: 'Y' }, getActiveActor());
        showToast('Semester Aktif Diubah', `Semester ${idSem} kini berstatus aktif (Y).`, 'success');
        render();
      } catch (err) {
        showToast('Gagal Mengaktifkan Semester', err.message, 'error');
      }
    },
    runScaleSimulator(raw) {
      const box = document.getElementById('scale-sim-result');
      if (!box) return;
      try {
        const sk = db.resolveSkala(raw);
        if (!sk) {
          box.innerHTML = '<span class="badge badge-slate">Kosong</span>';
          return;
        }
        box.innerHTML = `${gradeBadge(sk.nilai_huruf)} <span class="code-pill">${esc(sk.id_skala)}</span> <span style="font-size:12px;">Bobot ${Number(sk.bobot).toFixed(2)} (${Number(sk.nilai_minimum).toFixed(2)}–${Number(sk.nilai_maksimum).toFixed(2)})</span>`;
      } catch (err) {
        box.innerHTML = `<span class="badge badge-danger">${esc(err.message)}</span>`;
      }
    },
    zoomErd(delta) {
      state.erd.zoom = Math.max(0.5, Math.min(1.4, Number((state.erd.zoom + delta).toFixed(2))));
      const lbl = document.getElementById('erd-zoom-label');
      if (lbl) lbl.textContent = `${Math.round(state.erd.zoom * 100)}%`;
      global.SIAKAD_ERD.renderERD(
        document.getElementById('erd-canvas-wrap'),
        document.getElementById('erd-inspector'),
        state.erd
      );
    },
    resetErdZoom() {
      state.erd.zoom = 0.82;
      const lbl = document.getElementById('erd-zoom-label');
      if (lbl) lbl.textContent = '82%';
      global.SIAKAD_ERD.renderERD(
        document.getElementById('erd-canvas-wrap'),
        document.getElementById('erd-inspector'),
        state.erd
      );
    },
    copyText,
    downloadText,
    resetReportSeed() {
      db.resetToReportSeed();
      state.selectedKrsId = 'KRS-20261-2515061076';
      showToast('Data Direset', 'Database dikembalikan ke data sampel resmi Laporan Projek PDF Kelompok 3.', 'info');
      render();
    },
    loadExtendedDemo() {
      db.loadExtendedDemo();
      showToast('Data Simulasi Dimuat', 'Seluruh 5 anggota Kelompok 3 PSTI C, mata kuliah, kelas, & KRS tambahan telah dimuat.', 'success');
      render();
    }
  };

  // =========================================================================
  // Bootstrap on DOMContentLoaded
  // =========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    // Inject Unila SVG crest
    const crestHost = document.getElementById('brand-crest');
    if (crestHost) crestHost.innerHTML = unilaCrestSVG(40);

    // Bind sidebar navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate(btn.getAttribute('data-route'));
      });
    });

    // Mobile sidebar toggle
    const menuBtn = document.getElementById('mobile-menu-btn');
    const sidebar = document.getElementById('sidebar');
    const sbBackdrop = document.getElementById('sidebar-backdrop');
    if (menuBtn) {
      menuBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        sbBackdrop.classList.toggle('open');
      });
    }
    if (sbBackdrop) {
      sbBackdrop.addEventListener('click', () => {
        sidebar.classList.remove('open');
        sbBackdrop.classList.remove('open');
      });
    }

    // Close modal on backdrop click or Escape
    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    render();
  });
})(window);
