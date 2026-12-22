/**
 * SIAKAD Universitas Lampung — Engine Basis Data Relasional (14 Tabel)
 * Berdasarkan Laporan Projek Sistem Basis Data Kelompok 3 PSTI C (2026)
 * & Skema Oracle Database 12c (Revisi_Final.ddl)
 */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'siakad_unila_kel3_db_v1';

  const TEAM_INFO = {
    projectTitle: 'Sistem Informasi Akademik (SIAKAD)',
    institution: 'Universitas Lampung',
    faculty: 'Fakultas Teknik',
    department: 'Jurusan Teknik Elektro',
    program: 'Program Studi Teknik Informatika',
    group: 'Kelompok 3 PSTI C',
    year: '2026',
    members: [
      { no: 1, nama: 'Muhammad Davie Mardaprilo', npm: '2515061021' },
      { no: 2, nama: 'Shinta Olivia', npm: '2515061024' },
      { no: 3, nama: 'Abdul Hakim Arrauf', npm: '2515061043' },
      { no: 4, nama: 'Mahardika Putra Abelva', npm: '2515061076' },
      { no: 5, nama: 'Ibrahim Akbar Febrian', npm: '2515061109' }
    ]
  };

  const BUSINESS_RULES = {
    structural: [
      {
        code: 'A1',
        constraint: 'KRS_NPM_SMR_UN',
        table: 'krs',
        title: 'Unique Constraint KRS (npm, id_semester)',
        desc: 'Setiap mahasiswa hanya boleh memiliki satu lembar KRS pada setiap periode semester.'
      },
      {
        code: 'A2',
        constraint: 'DETAIL_KRS_KELAS_UK',
        table: 'detail_krs',
        title: 'Unique Constraint Detail KRS (id_krs, id_kelas)',
        desc: 'Satu lembar KRS tidak boleh mengambil kelas perkuliahan yang sama lebih dari satu kali.'
      },
      {
        code: 'A3',
        constraint: 'GEDUNG_NAMA_GEDUNG_UN',
        table: 'gedung',
        title: 'Unique Constraint Gedung (nama_gedung)',
        desc: 'Nama setiap gedung di lingkungan kampus harus unik dan tidak boleh duplikat.'
      },
      {
        code: 'A4',
        constraint: 'SKALA_NILAI_UN',
        table: 'skala_nilai',
        title: 'Unique Constraint Skala Nilai (nilai_huruf & nilai_minimum)',
        desc: 'Setiap huruf mutu dan batas nilai minimum pada tabel referensi SKALA_NILAI masing-masing bersifat unik.'
      }
    ],
    procedural: [
      {
        code: 'B1',
        title: 'Larangan Input Nilai Sebelum Persetujuan KRS',
        desc: 'KRS yang belum berstatus "Disetujui" (misalnya "Menunggu" atau "Ditolak") tidak diperbolehkan diinputkan nilai_angka pada tabel DETAIL_KRS.'
      },
      {
        code: 'B2',
        title: 'Konversi Otomatis Nilai Angka ke Skala Nilai',
        desc: 'Setiap kali nilai_angka diisi atau diubah pada DETAIL_KRS, sistem/trigger secara otomatis menentukan id_skala, nilai_huruf, dan bobot berdasarkan rentang tabel SKALA_NILAI.'
      }
    ],
    assumptions: [
      {
        code: 'AS1',
        title: 'Dosen Pengampu Kelas Perkuliahan',
        desc: 'Setiap kelas perkuliahan diasumsikan diampu oleh 1 Dosen Utama (Penanggung Jawab Mata Kuliah) melalui FK nidn_dosen.'
      },
      {
        code: 'AS2',
        title: 'Fleksibilitas Log Aktivitas (CLOB / JSON) & Exclusive ARC',
        desc: 'Kolom data_lama dan data_baru menyimpan riwayat perubahan dalam format JSON (CLOB). Setiap record LOG_AKTIVITAS wajib dilakukan oleh tepat satu DOSEN (nidn_pengubah) ATAU satu MAHASISWA (npm_pengubah), tidak keduanya (XOR / ARC).'
      }
    ]
  };

  const SCHEMA_META = {
    fakultas: {
      name: 'fakultas',
      alias: 'FKS',
      title: 'Fakultas',
      group: 'Master Kelembagaan',
      pk: 'id_fakultas',
      description: 'Mengelompokkan dan mengelola unit kelembagaan fakultas yang membawahi berbagai program studi di kampus.',
      columns: [
        { name: 'id_fakultas', type: 'VARCHAR2(2)', maxLen: 2, pk: true, nullable: false },
        { name: 'nama_fakultas', type: 'VARCHAR2(100)', maxLen: 100, nullable: false }
      ],
      uniques: [],
      fks: []
    },
    program_studi: {
      name: 'program_studi',
      alias: 'PSI',
      title: 'Program Studi',
      group: 'Master Kelembagaan',
      pk: 'id_prodi',
      description: 'Mengelola data jurusan atau program studi yang menyelenggarakan kegiatan pendidikan dan kurikulum akademik.',
      columns: [
        { name: 'id_prodi', type: 'VARCHAR2(3)', maxLen: 3, pk: true, nullable: false },
        { name: 'nama_prodi', type: 'VARCHAR2(100)', maxLen: 100, nullable: false },
        { name: 'jenjang', type: 'VARCHAR2(10)', maxLen: 10, nullable: false },
        { name: 'id_fakultas', type: 'VARCHAR2(2)', maxLen: 2, fk: 'fakultas.id_fakultas', nullable: false }
      ],
      uniques: [],
      fks: [
        { name: 'program_studi_fakultas_fk', column: 'id_fakultas', refTable: 'fakultas', refColumn: 'id_fakultas' }
      ]
    },
    dosen: {
      name: 'dosen',
      alias: 'DSN',
      title: 'Dosen',
      group: 'Sivitas Akademika',
      pk: 'nidn',
      description: 'Mengelola data pengajar yang bertanggung jawab dalam perkuliahan, penilaian, dan bimbingan akademik (PA).',
      columns: [
        { name: 'nidn', type: 'VARCHAR2(10)', maxLen: 10, pk: true, nullable: false },
        { name: 'nama', type: 'VARCHAR2(100)', maxLen: 100, nullable: false },
        { name: 'email', type: 'VARCHAR2(100)', maxLen: 100, uk: true, nullable: false },
        { name: 'password', type: 'VARCHAR2(255)', maxLen: 255, nullable: false },
        { name: 'no_hp', type: 'VARCHAR2(15)', maxLen: 15, nullable: true },
        { name: 'id_prodi', type: 'VARCHAR2(3)', maxLen: 3, fk: 'program_studi.id_prodi', nullable: false }
      ],
      uniques: [
        { name: 'dosen_email_un', columns: ['email'] }
      ],
      fks: [
        { name: 'dosen_program_studi_fk', column: 'id_prodi', refTable: 'program_studi', refColumn: 'id_prodi' }
      ]
    },
    mahasiswa: {
      name: 'mahasiswa',
      alias: 'MHA',
      title: 'Mahasiswa',
      group: 'Sivitas Akademika',
      pk: 'npm',
      description: 'Mengelola data peserta didik beserta status keaktifannya (Aktif, Cuti, Non-Aktif, Lulus, Drop Out) dan Dosen PA.',
      columns: [
        { name: 'npm', type: 'VARCHAR2(10)', maxLen: 10, pk: true, nullable: false },
        { name: 'nama', type: 'VARCHAR2(100)', maxLen: 100, nullable: false },
        { name: 'email', type: 'VARCHAR2(100)', maxLen: 100, uk: true, nullable: false },
        { name: 'password', type: 'VARCHAR2(255)', maxLen: 255, nullable: false },
        { name: 'jenis_kelamin', type: 'CHAR(1)', maxLen: 1, nullable: false },
        { name: 'tgl_lahir', type: 'DATE', nullable: false },
        { name: 'angkatan', type: 'VARCHAR2(4)', maxLen: 4, nullable: false },
        { name: 'status', type: 'VARCHAR2(20)', maxLen: 20, nullable: false },
        { name: 'alamat', type: 'VARCHAR2(100)', maxLen: 100, nullable: true },
        { name: 'id_prodi', type: 'VARCHAR2(3)', maxLen: 3, fk: 'program_studi.id_prodi', nullable: false },
        { name: 'nidn_pa', type: 'VARCHAR2(10)', maxLen: 10, fk: 'dosen.nidn', nullable: false }
      ],
      uniques: [
        { name: 'mahasiswa_email_un', columns: ['email'] }
      ],
      fks: [
        { name: 'mahasiswa_program_studi_fk', column: 'id_prodi', refTable: 'program_studi', refColumn: 'id_prodi' },
        { name: 'mahasiswa_dosen_fk', column: 'nidn_pa', refTable: 'dosen', refColumn: 'nidn' }
      ]
    },
    gedung: {
      name: 'gedung',
      alias: 'GDG',
      title: 'Gedung',
      group: 'Fasilitas Kampus',
      pk: 'id_gedung',
      description: 'Mendata dan mengelompokkan fasilitas ruang kelas atau laboratorium berdasarkan lokasi bangunan fisiknya.',
      columns: [
        { name: 'id_gedung', type: 'VARCHAR2(5)', maxLen: 5, pk: true, nullable: false },
        { name: 'nama_gedung', type: 'VARCHAR2(100)', maxLen: 100, uk: true, nullable: false },
        { name: 'jumlah_lantai', type: 'NUMBER(1)', numeric: true, min: 1, max: 9, nullable: false }
      ],
      uniques: [
        { name: 'gedung_nama_gedung_un', columns: ['nama_gedung'] }
      ],
      fks: []
    },
    ruangan: {
      name: 'ruangan',
      alias: 'RAN',
      title: 'Ruangan',
      group: 'Fasilitas Kampus',
      pk: 'id_ruangan',
      description: 'Mengelola data kelas, laboratorium, atau ruang pertemuan beserta gedung tempat ruangan berada.',
      columns: [
        { name: 'id_ruangan', type: 'VARCHAR2(5)', maxLen: 5, pk: true, nullable: false },
        { name: 'nama_ruangan', type: 'VARCHAR2(100)', maxLen: 100, nullable: false },
        { name: 'kapasitas', type: 'NUMBER(3)', numeric: true, min: 1, max: 999, nullable: false },
        { name: 'id_gedung', type: 'VARCHAR2(5)', maxLen: 5, fk: 'gedung.id_gedung', nullable: false }
      ],
      uniques: [],
      fks: [
        { name: 'ruangan_gedung_fk', column: 'id_gedung', refTable: 'gedung', refColumn: 'id_gedung' }
      ]
    },
    semester: {
      name: 'semester',
      alias: 'SMR',
      title: 'Semester',
      group: 'Kurikulum & Perkuliahan',
      pk: 'id_semester',
      description: 'Mengatur periode waktu operasional akademik dan menandai status keaktifan tahun ajaran berjalan.',
      columns: [
        { name: 'id_semester', type: 'VARCHAR2(5)', maxLen: 5, pk: true, nullable: false },
        { name: 'tahun_ajaran', type: 'VARCHAR2(9)', maxLen: 9, nullable: false },
        { name: 'jenis', type: 'VARCHAR2(6)', maxLen: 6, nullable: false },
        { name: 'tgl_mulai', type: 'DATE', nullable: false },
        { name: 'tgl_selesai', type: 'DATE', nullable: false },
        { name: 'status_aktif', type: 'CHAR(1)', maxLen: 1, nullable: false }
      ],
      uniques: [],
      fks: []
    },
    mata_kuliah: {
      name: 'mata_kuliah',
      alias: 'MKH',
      title: 'Mata Kuliah',
      group: 'Kurikulum & Perkuliahan',
      pk: 'kode_mk',
      description: 'Mengelola daftar mata kuliah beserta beban SKS dan posisi semester paket yang ditawarkan program studi.',
      columns: [
        { name: 'kode_mk', type: 'VARCHAR2(9)', maxLen: 9, pk: true, nullable: false },
        { name: 'nama_mk', type: 'VARCHAR2(100)', maxLen: 100, nullable: false },
        { name: 'sks', type: 'NUMBER(1)', numeric: true, min: 1, max: 9, nullable: false },
        { name: 'jenis_mk', type: 'VARCHAR2(10)', maxLen: 10, nullable: false },
        { name: 'semester_paket', type: 'NUMBER(1)', numeric: true, min: 1, max: 8, nullable: false },
        { name: 'id_prodi', type: 'VARCHAR2(3)', maxLen: 3, fk: 'program_studi.id_prodi', nullable: false }
      ],
      uniques: [],
      fks: [
        { name: 'mata_kuliah_program_studi_fk', column: 'id_prodi', refTable: 'program_studi', refColumn: 'id_prodi' }
      ]
    },
    kelas_perkuliahan: {
      name: 'kelas_perkuliahan',
      alias: 'KPN',
      title: 'Kelas Perkuliahan',
      group: 'Kurikulum & Perkuliahan',
      pk: 'id_kelas',
      description: 'Mengelola pembukaan rombel (rombongan belajar) mata kuliah pada semester aktif dengan 1 Dosen Utama.',
      columns: [
        { name: 'id_kelas', type: 'VARCHAR2(6)', maxLen: 6, pk: true, nullable: false },
        { name: 'nama_kelas', type: 'VARCHAR2(10)', maxLen: 10, nullable: false },
        { name: 'kuota', type: 'NUMBER(3)', numeric: true, min: 1, max: 999, nullable: false },
        { name: 'kode_mk', type: 'VARCHAR2(9)', maxLen: 9, fk: 'mata_kuliah.kode_mk', nullable: false },
        { name: 'id_semester', type: 'VARCHAR2(5)', maxLen: 5, fk: 'semester.id_semester', nullable: false },
        { name: 'nidn_dosen', type: 'VARCHAR2(10)', maxLen: 10, fk: 'dosen.nidn', nullable: false }
      ],
      uniques: [],
      fks: [
        { name: 'kelas_mk_fk', column: 'kode_mk', refTable: 'mata_kuliah', refColumn: 'kode_mk' },
        { name: 'kelas_perkuliahan_semester_fk', column: 'id_semester', refTable: 'semester', refColumn: 'id_semester' },
        { name: 'kelas_perkuliahan_dosen_fk', column: 'nidn_dosen', refTable: 'dosen', refColumn: 'nidn' }
      ]
    },
    jadwal_kuliah: {
      name: 'jadwal_kuliah',
      alias: 'JKH',
      title: 'Jadwal Kuliah',
      group: 'Kurikulum & Perkuliahan',
      pk: 'id_jadwal',
      description: 'Mengatur alokasi waktu perkuliahan, penentuan hari, jam mulai/selesai, dan pemakaian ruangan tiap kelas.',
      columns: [
        { name: 'id_jadwal', type: 'NUMBER(7)', numeric: true, pk: true, nullable: false },
        { name: 'hari', type: 'VARCHAR2(10)', maxLen: 10, nullable: false },
        { name: 'jam_mulai', type: 'VARCHAR2(5)', maxLen: 5, nullable: false },
        { name: 'jam_selesai', type: 'VARCHAR2(5)', maxLen: 5, nullable: false },
        { name: 'id_kelas', type: 'VARCHAR2(6)', maxLen: 6, fk: 'kelas_perkuliahan.id_kelas', nullable: false },
        { name: 'id_ruangan', type: 'VARCHAR2(5)', maxLen: 5, fk: 'ruangan.id_ruangan', nullable: false }
      ],
      uniques: [],
      fks: [
        { name: 'jadwal_kuliah_kelas_fk', column: 'id_kelas', refTable: 'kelas_perkuliahan', refColumn: 'id_kelas' },
        { name: 'jadwal_kuliah_ruangan_fk', column: 'id_ruangan', refTable: 'ruangan', refColumn: 'id_ruangan' }
      ]
    },
    krs: {
      name: 'krs',
      alias: 'KRS',
      title: 'KRS (Kartu Rencana Studi)',
      group: 'Akademik & Penilaian',
      pk: 'id_krs',
      description: 'Mencatat pengajuan lembar rencana studi semesteran mahasiswa beserta status persetujuan oleh Dosen PA.',
      columns: [
        { name: 'id_krs', type: 'VARCHAR2(20)', maxLen: 20, pk: true, nullable: false },
        { name: 'tgl_pengisian', type: 'DATE', nullable: false },
        { name: 'status_persetujuan', type: 'VARCHAR2(10)', maxLen: 10, nullable: false },
        { name: 'tgl_persetujuan', type: 'DATE', nullable: true },
        { name: 'nidn_penyetujuan', type: 'VARCHAR2(10)', maxLen: 10, fk: 'dosen.nidn', nullable: true },
        { name: 'npm', type: 'VARCHAR2(10)', maxLen: 10, fk: 'mahasiswa.npm', uk: true, nullable: false },
        { name: 'id_semester', type: 'VARCHAR2(5)', maxLen: 5, fk: 'semester.id_semester', uk: true, nullable: false }
      ],
      uniques: [
        { name: 'krs_npm_smr_un', columns: ['npm', 'id_semester'] }
      ],
      fks: [
        { name: 'krs_dosen_fk', column: 'nidn_penyetujuan', refTable: 'dosen', refColumn: 'nidn' },
        { name: 'krs_mahasiswa_fk', column: 'npm', refTable: 'mahasiswa', refColumn: 'npm' },
        { name: 'krs_semester_fk', column: 'id_semester', refTable: 'semester', refColumn: 'id_semester' }
      ]
    },
    detail_krs: {
      name: 'detail_krs',
      alias: 'DKS',
      title: 'Detail KRS',
      group: 'Akademik & Penilaian',
      pk: 'id_detail_krs',
      description: 'Menyimpan rincian kelas perkuliahan yang diambil dalam KRS beserta luaran nilai akhir/KHS (terkonversi via SKALA_NILAI).',
      columns: [
        { name: 'id_detail_krs', type: 'NUMBER(10)', numeric: true, pk: true, nullable: false },
        { name: 'nilai_angka', type: 'NUMBER(5,2)', numeric: true, min: 0, max: 100, nullable: true },
        { name: 'id_krs', type: 'VARCHAR2(20)', maxLen: 20, fk: 'krs.id_krs', uk: true, nullable: false },
        { name: 'id_kelas', type: 'VARCHAR2(6)', maxLen: 6, fk: 'kelas_perkuliahan.id_kelas', uk: true, nullable: false },
        { name: 'id_skala', type: 'VARCHAR2(6)', maxLen: 6, fk: 'skala_nilai.id_skala', nullable: true }
      ],
      uniques: [
        { name: 'detail_krs_kelas_uk', columns: ['id_krs', 'id_kelas'] }
      ],
      fks: [
        { name: 'detail_krs_krs_fk', column: 'id_krs', refTable: 'krs', refColumn: 'id_krs' },
        { name: 'detail_krs_kelas_fk', column: 'id_kelas', refTable: 'kelas_perkuliahan', refColumn: 'id_kelas' },
        { name: 'detail_krs_skala_nilai_fk', column: 'id_skala', refTable: 'skala_nilai', refColumn: 'id_skala' }
      ]
    },
    skala_nilai: {
      name: 'skala_nilai',
      alias: 'SNI',
      title: 'Skala Nilai',
      group: 'Akademik & Penilaian',
      pk: 'id_skala',
      description: 'Tabel referensi utama untuk mengonversi rentang nilai angka mahasiswa secara otomatis menjadi huruf mutu & bobot.',
      columns: [
        { name: 'id_skala', type: 'VARCHAR2(6)', maxLen: 6, pk: true, nullable: false },
        { name: 'nilai_huruf', type: 'VARCHAR2(2)', maxLen: 2, uk: true, nullable: false },
        { name: 'bobot', type: 'NUMBER(3,2)', numeric: true, min: 0, max: 4, nullable: false },
        { name: 'nilai_minimum', type: 'NUMBER(5,2)', numeric: true, min: 0, max: 100, uk: true, nullable: false },
        { name: 'nilai_maksimum', type: 'NUMBER(5,2)', numeric: true, min: 0, max: 100, nullable: false }
      ],
      uniques: [
        { name: 'skala_nilai_nilai_huruf_un', columns: ['nilai_huruf'] },
        { name: 'skala_nilai_nilai_minimum_un', columns: ['nilai_minimum'] }
      ],
      fks: []
    },
    log_aktivitas: {
      name: 'log_aktivitas',
      alias: 'LAS',
      title: 'Log Aktivitas',
      group: 'Audit & Journaling',
      pk: 'id_log',
      description: 'Catatan rekam jejak (audit trail / journaling) dengan format CLOB/JSON dan relasi Exclusive ARC (Dosen XOR Mahasiswa).',
      columns: [
        { name: 'id_log', type: 'NUMBER(10)', numeric: true, pk: true, nullable: false },
        { name: 'waktu_akses', type: 'TIMESTAMP', nullable: false },
        { name: 'aksi', type: 'VARCHAR2(15)', maxLen: 15, nullable: false },
        { name: 'tabel_target', type: 'VARCHAR2(30)', maxLen: 30, nullable: false },
        { name: 'id_record_target', type: 'VARCHAR2(20)', maxLen: 20, nullable: false },
        { name: 'alamat_ip', type: 'VARCHAR2(45)', maxLen: 45, nullable: false },
        { name: 'data_lama', type: 'CLOB', nullable: true },
        { name: 'data_baru', type: 'CLOB', nullable: true },
        { name: 'nidn_pengubah', type: 'VARCHAR2(10)', maxLen: 10, fk: 'dosen.nidn', arc: true, nullable: true },
        { name: 'npm_pengubah', type: 'VARCHAR2(10)', maxLen: 10, fk: 'mahasiswa.npm', arc: true, nullable: true }
      ],
      uniques: [],
      fks: [
        { name: 'log_aktivitas_dosen_fk', column: 'nidn_pengubah', refTable: 'dosen', refColumn: 'nidn' },
        { name: 'log_aktivitas_mahasiswa_fk', column: 'npm_pengubah', refTable: 'mahasiswa', refColumn: 'npm' }
      ]
    }
  };

  const RELATIONS_META = [
    { no: 1, from: 'fakultas', to: 'program_studi', card: '1:N', label: 'menaungi', fk: 'id_fakultas', arc: false },
    { no: 2, from: 'program_studi', to: 'dosen', card: '1:N', label: 'memiliki', fk: 'id_prodi', arc: false },
    { no: 3, from: 'program_studi', to: 'mahasiswa', card: '1:N', label: 'memiliki', fk: 'id_prodi', arc: false },
    { no: 4, from: 'program_studi', to: 'mata_kuliah', card: '1:N', label: 'menyelenggarakan', fk: 'id_prodi', arc: false },
    { no: 5, from: 'gedung', to: 'ruangan', card: '1:N', label: 'menaungi', fk: 'id_gedung', arc: false },
    { no: 6, from: 'dosen', to: 'mahasiswa', card: '1:N', label: 'membimbing (PA)', fk: 'nidn_pa', arc: false },
    { no: 7, from: 'mata_kuliah', to: 'kelas_perkuliahan', card: '1:N', label: 'dibuka dalam', fk: 'kode_mk', arc: false },
    { no: 8, from: 'semester', to: 'kelas_perkuliahan', card: '1:N', label: 'memiliki', fk: 'id_semester', arc: false },
    { no: 9, from: 'dosen', to: 'kelas_perkuliahan', card: '1:N', label: 'mengampu', fk: 'nidn_dosen', arc: false },
    { no: 10, from: 'kelas_perkuliahan', to: 'jadwal_kuliah', card: '1:N', label: 'memiliki', fk: 'id_kelas', arc: false },
    { no: 11, from: 'ruangan', to: 'jadwal_kuliah', card: '1:N', label: 'digunakan oleh', fk: 'id_ruangan', arc: false },
    { no: 12, from: 'mahasiswa', to: 'krs', card: '1:N', label: 'mengajukan', fk: 'npm', arc: false },
    { no: 13, from: 'semester', to: 'krs', card: '1:N', label: 'memuat', fk: 'id_semester', arc: false },
    { no: 14, from: 'dosen', to: 'krs', card: '1:N (opt)', label: 'menyetujui', fk: 'nidn_penyetujuan', arc: false },
    { no: 15, from: 'krs', to: 'detail_krs', card: '1:N', label: 'memiliki', fk: 'id_krs', arc: false },
    { no: 16, from: 'skala_nilai', to: 'detail_krs', card: '1:N (opt)', label: 'acuan konversi', fk: 'id_skala', arc: false },
    { no: 17, from: 'kelas_perkuliahan', to: 'detail_krs', card: '1:N', label: 'dipilih dalam', fk: 'id_kelas', arc: false },
    { no: 18, from: 'dosen', to: 'log_aktivitas', card: '1:N (ARC)', label: 'melakukan (XOR)', fk: 'nidn_pengubah', arc: true },
    { no: 19, from: 'mahasiswa', to: 'log_aktivitas', card: '1:N (ARC)', label: 'melakukan (XOR)', fk: 'npm_pengubah', arc: true }
  ];

  const TOPOLOGICAL_ORDER = [
    'fakultas',
    'program_studi',
    'gedung',
    'ruangan',
    'semester',
    'skala_nilai',
    'dosen',
    'mahasiswa',
    'mata_kuliah',
    'kelas_perkuliahan',
    'jadwal_kuliah',
    'krs',
    'detail_krs',
    'log_aktivitas'
  ];

  // Exact sample data from Laporan Projek SBD Kelompok 3 PSTI C (pages 17–25)
  // Plus standard UNILA grade scale C+..E (SNI004..SNI007) so all scores 0..100 auto-convert seamlessly
  function getReportSeedData() {
    return {
      fakultas: [
        { id_fakultas: '15', nama_fakultas: 'Fakultas Teknik' },
        { id_fakultas: '12', nama_fakultas: 'Fakultas Hukum' },
        { id_fakultas: '17', nama_fakultas: 'Fakultas MIPA' }
      ],
      program_studi: [
        { id_prodi: '061', nama_prodi: 'Teknik Informatika', jenjang: 'S1', id_fakultas: '15' },
        { id_prodi: '031', nama_prodi: 'Teknik Elektro', jenjang: 'S1', id_fakultas: '15' },
        { id_prodi: '052', nama_prodi: 'Sistem Informasi', jenjang: 'S1', id_fakultas: '17' }
      ],
      dosen: [
        {
          nidn: '0231108402',
          nama: 'Puput Budi Wintoro, S.Kom, M.T.I',
          email: 'puputbw@gmail.com',
          password: 'ffee40e9754640ef3c6acbc054122c8a',
          no_hp: '081279891857',
          id_prodi: '061'
        },
        {
          nidn: '0012117103',
          nama: 'Mona Arif Muda Batubara, S.T., M.T.',
          email: 'monaarifmb@gmail.com',
          password: '1a444d6c4c12f3435da9ea5ee0745020',
          no_hp: '081282260113',
          id_prodi: '061'
        },
        {
          nidn: '0012078302',
          nama: 'Ir. Gigih Forda Nama, S.T., M.T.I., IPM',
          email: 'gigihfd@gmail.com',
          password: '65d730b5464e67b45a6843dab4af8f20',
          no_hp: '085289774152',
          id_prodi: '061'
        }
      ],
      mahasiswa: [
        {
          npm: '2515061076',
          nama: 'Mahardika Putra Abelva',
          email: 'dikaabelva@gmail.com',
          password: 'e55faa7c8e108723e72e2c2202ec078a',
          jenis_kelamin: 'L',
          tgl_lahir: '2006-05-03',
          angkatan: '2025',
          status: 'Aktif',
          alamat: 'Bataranila',
          id_prodi: '061',
          nidn_pa: '0012117103'
        },
        {
          npm: '2515061116',
          nama: 'Febriyani Silvana Tinambunan',
          email: 'febriyanist@gmail.com',
          password: '1ce846ac6150cf03d60f2ad365f63236',
          jenis_kelamin: 'P',
          tgl_lahir: '2007-02-22',
          angkatan: '2025',
          status: 'Aktif',
          alamat: 'Gedong Meneng',
          id_prodi: '061',
          nidn_pa: '0012117103'
        },
        {
          npm: '2515061059',
          nama: 'Prya Mitra',
          email: 'pryamitra@gmail.com',
          password: '2fa7f043ce0e4de99362325ffe4b9aa3',
          jenis_kelamin: 'L',
          tgl_lahir: '2007-01-13',
          angkatan: '2025',
          status: 'Aktif',
          alamat: 'Batic',
          id_prodi: '061',
          nidn_pa: '0012078302'
        }
      ],
      gedung: [
        { id_gedung: 'GD001', nama_gedung: 'Gedung H', jumlah_lantai: 3 },
        { id_gedung: 'GD002', nama_gedung: 'Gedung Laboratorium Teknik Elektro', jumlah_lantai: 3 },
        { id_gedung: 'GD003', nama_gedung: 'Gedung UPT TIK', jumlah_lantai: 3 }
      ],
      ruangan: [
        { id_ruangan: 'R0001', nama_ruangan: 'Ruang H5', kapasitas: 150, id_gedung: 'GD001' },
        { id_ruangan: 'R0002', nama_ruangan: 'Ruang H18', kapasitas: 40, id_gedung: 'GD001' },
        { id_ruangan: 'R0003', nama_ruangan: 'Lab Komputer', kapasitas: 30, id_gedung: 'GD002' }
      ],
      semester: [
        { id_semester: '20251', tahun_ajaran: '2025/2026', jenis: 'Ganjil', tgl_mulai: '2025-08-11', tgl_selesai: '2026-01-31', status_aktif: 'N' },
        { id_semester: '20252', tahun_ajaran: '2025/2026', jenis: 'Genap', tgl_mulai: '2026-02-09', tgl_selesai: '2026-07-31', status_aktif: 'N' },
        { id_semester: '20261', tahun_ajaran: '2026/2027', jenis: 'Ganjil', tgl_mulai: '2026-08-10', tgl_selesai: '2027-01-31', status_aktif: 'Y' }
      ],
      mata_kuliah: [
        { kode_mk: 'INF625204', nama_mk: 'Sistem Basis Data', sks: 3, jenis_mk: 'Wajib', semester_paket: 3, id_prodi: '061' },
        { kode_mk: 'INF625107', nama_mk: 'Teknik Digital', sks: 2, jenis_mk: 'Wajib', semester_paket: 1, id_prodi: '061' },
        { kode_mk: 'INF625110', nama_mk: 'Struktur Data', sks: 3, jenis_mk: 'Wajib', semester_paket: 2, id_prodi: '061' }
      ],
      kelas_perkuliahan: [
        { id_kelas: 'KLS001', nama_kelas: 'TI-C', kuota: 40, kode_mk: 'INF625204', id_semester: '20261', nidn_dosen: '0231108402' },
        { id_kelas: 'KLS002', nama_kelas: 'TI-A', kuota: 40, kode_mk: 'INF625107', id_semester: '20261', nidn_dosen: '0012117103' },
        { id_kelas: 'KLS003', nama_kelas: 'TI-B', kuota: 40, kode_mk: 'INF625110', id_semester: '20261', nidn_dosen: '0012078302' }
      ],
      jadwal_kuliah: [
        { id_jadwal: 5045397, hari: 'Senin', jam_mulai: '08:00', jam_selesai: '10:30', id_kelas: 'KLS001', id_ruangan: 'R0002' },
        { id_jadwal: 5027077, hari: 'Selasa', jam_mulai: '10:00', jam_selesai: '11:40', id_kelas: 'KLS002', id_ruangan: 'R0001' },
        { id_jadwal: 5031776, hari: 'Rabu', jam_mulai: '13:00', jam_selesai: '15:30', id_kelas: 'KLS003', id_ruangan: 'R0002' }
      ],
      krs: [
        {
          id_krs: 'KRS-20261-2515061076',
          tgl_pengisian: '2026-08-10',
          status_persetujuan: 'Disetujui',
          tgl_persetujuan: '2026-08-12',
          nidn_penyetujuan: '0012117103',
          npm: '2515061076',
          id_semester: '20261'
        },
        {
          id_krs: 'KRS-20261-2515061116',
          tgl_pengisian: '2026-09-11',
          status_persetujuan: 'Menunggu',
          tgl_persetujuan: null,
          nidn_penyetujuan: null,
          npm: '2515061116',
          id_semester: '20261'
        },
        {
          id_krs: 'KRS-20261-2515061059',
          tgl_pengisian: '2026-08-06',
          status_persetujuan: 'Disetujui',
          tgl_persetujuan: '2026-08-08',
          nidn_penyetujuan: '0012078302',
          npm: '2515061059',
          id_semester: '20261'
        }
      ],
      detail_krs: [
        { id_detail_krs: 1, nilai_angka: 79.00, id_krs: 'KRS-20261-2515061076', id_kelas: 'KLS001', id_skala: 'SNI001' },
        { id_detail_krs: 2, nilai_angka: null, id_krs: 'KRS-20261-2515061116', id_kelas: 'KLS003', id_skala: null },
        { id_detail_krs: 3, nilai_angka: 76.00, id_krs: 'KRS-20261-2515061059', id_kelas: 'KLS001', id_skala: 'SNI001' }
      ],
      skala_nilai: [
        { id_skala: 'SNI001', nilai_huruf: 'A', bobot: 4.00, nilai_minimum: 76.00, nilai_maksimum: 100.00 },
        { id_skala: 'SNI002', nilai_huruf: 'B+', bobot: 3.50, nilai_minimum: 71.00, nilai_maksimum: 75.99 },
        { id_skala: 'SNI003', nilai_huruf: 'B', bobot: 3.00, nilai_minimum: 66.00, nilai_maksimum: 70.99 },
        { id_skala: 'SNI004', nilai_huruf: 'C+', bobot: 2.50, nilai_minimum: 61.00, nilai_maksimum: 65.99 },
        { id_skala: 'SNI005', nilai_huruf: 'C', bobot: 2.00, nilai_minimum: 56.00, nilai_maksimum: 60.99 },
        { id_skala: 'SNI006', nilai_huruf: 'D', bobot: 1.00, nilai_minimum: 50.00, nilai_maksimum: 55.99 },
        { id_skala: 'SNI007', nilai_huruf: 'E', bobot: 0.00, nilai_minimum: 0.00, nilai_maksimum: 49.99 }
      ],
      log_aktivitas: [
        {
          id_log: 1,
          waktu_akses: '2026-09-11 09:05:10',
          aksi: 'INSERT',
          tabel_target: 'DETAIL_KRS',
          id_record_target: '2',
          alamat_ip: '182.3.100.5',
          data_lama: null,
          data_baru: '{"id_detail_krs":2,"nilai_angka":null,"id_krs":"KRS-20261-2515061116","id_kelas":"KLS003"}',
          nidn_pengubah: null,
          npm_pengubah: '2515061116'
        },
        {
          id_log: 2,
          waktu_akses: '2026-10-12 08:30:00',
          aksi: 'UPDATE',
          tabel_target: 'DETAIL_KRS',
          id_record_target: '1',
          alamat_ip: '10.20.30.14',
          data_lama: '{"id_detail_krs":1,"nilai_angka":null}',
          data_baru: '{"id_detail_krs":1,"nilai_angka":79.00}',
          nidn_pengubah: '0231108402',
          npm_pengubah: null
        },
        {
          id_log: 3,
          waktu_akses: '2026-10-12 02:15:22',
          aksi: 'UPDATE',
          tabel_target: 'DETAIL_KRS',
          id_record_target: '3',
          alamat_ip: '172.16.101.5',
          data_lama: '{"id_detail_krs":3,"nilai_angka":74.00}',
          data_baru: '{"id_detail_krs":3,"nilai_angka":76.00}',
          nidn_pengubah: '0231108402',
          npm_pengubah: null
        }
      ]
    };
  }

  // Extended seed including all 5 Kelompok 3 PSTI C members & extra courses for rich presentation demos
  function getExtendedDemoData() {
    const data = getReportSeedData();
    data.mahasiswa.push(
      {
        npm: '2515061021',
        nama: 'Muhammad Davie Mardaprilo',
        email: 'daviemardaprilo@gmail.com',
        password: pseudoHash('davie2026'),
        jenis_kelamin: 'L',
        tgl_lahir: '2006-08-17',
        angkatan: '2025',
        status: 'Aktif',
        alamat: 'Rajabasa, Bandar Lampung',
        id_prodi: '061',
        nidn_pa: '0231108402'
      },
      {
        npm: '2515061024',
        nama: 'Shinta Olivia',
        email: 'shintaolivia@gmail.com',
        password: pseudoHash('shinta2026'),
        jenis_kelamin: 'P',
        tgl_lahir: '2007-04-12',
        angkatan: '2025',
        status: 'Aktif',
        alamat: 'Kedaton, Bandar Lampung',
        id_prodi: '061',
        nidn_pa: '0231108402'
      },
      {
        npm: '2515061043',
        nama: 'Abdul Hakim Arrauf',
        email: 'abdulhakim@gmail.com',
        password: pseudoHash('hakim2026'),
        jenis_kelamin: 'L',
        tgl_lahir: '2006-11-09',
        angkatan: '2025',
        status: 'Aktif',
        alamat: 'Way Halim, Bandar Lampung',
        id_prodi: '061',
        nidn_pa: '0012078302'
      },
      {
        npm: '2515061109',
        nama: 'Ibrahim Akbar Febrian',
        email: 'ibrahimakbar@gmail.com',
        password: pseudoHash('ibrahim2026'),
        jenis_kelamin: 'L',
        tgl_lahir: '2007-02-14',
        angkatan: '2025',
        status: 'Aktif',
        alamat: 'Sukarame, Bandar Lampung',
        id_prodi: '061',
        nidn_pa: '0012117103'
      }
    );

    data.mata_kuliah.push(
      { kode_mk: 'INF625208', nama_mk: 'Pemrograman Web', sks: 3, jenis_mk: 'Wajib', semester_paket: 3, id_prodi: '061' },
      { kode_mk: 'INF625211', nama_mk: 'Jaringan Komputer', sks: 3, jenis_mk: 'Wajib', semester_paket: 3, id_prodi: '061' }
    );

    data.kelas_perkuliahan.push(
      { id_kelas: 'KLS004', nama_kelas: 'TI-C', kuota: 40, kode_mk: 'INF625208', id_semester: '20261', nidn_dosen: '0012078302' },
      { id_kelas: 'KLS005', nama_kelas: 'TI-C', kuota: 35, kode_mk: 'INF625211', id_semester: '20261', nidn_dosen: '0012117103' }
    );

    data.jadwal_kuliah.push(
      { id_jadwal: 5049112, hari: 'Kamis', jam_mulai: '08:00', jam_selesai: '10:30', id_kelas: 'KLS004', id_ruangan: 'R0003' },
      { id_jadwal: 5051204, hari: 'Jumat', jam_mulai: '13:30', jam_selesai: '16:00', id_kelas: 'KLS005', id_ruangan: 'R0003' }
    );

    data.krs.push(
      {
        id_krs: 'KRS-20261-2515061021',
        tgl_pengisian: '2026-08-11',
        status_persetujuan: 'Disetujui',
        tgl_persetujuan: '2026-08-12',
        nidn_penyetujuan: '0231108402',
        npm: '2515061021',
        id_semester: '20261'
      },
      {
        id_krs: 'KRS-20261-2515061024',
        tgl_pengisian: '2026-08-11',
        status_persetujuan: 'Disetujui',
        tgl_persetujuan: '2026-08-13',
        nidn_penyetujuan: '0231108402',
        npm: '2515061024',
        id_semester: '20261'
      },
      {
        id_krs: 'KRS-20261-2515061043',
        tgl_pengisian: '2026-08-14',
        status_persetujuan: 'Menunggu',
        tgl_persetujuan: null,
        nidn_penyetujuan: null,
        npm: '2515061043',
        id_semester: '20261'
      },
      {
        id_krs: 'KRS-20261-2515061109',
        tgl_pengisian: '2026-08-12',
        status_persetujuan: 'Disetujui',
        tgl_persetujuan: '2026-08-13',
        nidn_penyetujuan: '0012117103',
        npm: '2515061109',
        id_semester: '20261'
      }
    );

    data.detail_krs.push(
      { id_detail_krs: 4, nilai_angka: 85.50, id_krs: 'KRS-20261-2515061076', id_kelas: 'KLS004', id_skala: 'SNI001' },
      { id_detail_krs: 5, nilai_angka: 73.50, id_krs: 'KRS-20261-2515061076', id_kelas: 'KLS005', id_skala: 'SNI002' },
      { id_detail_krs: 6, nilai_angka: 88.00, id_krs: 'KRS-20261-2515061021', id_kelas: 'KLS001', id_skala: 'SNI001' },
      { id_detail_krs: 7, nilai_angka: 82.00, id_krs: 'KRS-20261-2515061021', id_kelas: 'KLS004', id_skala: 'SNI001' },
      { id_detail_krs: 8, nilai_angka: 90.00, id_krs: 'KRS-20261-2515061024', id_kelas: 'KLS001', id_skala: 'SNI001' },
      { id_detail_krs: 9, nilai_angka: 74.00, id_krs: 'KRS-20261-2515061024', id_kelas: 'KLS005', id_skala: 'SNI002' },
      { id_detail_krs: 10, nilai_angka: null, id_krs: 'KRS-20261-2515061043', id_kelas: 'KLS001', id_skala: null },
      { id_detail_krs: 11, nilai_angka: 69.00, id_krs: 'KRS-20261-2515061109', id_kelas: 'KLS001', id_skala: 'SNI003' }
    );

    return data;
  }

  function pseudoHash(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    let h3 = 0x9e3779b9 ^ str.length;
    let h4 = 0x85ebca6b ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
      h3 = Math.imul(h3 ^ ch, 2246822519);
      h4 = Math.imul(h4 ^ ch, 3266489917);
    }
    return [h1, h2, h3, h4]
      .map((n) => (n >>> 0).toString(16).padStart(8, '0'))
      .join('');
  }

  function nowTimestamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function todayDate() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function toOracleDate(iso) {
    if (!iso) return 'NULL';
    return `TO_DATE('${iso}', 'YYYY-MM-DD')`;
  }

  function toOracleTimestamp(ts) {
    if (!ts) return 'NULL';
    return `TO_TIMESTAMP('${ts}', 'YYYY-MM-DD HH24:MI:SS')`;
  }

  function sqlEscape(val) {
    if (val === null || val === undefined || val === '') return 'NULL';
    if (typeof val === 'number') return String(val);
    return `'${String(val).replace(/'/g, "''")}'`;
  }

  const RAW_DDL_TEXT = `-- Generated by Oracle SQL Developer Data Modeler 22.2.0.165.1149
--   at:        2026-10-21 03:08:54 ICT
--   site:      Oracle Database 12c
--   project:   SIAKAD Universitas Lampung - Kelompok 3 PSTI C

CREATE TABLE fakultas (
    id_fakultas   VARCHAR2(2) NOT NULL,
    nama_fakultas VARCHAR2(100) NOT NULL
) LOGGING;
ALTER TABLE fakultas ADD CONSTRAINT fakultas_pk PRIMARY KEY ( id_fakultas );

CREATE TABLE program_studi (
    id_prodi    VARCHAR2(3) NOT NULL,
    nama_prodi  VARCHAR2(100) NOT NULL,
    jenjang     VARCHAR2(10) NOT NULL,
    id_fakultas VARCHAR2(2) NOT NULL
) LOGGING;
ALTER TABLE program_studi ADD CONSTRAINT program_studi_pk PRIMARY KEY ( id_prodi );

CREATE TABLE dosen (
    nidn     VARCHAR2(10) NOT NULL,
    nama     VARCHAR2(100) NOT NULL,
    email    VARCHAR2(100) NOT NULL,
    password VARCHAR2(255) NOT NULL,
    no_hp    VARCHAR2(15),
    id_prodi VARCHAR2(3) NOT NULL
) LOGGING;
ALTER TABLE dosen ADD CONSTRAINT dosen_pk PRIMARY KEY ( nidn );
ALTER TABLE dosen ADD CONSTRAINT dosen_email_un UNIQUE ( email );

CREATE TABLE mahasiswa (
    npm           VARCHAR2(10) NOT NULL,
    nama          VARCHAR2(100) NOT NULL,
    email         VARCHAR2(100) NOT NULL,
    password      VARCHAR2(255) NOT NULL,
    jenis_kelamin CHAR(1) NOT NULL,
    tgl_lahir     DATE NOT NULL,
    angkatan      VARCHAR2(4) NOT NULL,
    status        VARCHAR2(20) NOT NULL,
    alamat        VARCHAR2(100),
    id_prodi      VARCHAR2(3) NOT NULL,
    nidn_pa       VARCHAR2(10) NOT NULL
) LOGGING;
ALTER TABLE mahasiswa ADD CONSTRAINT mahasiswa_pk PRIMARY KEY ( npm );
ALTER TABLE mahasiswa ADD CONSTRAINT mahasiswa_email_un UNIQUE ( email );

CREATE TABLE gedung (
    id_gedung     VARCHAR2(5) NOT NULL,
    nama_gedung   VARCHAR2(100) NOT NULL,
    jumlah_lantai NUMBER(1) NOT NULL
) LOGGING;
ALTER TABLE gedung ADD CONSTRAINT gedung_pk PRIMARY KEY ( id_gedung );
ALTER TABLE gedung ADD CONSTRAINT gedung_nama_gedung_un UNIQUE ( nama_gedung );

CREATE TABLE ruangan (
    id_ruangan   VARCHAR2(5) NOT NULL,
    nama_ruangan VARCHAR2(100) NOT NULL,
    kapasitas    NUMBER(3) NOT NULL,
    id_gedung    VARCHAR2(5) NOT NULL
) LOGGING;
ALTER TABLE ruangan ADD CONSTRAINT ruangan_pk PRIMARY KEY ( id_ruangan );

CREATE TABLE semester (
    id_semester  VARCHAR2(5) NOT NULL,
    tahun_ajaran VARCHAR2(9) NOT NULL,
    jenis        VARCHAR2(6) NOT NULL,
    tgl_mulai    DATE NOT NULL,
    tgl_selesai  DATE NOT NULL,
    status_aktif CHAR(1) NOT NULL
) LOGGING;
ALTER TABLE semester ADD CONSTRAINT semester_pk PRIMARY KEY ( id_semester );

CREATE TABLE mata_kuliah (
    kode_mk        VARCHAR2(9) NOT NULL,
    nama_mk        VARCHAR2(100) NOT NULL,
    sks            NUMBER(1) NOT NULL,
    jenis_mk       VARCHAR2(10) NOT NULL,
    semester_paket NUMBER(1) NOT NULL,
    id_prodi       VARCHAR2(3) NOT NULL
) LOGGING;
ALTER TABLE mata_kuliah ADD CONSTRAINT mata_kuliah_pk PRIMARY KEY ( kode_mk );

CREATE TABLE kelas_perkuliahan (
    id_kelas    VARCHAR2(6) NOT NULL,
    nama_kelas  VARCHAR2(10) NOT NULL,
    kuota       NUMBER(3) NOT NULL,
    kode_mk     VARCHAR2(9) NOT NULL,
    id_semester VARCHAR2(5) NOT NULL,
    nidn_dosen  VARCHAR2(10) NOT NULL
) LOGGING;
ALTER TABLE kelas_perkuliahan ADD CONSTRAINT kelas_perkuliahan_pk PRIMARY KEY ( id_kelas );

CREATE TABLE jadwal_kuliah (
    id_jadwal   NUMBER(7) NOT NULL,
    hari        VARCHAR2(10) NOT NULL,
    jam_mulai   VARCHAR2(5) NOT NULL,
    jam_selesai VARCHAR2(5) NOT NULL,
    id_kelas    VARCHAR2(6) NOT NULL,
    id_ruangan  VARCHAR2(5) NOT NULL
) LOGGING;
ALTER TABLE jadwal_kuliah ADD CONSTRAINT jadwal_kuliah_pk PRIMARY KEY ( id_jadwal );

CREATE TABLE krs (
    id_krs             VARCHAR2(20) NOT NULL,
    tgl_pengisian      DATE NOT NULL,
    status_persetujuan VARCHAR2(10) NOT NULL,
    tgl_persetujuan    DATE,
    nidn_penyetujuan   VARCHAR2(10),
    npm                VARCHAR2(10) NOT NULL,
    id_semester        VARCHAR2(5) NOT NULL
) LOGGING;
CREATE INDEX krs_npm_smr_un ON krs ( npm ASC, id_semester ASC ) LOGGING;
ALTER TABLE krs ADD CONSTRAINT krs_pk PRIMARY KEY ( id_krs );

CREATE TABLE skala_nilai (
    id_skala       VARCHAR2(6) NOT NULL,
    nilai_huruf    VARCHAR2(2) NOT NULL,
    bobot          NUMBER(3, 2) NOT NULL,
    nilai_minimum  NUMBER(5, 2) NOT NULL,
    nilai_maksimum NUMBER(5, 2) NOT NULL
) LOGGING;
ALTER TABLE skala_nilai ADD CONSTRAINT skala_nilai_pk PRIMARY KEY ( id_skala );
ALTER TABLE skala_nilai ADD CONSTRAINT skala_nilai_nilai_huruf_un UNIQUE ( nilai_huruf );
ALTER TABLE skala_nilai ADD CONSTRAINT skala_nilai_nilai_minimum_un UNIQUE ( nilai_minimum );

CREATE TABLE detail_krs (
    id_detail_krs NUMBER(10) NOT NULL,
    nilai_angka   NUMBER(5, 2),
    id_krs        VARCHAR2(20) NOT NULL,
    id_kelas      VARCHAR2(6) NOT NULL,
    id_skala      VARCHAR2(6)
) LOGGING;
CREATE INDEX detail_krs_kelas_uk ON detail_krs ( id_krs ASC, id_kelas ASC ) LOGGING;
ALTER TABLE detail_krs ADD CONSTRAINT detail_krs_pk PRIMARY KEY ( id_detail_krs );

CREATE TABLE log_aktivitas (
    id_log           NUMBER(10) NOT NULL,
    waktu_akses      TIMESTAMP NOT NULL,
    aksi             VARCHAR2(15) NOT NULL,
    tabel_target     VARCHAR2(30) NOT NULL,
    id_record_target VARCHAR2(20) NOT NULL,
    alamat_ip        VARCHAR2(45) NOT NULL,
    data_lama        CLOB,
    data_baru        CLOB,
    nidn_pengubah    VARCHAR2(10),
    npm_pengubah     VARCHAR2(10)
) LOGGING;
ALTER TABLE log_aktivitas ADD CONSTRAINT log_aktivitas_pk PRIMARY KEY ( id_log );

-- 19 Foreign Key Constraints (incl. Exclusive ARC on LOG_AKTIVITAS)
ALTER TABLE detail_krs ADD CONSTRAINT detail_krs_kelas_fk FOREIGN KEY ( id_kelas ) REFERENCES kelas_perkuliahan ( id_kelas ) NOT DEFERRABLE;
ALTER TABLE detail_krs ADD CONSTRAINT detail_krs_krs_fk FOREIGN KEY ( id_krs ) REFERENCES krs ( id_krs ) NOT DEFERRABLE;
ALTER TABLE detail_krs ADD CONSTRAINT detail_krs_skala_nilai_fk FOREIGN KEY ( id_skala ) REFERENCES skala_nilai ( id_skala ) NOT DEFERRABLE;
ALTER TABLE dosen ADD CONSTRAINT dosen_program_studi_fk FOREIGN KEY ( id_prodi ) REFERENCES program_studi ( id_prodi ) NOT DEFERRABLE;
ALTER TABLE jadwal_kuliah ADD CONSTRAINT jadwal_kuliah_kelas_fk FOREIGN KEY ( id_kelas ) REFERENCES kelas_perkuliahan ( id_kelas ) NOT DEFERRABLE;
ALTER TABLE jadwal_kuliah ADD CONSTRAINT jadwal_kuliah_ruangan_fk FOREIGN KEY ( id_ruangan ) REFERENCES ruangan ( id_ruangan ) NOT DEFERRABLE;
ALTER TABLE kelas_perkuliahan ADD CONSTRAINT kelas_mk_fk FOREIGN KEY ( kode_mk ) REFERENCES mata_kuliah ( kode_mk ) NOT DEFERRABLE;
ALTER TABLE kelas_perkuliahan ADD CONSTRAINT kelas_perkuliahan_dosen_fk FOREIGN KEY ( nidn_dosen ) REFERENCES dosen ( nidn ) NOT DEFERRABLE;
ALTER TABLE kelas_perkuliahan ADD CONSTRAINT kelas_perkuliahan_semester_fk FOREIGN KEY ( id_semester ) REFERENCES semester ( id_semester ) NOT DEFERRABLE;
ALTER TABLE krs ADD CONSTRAINT krs_dosen_fk FOREIGN KEY ( nidn_penyetujuan ) REFERENCES dosen ( nidn ) NOT DEFERRABLE;
ALTER TABLE krs ADD CONSTRAINT krs_mahasiswa_fk FOREIGN KEY ( npm ) REFERENCES mahasiswa ( npm ) NOT DEFERRABLE;
ALTER TABLE krs ADD CONSTRAINT krs_semester_fk FOREIGN KEY ( id_semester ) REFERENCES semester ( id_semester ) NOT DEFERRABLE;
ALTER TABLE log_aktivitas ADD CONSTRAINT log_aktivitas_dosen_fk FOREIGN KEY ( nidn_pengubah ) REFERENCES dosen ( nidn ) NOT DEFERRABLE;
ALTER TABLE log_aktivitas ADD CONSTRAINT log_aktivitas_mahasiswa_fk FOREIGN KEY ( npm_pengubah ) REFERENCES mahasiswa ( npm ) NOT DEFERRABLE;
ALTER TABLE mahasiswa ADD CONSTRAINT mahasiswa_dosen_fk FOREIGN KEY ( nidn_pa ) REFERENCES dosen ( nidn ) NOT DEFERRABLE;
ALTER TABLE mahasiswa ADD CONSTRAINT mahasiswa_program_studi_fk FOREIGN KEY ( id_prodi ) REFERENCES program_studi ( id_prodi ) NOT DEFERRABLE;
ALTER TABLE mata_kuliah ADD CONSTRAINT mata_kuliah_program_studi_fk FOREIGN KEY ( id_prodi ) REFERENCES program_studi ( id_prodi ) NOT DEFERRABLE;
ALTER TABLE program_studi ADD CONSTRAINT program_studi_fakultas_fk FOREIGN KEY ( id_fakultas ) REFERENCES fakultas ( id_fakultas ) NOT DEFERRABLE;
ALTER TABLE ruangan ADD CONSTRAINT ruangan_gedung_fk FOREIGN KEY ( id_gedung ) REFERENCES gedung ( id_gedung ) NOT DEFERRABLE;`;

  class SiakadDatabase {
    constructor() {
      this.data = this.load();
    }

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          // Validate all 14 tables exist
          const valid = TOPOLOGICAL_ORDER.every((t) => Array.isArray(parsed[t]));
          if (valid) return parsed;
        }
      } catch (e) {
        console.warn('Gagal memuat localStorage, menggunakan data seed laporan.', e);
      }
      const seed = getReportSeedData();
      this.save(seed);
      return seed;
    }

    save(dataObj) {
      const target = dataObj || this.data;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(target));
      } catch (e) {
        console.warn('Gagal menyimpan ke localStorage:', e);
      }
    }

    resetToReportSeed() {
      this.data = getReportSeedData();
      this.save();
    }

    loadExtendedDemo() {
      this.data = getExtendedDemoData();
      this.save();
    }

    getAll(table) {
      return clone(this.data[table] || []);
    }

    findByPk(table, pkVal) {
      const meta = SCHEMA_META[table];
      if (!meta) return null;
      const rows = this.data[table] || [];
      const found = rows.find((r) => String(r[meta.pk]) === String(pkVal));
      return found ? clone(found) : null;
    }

    getActiveSemester() {
      return (this.data.semester || []).find((s) => s.status_aktif === 'Y') || (this.data.semester || [])[0] || null;
    }

    /**
     * Aturan Prosedural B2: Konversi otomatis nilai_angka -> SKALA_NILAI
     */
    resolveSkala(nilaiAngka) {
      if (nilaiAngka === null || nilaiAngka === undefined || nilaiAngka === '') return null;
      const num = Number(nilaiAngka);
      if (Number.isNaN(num) || num < 0 || num > 100) {
        throw new Error('ORA-20002: Nilai angka harus berada pada rentang 0.00 sampai 100.00.');
      }
      // Sort descending by nilai_minimum so upper brackets match cleanly
      const scales = [...(this.data.skala_nilai || [])].sort((a, b) => Number(b.nilai_minimum) - Number(a.nilai_minimum));
      const matched = scales.find((s) => num >= Number(s.nilai_minimum) && num <= Number(s.nilai_maksimum));
      if (matched) return clone(matched);
      // Fallback nearest lower minimum if gap exists between decimal points (e.g. 75.995)
      const fallback = scales.find((s) => num >= Number(s.nilai_minimum));
      if (fallback) return clone(fallback);
      throw new Error(`ORA-20003: Tidak ditemukan rentang SKALA_NILAI untuk nilai angka ${num.toFixed(2)}.`);
    }

    /**
     * Resolve audit actor obeying Exclusive ARC (Dosen XOR Mahasiswa)
     */
    resolveAuditActor(actor) {
      if (actor && actor.type === 'dosen' && actor.id) {
        if (this.findByPk('dosen', actor.id)) {
          return { nidn_pengubah: actor.id, npm_pengubah: null, ip: actor.ip || '10.20.30.14' };
        }
      }
      if (actor && actor.type === 'mahasiswa' && actor.id) {
        if (this.findByPk('mahasiswa', actor.id)) {
          return { nidn_pengubah: null, npm_pengubah: actor.id, ip: actor.ip || '182.3.100.5' };
        }
      }
      // Default to first available dosen so ARC constraint is always satisfied
      const firstDosen = this.data.dosen[0];
      if (firstDosen) {
        return { nidn_pengubah: firstDosen.nidn, npm_pengubah: null, ip: '10.20.30.14' };
      }
      const firstMhs = this.data.mahasiswa[0];
      if (firstMhs) {
        return { nidn_pengubah: null, npm_pengubah: firstMhs.npm, ip: '182.3.100.5' };
      }
      return null;
    }

    nextNumericId(table, col, defaultStart = 1) {
      const rows = this.data[table] || [];
      if (!rows.length) return defaultStart;
      const maxVal = rows.reduce((m, r) => Math.max(m, Number(r[col]) || 0), 0);
      return maxVal + 1;
    }

    recordAuditLog(aksi, tabelTarget, idRecordTarget, dataLama, dataBaru, actor) {
      const resolved = this.resolveAuditActor(actor);
      if (!resolved) return null;

      // Enforce Exclusive ARC invariant: exactly one of nidn_pengubah or npm_pengubah must be non-null
      const hasDosen = resolved.nidn_pengubah !== null && resolved.nidn_pengubah !== '';
      const hasMhs = resolved.npm_pengubah !== null && resolved.npm_pengubah !== '';
      if (hasDosen === hasMhs) {
        throw new Error('ORA-20018: Pelanggaran ARC Constraint LOG_AKTIVITAS — harus tepat satu DOSEN atau MAHASISWA, tidak keduanya.');
      }

      const logRow = {
        id_log: this.nextNumericId('log_aktivitas', 'id_log', 1),
        waktu_akses: nowTimestamp(),
        aksi: String(aksi).toUpperCase().slice(0, 15),
        tabel_target: String(tabelTarget).toUpperCase().slice(0, 30),
        id_record_target: String(idRecordTarget).slice(0, 20),
        alamat_ip: resolved.ip,
        data_lama: dataLama ? JSON.stringify(dataLama) : null,
        data_baru: dataBaru ? JSON.stringify(dataBaru) : null,
        nidn_pengubah: resolved.nidn_pengubah,
        npm_pengubah: resolved.npm_pengubah
      };
      this.data.log_aktivitas.push(logRow);
      return logRow;
    }

    validateRecord(table, record, isUpdate, existingPk) {
      const meta = SCHEMA_META[table];
      if (!meta) throw new Error(`Tabel '${table}' tidak ditemukan dalam skema.`);

      // Normalize empty strings to null for nullable fields
      const normalized = {};
      for (const col of meta.columns) {
        let val = record[col.name];
        if (val === '' || val === undefined) val = null;
        if (val !== null && col.numeric) {
          const num = Number(val);
          if (Number.isNaN(num)) {
            throw new Error(`Kolom ${col.name} harus berupa angka valid (${col.type}).`);
          }
          if (col.min !== undefined && num < col.min) {
            throw new Error(`Kolom ${col.name} minimal bernilai ${col.min}.`);
          }
          if (col.max !== undefined && num > col.max) {
            throw new Error(`Kolom ${col.name} maksimal bernilai ${col.max}.`);
          }
          val = Number(num.toFixed(2));
        } else if (val !== null && typeof val === 'string') {
          val = val.trim();
          if (col.maxLen && val.length > col.maxLen) {
            throw new Error(`ORA-12899: Nilai kolom ${col.name} terlalu panjang (${val.length} > maksimum ${col.maxLen} karakter pada ${col.type}).`);
          }
        }
        if (!col.nullable && (val === null || val === '')) {
          throw new Error(`ORA-01400: Kolom wajib (NOT NULL) '${col.name}' pada tabel ${table.toUpperCase()} tidak boleh kosong.`);
        }
        normalized[col.name] = val;
      }

      const rows = this.data[table] || [];
      const pkCol = meta.pk;
      const targetPk = normalized[pkCol];

      // Primary Key uniqueness check
      const pkDup = rows.find((r) => {
        if (isUpdate && String(r[pkCol]) === String(existingPk)) return false;
        return String(r[pkCol]) === String(targetPk);
      });
      if (pkDup) {
        throw new Error(`ORA-00001: Unique constraint (${table.toUpperCase()}_PK) dilanggar — Primary Key '${targetPk}' sudah terdaftar.`);
      }

      // Unique Constraints (including A1, A2, A3, A4, email)
      for (const uq of meta.uniques) {
        const dup = rows.find((r) => {
          if (isUpdate && String(r[pkCol]) === String(existingPk)) return false;
          return uq.columns.every((c) => {
            const a = r[c];
            const b = normalized[c];
            if (typeof a === 'string' && typeof b === 'string') {
              return a.toLowerCase() === b.toLowerCase();
            }
            return a === b;
          });
        });
        if (dup) {
          const descCols = uq.columns.map((c) => `${c}=${normalized[c]}`).join(', ');
          throw new Error(`ORA-00001: Unique constraint (${uq.name.toUpperCase()}) dilanggar — kombinasi (${descCols}) sudah ada.`);
        }
      }

      // Foreign Key existence checks
      for (const fk of meta.fks) {
        const val = normalized[fk.column];
        if (val !== null && val !== undefined) {
          const parentExists = (this.data[fk.refTable] || []).some(
            (p) => String(p[fk.refColumn]) === String(val)
          );
          if (!parentExists) {
            throw new Error(`ORA-02291: Integrity constraint (${fk.name.toUpperCase()}) dilanggar — referensi '${val}' tidak ditemukan pada tabel ${fk.refTable.toUpperCase()}.`);
          }
        }
      }

      // Table-specific domain & business rules
      if (table === 'skala_nilai') {
        if (Number(normalized.nilai_minimum) > Number(normalized.nilai_maksimum)) {
          throw new Error('Aturan Skala Nilai: nilai_minimum tidak boleh lebih besar daripada nilai_maksimum.');
        }
      }

      if (table === 'semester') {
        if (normalized.tgl_mulai > normalized.tgl_selesai) {
          throw new Error('Aturan Semester: tgl_mulai tidak boleh melebihi tgl_selesai.');
        }
      }

      if (table === 'jadwal_kuliah') {
        if (normalized.jam_mulai >= normalized.jam_selesai) {
          throw new Error('Aturan Jadwal: jam_mulai harus lebih awal daripada jam_selesai.');
        }
        const conflict = this.checkScheduleConflict(normalized, isUpdate ? existingPk : null);
        if (conflict) {
          throw new Error(`Bentrok Jadwal Ruangan: Ruangan ${normalized.id_ruangan} pada hari ${normalized.hari} sudah digunakan oleh kelas ${conflict.id_kelas} (${conflict.jam_mulai}–${conflict.jam_selesai}).`);
        }
      }

      if (table === 'krs') {
        if (normalized.status_persetujuan === 'Disetujui') {
          if (!normalized.tgl_persetujuan) normalized.tgl_persetujuan = todayDate();
          if (!normalized.nidn_penyetujuan) {
            const mhs = this.findByPk('mahasiswa', normalized.npm);
            if (mhs) normalized.nidn_penyetujuan = mhs.nidn_pa;
          }
        } else if (normalized.status_persetujuan === 'Menunggu') {
          // Check if any detail_krs already has a grade (Business Rule B1 consistency)
          if (isUpdate) {
            const gradedDetail = this.data.detail_krs.find(
              (d) => d.id_krs === normalized.id_krs && d.nilai_angka !== null
            );
            if (gradedDetail) {
              throw new Error('ORA-20001 (Aturan Prosedural B1): Status KRS tidak dapat dikembalikan ke "Menunggu" karena sudah terdapat nilai_angka pada DETAIL_KRS.');
            }
          }
          normalized.tgl_persetujuan = null;
          normalized.nidn_penyetujuan = null;
        }
      }

      if (table === 'detail_krs') {
        const parentKrs = this.findByPk('krs', normalized.id_krs);
        // Check class quota on insert or class switch
        const kelas = this.findByPk('kelas_perkuliahan', normalized.id_kelas);
        if (kelas) {
          const enrolledCount = this.data.detail_krs.filter((d) => {
            if (isUpdate && String(d.id_detail_krs) === String(existingPk)) return false;
            return d.id_kelas === normalized.id_kelas;
          }).length;
          if (enrolledCount >= Number(kelas.kuota)) {
            throw new Error(`Kuota Kelas Penuh: Kelas ${kelas.id_kelas} (${kelas.nama_kelas}) telah mencapai kapasitas maksimum ${kelas.kuota} mahasiswa.`);
          }
        }

        // ATURAN PROSEDURAL B1: KRS yang belum disetujui (Menunggu/Ditolak) TIDAK BOLEH diinputkan nilai_angka
        if (normalized.nilai_angka !== null) {
          if (!parentKrs || parentKrs.status_persetujuan !== 'Disetujui') {
            const curStatus = parentKrs ? parentKrs.status_persetujuan : 'Tidak Diketahui';
            throw new Error(`ORA-20001 (Aturan Prosedural B1): KRS '${normalized.id_krs}' berstatus "${curStatus}" (belum Disetujui). Nilai angka tidak diperbolehkan sebelum KRS disetujui oleh Dosen PA.`);
          }
          // ATURAN PROSEDURAL B2: Konversi otomatis nilai_angka -> id_skala
          const skala = this.resolveSkala(normalized.nilai_angka);
          normalized.id_skala = skala.id_skala;
        } else {
          normalized.id_skala = null;
        }
      }

      if (table === 'log_aktivitas') {
        const hasDosen = normalized.nidn_pengubah !== null;
        const hasMhs = normalized.npm_pengubah !== null;
        if (hasDosen === hasMhs) {
          throw new Error('ORA-20018 (Exclusive ARC Relasi 18 & 19): LOG_AKTIVITAS wajib memiliki tepat satu pengubah — nidn_pengubah (DOSEN) ATAU npm_pengubah (MAHASISWA), tetapi tidak keduanya.');
        }
      }

      return normalized;
    }

    insert(table, record, actor) {
      const normalized = this.validateRecord(table, record, false, null);

      // If setting a semester active, deactivate others for clean active-semester behavior
      if (table === 'semester' && normalized.status_aktif === 'Y') {
        this.data.semester.forEach((s) => { s.status_aktif = 'N'; });
      }

      this.data[table].push(normalized);

      if (table !== 'log_aktivitas') {
        const pkVal = normalized[SCHEMA_META[table].pk];
        this.recordAuditLog('INSERT', table, pkVal, null, normalized, actor);
      }
      this.save();
      return clone(normalized);
    }

    update(table, pkValue, patch, actor) {
      const meta = SCHEMA_META[table];
      const rows = this.data[table] || [];
      const idx = rows.findIndex((r) => String(r[meta.pk]) === String(pkValue));
      if (idx === -1) {
        throw new Error(`Data dengan Primary Key '${pkValue}' tidak ditemukan pada tabel ${table.toUpperCase()}.`);
      }

      const oldRow = clone(rows[idx]);
      const merged = { ...oldRow, ...patch };
      const normalized = this.validateRecord(table, merged, true, pkValue);

      // If PK changed, ensure no child FK references the old PK
      if (String(normalized[meta.pk]) !== String(pkValue)) {
        this.assertNoChildReferences(table, pkValue);
      }

      if (table === 'semester' && normalized.status_aktif === 'Y') {
        this.data.semester.forEach((s, i) => {
          if (i !== idx) s.status_aktif = 'N';
        });
      }

      rows[idx] = normalized;

      // If skala_nilai bounds changed, re-sync detail_krs grades automatically (Rule B2)
      if (table === 'skala_nilai') {
        this.data.detail_krs.forEach((d) => {
          if (d.nilai_angka !== null) {
            try {
              const sk = this.resolveSkala(d.nilai_angka);
              d.id_skala = sk.id_skala;
            } catch (_) {
              // Keep existing if user is mid-editing ranges
            }
          }
        });
      }

      if (table !== 'log_aktivitas') {
        // Compute compact diff for CLOB JSON readability
        const diffOld = { [meta.pk]: oldRow[meta.pk] };
        const diffNew = { [meta.pk]: normalized[meta.pk] };
        let changed = false;
        for (const col of meta.columns) {
          if (oldRow[col.name] !== normalized[col.name]) {
            diffOld[col.name] = oldRow[col.name];
            diffNew[col.name] = normalized[col.name];
            changed = true;
          }
        }
        if (changed) {
          this.recordAuditLog('UPDATE', table, normalized[meta.pk], diffOld, diffNew, actor);
        }
      }

      this.save();
      return clone(normalized);
    }

    assertNoChildReferences(parentTable, pkVal) {
      for (const [childTableName, childMeta] of Object.entries(SCHEMA_META)) {
        for (const fk of childMeta.fks) {
          if (fk.refTable === parentTable) {
            const refs = (this.data[childTableName] || []).filter(
              (row) => row[fk.column] !== null && String(row[fk.column]) === String(pkVal)
            );
            if (refs.length > 0) {
              throw new Error(
                `ORA-02292: Integrity constraint (${fk.name.toUpperCase()}) dilanggar — data '${pkVal}' masih digunakan oleh ${refs.length} record pada tabel ${childTableName.toUpperCase()}.`
              );
            }
          }
        }
      }
    }

    remove(table, pkValue, actor) {
      const meta = SCHEMA_META[table];
      const rows = this.data[table] || [];
      const idx = rows.findIndex((r) => String(r[meta.pk]) === String(pkValue));
      if (idx === -1) {
        throw new Error(`Data '${pkValue}' tidak ditemukan pada tabel ${table.toUpperCase()}.`);
      }

      // Check FK referential integrity before deletion
      this.assertNoChildReferences(table, pkValue);

      const removed = clone(rows[idx]);
      rows.splice(idx, 1);

      if (table !== 'log_aktivitas') {
        this.recordAuditLog('DELETE', table, pkValue, removed, null, actor);
      }
      this.save();
      return removed;
    }

    checkScheduleConflict(jadwal, excludeId) {
      const toMin = (hhmm) => {
        const [h, m] = String(hhmm).split(':').map(Number);
        return h * 60 + m;
      };
      const startA = toMin(jadwal.jam_mulai);
      const endA = toMin(jadwal.jam_selesai);
      return (this.data.jadwal_kuliah || []).find((j) => {
        if (excludeId !== null && String(j.id_jadwal) === String(excludeId)) return false;
        if (j.id_ruangan !== jadwal.id_ruangan) return false;
        if (j.hari.toLowerCase() !== jadwal.hari.toLowerCase()) return false;
        const startB = toMin(j.jam_mulai);
        const endB = toMin(j.jam_selesai);
        return startA < endB && startB < endA;
      }) || null;
    }

    /**
     * Hitung KHS (IPS) untuk mahasiswa pada semester tertentu & IPK kumulatif
     */
    calculateKHS(npm, idSemester) {
      const mhs = this.findByPk('mahasiswa', npm);
      if (!mhs) return null;

      const allStudentKrs = this.data.krs.filter((k) => k.npm === npm);
      const targetKrs = idSemester
        ? allStudentKrs.find((k) => k.id_semester === idSemester)
        : allStudentKrs[0];

      const mapDetail = (d) => {
        const kls = this.findByPk('kelas_perkuliahan', d.id_kelas);
        const mk = kls ? this.findByPk('mata_kuliah', kls.kode_mk) : null;
        const dsn = kls ? this.findByPk('dosen', kls.nidn_dosen) : null;
        const skala = d.id_skala ? this.findByPk('skala_nilai', d.id_skala) : null;
        const sks = mk ? Number(mk.sks) : 0;
        const bobot = skala ? Number(skala.bobot) : null;
        const mutu = bobot !== null ? Number((sks * bobot).toFixed(2)) : null;
        return {
          ...d,
          kelas: kls,
          mata_kuliah: mk,
          dosen: dsn,
          skala: skala,
          sks,
          bobot,
          mutu
        };
      };

      const semesterItems = targetKrs
        ? this.data.detail_krs.filter((d) => d.id_krs === targetKrs.id_krs).map(mapDetail)
        : [];

      const totalSksDiambil = semesterItems.reduce((s, i) => s + i.sks, 0);
      const gradedItems = semesterItems.filter((i) => i.mutu !== null);
      const totalSksDinilai = gradedItems.reduce((s, i) => s + i.sks, 0);
      const totalMutu = gradedItems.reduce((s, i) => s + i.mutu, 0);
      const ips = totalSksDinilai > 0 ? totalMutu / totalSksDinilai : 0;

      // Cumulative IPK across all KRS
      const allKrsIds = new Set(allStudentKrs.map((k) => k.id_krs));
      const allItems = this.data.detail_krs.filter((d) => allKrsIds.has(d.id_krs)).map(mapDetail);
      const allGraded = allItems.filter((i) => i.mutu !== null);
      const cumSks = allGraded.reduce((s, i) => s + i.sks, 0);
      const cumMutu = allGraded.reduce((s, i) => s + i.mutu, 0);
      const ipk = cumSks > 0 ? cumMutu / cumSks : 0;

      return {
        mahasiswa: mhs,
        prodi: this.findByPk('program_studi', mhs.id_prodi),
        pa: this.findByPk('dosen', mhs.nidn_pa),
        krs: targetKrs || null,
        semester: targetKrs ? this.findByPk('semester', targetKrs.id_semester) : (idSemester ? this.findByPk('semester', idSemester) : null),
        items: semesterItems,
        totalSksDiambil,
        totalSksDinilai,
        totalMutu: Number(totalMutu.toFixed(2)),
        ips: Number(ips.toFixed(2)),
        cumSks,
        ipk: Number(ipk.toFixed(2))
      };
    }

    /**
     * Generate Oracle SQL DML (INSERT INTO ...) statements in valid FK topological order
     */
    generateOracleDML() {
      const lines = [
        '-- ============================================================================',
        '-- SIAKAD Universitas Lampung — Oracle DML Export (Kelompok 3 PSTI C)',
        `-- Generated at: ${nowTimestamp()}`,
        '-- Urutan INSERT mengikuti ketergantungan Foreign Key (Topological Order)',
        '-- ============================================================================',
        ''
      ];

      for (const tableName of TOPOLOGICAL_ORDER) {
        const meta = SCHEMA_META[tableName];
        const rows = this.data[tableName] || [];
        lines.push(`-- [${meta.alias}] ${tableName.toUpperCase()} (${rows.length} baris)`);
        const colList = meta.columns.map((c) => c.name).join(', ');
        for (const r of rows) {
          const vals = meta.columns.map((c) => {
            const v = r[c.name];
            if (v === null || v === undefined) return 'NULL';
            if (c.type === 'DATE') return toOracleDate(v);
            if (c.type === 'TIMESTAMP') return toOracleTimestamp(v);
            return sqlEscape(v);
          });
          lines.push(`INSERT INTO ${tableName} (${colList}) VALUES (${vals.join(', ')});`);
        }
        lines.push('');
      }
      lines.push('COMMIT;');
      return lines.join('\n');
    }
  }

  global.SIAKAD = {
    TEAM_INFO,
    BUSINESS_RULES,
    SCHEMA_META,
    RELATIONS_META,
    TOPOLOGICAL_ORDER,
    RAW_DDL_TEXT,
    pseudoHash,
    nowTimestamp,
    todayDate,
    db: new SiakadDatabase()
  };
})(window);
