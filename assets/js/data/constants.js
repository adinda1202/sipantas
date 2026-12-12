export const APP_INFO = Object.freeze({
  name: "SIPANTAS",
  shortName: "SIPANTAS",
  fullName: "Sistem Informasi Pemantauan Harga Pangan Strategis",
  version: "1.0.0",
  description: "Aplikasi pemantauan harga pangan strategis berbasis web untuk mendukung ketahanan pangan daerah.",
  author: "Dinas Ketahanan Pangan",
  tahun: 2026,
});

export const STORAGE_KEYS = Object.freeze({
  pasar: "sipantas_pasar",
  komoditas: "sipantas_komoditas",
  satuan: "sipantas_satuan",
  harga: "sipantas_harga",
  pengaturan: "sipantas_pengaturan",
  session: "sipantas_session",
  seedVersion: "sipantas_seed_version",
});

export const SESSION_KEYS = Object.freeze({
  isLoggedIn: "sipantas_session_is_logged_in",
  username: "sipantas_session_username",
  loginAt: "sipantas_session_login_at",
});

export const ROUTES = Object.freeze({
  dashboard: Object.freeze({
    id: "dashboard",
    label: "Dashboard",
    path: "#/dashboard",
    icon: "dashboard",
  }),
  masterPasar: Object.freeze({
    id: "master-pasar",
    label: "Data Pasar",
    path: "#/master/pasar",
    icon: "store",
  }),
  masterKomoditas: Object.freeze({
    id: "master-komoditas",
    label: "Data Komoditas",
    path: "#/master/komoditas",
    icon: "package",
  }),
  masterSatuan: Object.freeze({
    id: "master-satuan",
    label: "Data Satuan",
    path: "#/master/satuan",
    icon: "ruler",
  }),
  hargaInput: Object.freeze({
    id: "harga-input",
    label: "Input Harga",
    path: "#/harga/input",
    icon: "plus-circle",
  }),
  hargaData: Object.freeze({
    id: "harga-data",
    label: "Data Harga",
    path: "#/harga/data",
    icon: "list",
  }),
  hargaRiwayat: Object.freeze({
    id: "harga-riwayat",
    label: "Riwayat Harga",
    path: "#/harga/riwayat",
    icon: "clock",
  }),
  pemantauanPerubahan: Object.freeze({
    id: "pemantauan-perubahan",
    label: "Perubahan Harga",
    path: "#/pemantauan/perubahan",
    icon: "trending-up",
  }),
  pemantauanPerbandingan: Object.freeze({
    id: "pemantauan-perbandingan",
    label: "Perbandingan Antar-Pasar",
    path: "#/pemantauan/perbandingan",
    icon: "git-compare",
  }),
  importData: Object.freeze({
    id: "import-data",
    label: "Import Data",
    path: "#/import",
    icon: "upload",
  }),
  laporanRekapitulasi: Object.freeze({
    id: "laporan-rekapitulasi",
    label: "Rekapitulasi Harga",
    path: "#/laporan/rekapitulasi",
    icon: "file-text",
  }),
  laporanGrafik: Object.freeze({
    id: "laporan-grafik",
    label: "Grafik Perkembangan Harga",
    path: "#/laporan/grafik",
    icon: "bar-chart-2",
  }),
  pengaturan: Object.freeze({
    id: "pengaturan",
    label: "Pengaturan",
    path: "#/pengaturan",
    icon: "settings",
  }),
  logout: Object.freeze({
    id: "logout",
    label: "Logout",
    path: "#/logout",
    icon: "log-out",
  }),
});

export const MENU_STRUCTURE = Object.freeze([
  Object.freeze({
    id: "menu-dashboard",
    label: "Dashboard",
    icon: "dashboard",
    routeId: "dashboard",
  }),
  Object.freeze({
    id: "menu-master",
    label: "Master Data",
    icon: "database",
    children: Object.freeze([
      Object.freeze({
        id: "menu-master-pasar",
        label: "Data Pasar",
        icon: "store",
        routeId: "master-pasar",
      }),
      Object.freeze({
        id: "menu-master-komoditas",
        label: "Data Komoditas",
        icon: "package",
        routeId: "master-komoditas",
      }),
      Object.freeze({
        id: "menu-master-satuan",
        label: "Data Satuan",
        icon: "ruler",
        routeId: "master-satuan",
      }),
    ]),
  }),
  Object.freeze({
    id: "menu-harga",
    label: "Pengelolaan Harga",
    icon: "tag",
    children: Object.freeze([
      Object.freeze({
        id: "menu-harga-input",
        label: "Input Harga",
        icon: "plus-circle",
        routeId: "harga-input",
      }),
      Object.freeze({
        id: "menu-harga-data",
        label: "Data Harga",
        icon: "list",
        routeId: "harga-data",
      }),
      Object.freeze({
        id: "menu-harga-riwayat",
        label: "Riwayat Harga",
        icon: "clock",
        routeId: "harga-riwayat",
      }),
    ]),
  }),
  Object.freeze({
    id: "menu-pemantauan",
    label: "Pemantauan",
    icon: "activity",
    children: Object.freeze([
      Object.freeze({
        id: "menu-pemantauan-perubahan",
        label: "Perubahan Harga",
        icon: "trending-up",
        routeId: "pemantauan-perubahan",
      }),
      Object.freeze({
        id: "menu-pemantauan-perbandingan",
        label: "Perbandingan Antar-Pasar",
        icon: "git-compare",
        routeId: "pemantauan-perbandingan",
      }),
    ]),
  }),
  Object.freeze({
    id: "menu-import",
    label: "Import Data",
    icon: "upload",
    routeId: "import-data",
  }),
  Object.freeze({
    id: "menu-laporan",
    label: "Laporan",
    icon: "file-text",
    children: Object.freeze([
      Object.freeze({
        id: "menu-laporan-rekapitulasi",
        label: "Rekapitulasi Harga",
        icon: "file-text",
        routeId: "laporan-rekapitulasi",
      }),
      Object.freeze({
        id: "menu-laporan-grafik",
        label: "Grafik Perkembangan Harga",
        icon: "bar-chart-2",
        routeId: "laporan-grafik",
      }),
    ]),
  }),
  Object.freeze({
    id: "menu-pengaturan",
    label: "Pengaturan",
    icon: "settings",
    routeId: "pengaturan",
  }),
  Object.freeze({
    id: "menu-logout",
    label: "Logout",
    icon: "log-out",
    routeId: "logout",
  }),
]);

export const STATUS = Object.freeze({
  AKTIF: Object.freeze({
    value: "aktif",
    label: "Aktif",
    tone: "success",
  }),
  NONAKTIF: Object.freeze({
    value: "nonaktif",
    label: "Nonaktif",
    tone: "muted",
  }),
});

export const CHANGE_STATUS = Object.freeze({
  NAIK: Object.freeze({
    value: "naik",
    label: "Naik",
    tone: "danger",
    sign: "+1",
    color: "#B42318",
  }),
  TURUN: Object.freeze({
    value: "turun",
    label: "Turun",
    tone: "success",
    sign: "-1",
    color: "#15803D",
  }),
  TETAP: Object.freeze({
    value: "tetap",
    label: "Tetap",
    tone: "muted",
    sign: "0",
    color: "#6B7280",
  }),
});

export const THEME = Object.freeze({
  primary: "#1B4332",
  primaryDark: "#081C15",
  primaryLight: "#40916C",
  secondary: "#B7791F",
  accent: "#9A3412",
  background: "#F8FAF9",
  surface: "#FFFFFF",
  border: "#E5E7EB",
  text: "#1F2937",
  textMuted: "#6B7280",
  success: "#15803D",
  warning: "#B45309",
  danger: "#B91C1C",
  info: "#0369A1",
});

export const CHART_COLORS = Object.freeze([
  "#1B4332",
  "#B7791F",
  "#9A3412",
  "#0F766E",
  "#B45309",
  "#4B5563",
  "#15803D",
  "#0369A1",
]);

export const KATEGORI_KOMODITAS = Object.freeze([
  "Beras dan bahan pokok",
  "Minyak dan lemak",
  "Sayuran",
  "Daging dan hasil ternak",
  "Telur dan susu",
  "Ikan dan hasil laut",
  "Perikanan",
  "Bumbu dan rempah",
  "Lainnya",
]);

export const SATUAN_DEFAULT = Object.freeze([
  Object.freeze({ simbol: "Kg", nama: "Kilogram" }),
  Object.freeze({ simbol: "g", nama: "Gram" }),
  Object.freeze({ simbol: "L", nama: "Liter" }),
  Object.freeze({ simbol: "mL", nama: "Mililiter" }),
  Object.freeze({ simbol: "butir", nama: "Butir" }),
  Object.freeze({ simbol: "ikat", nama: "Ikat" }),
  Object.freeze({ simbol: "buah", nama: "Buah" }),
  Object.freeze({ simbol: "ekor", nama: "Ekor" }),
]);

export const SORT_OPTIONS = Object.freeze({
  HARGA_NAMA: Object.freeze({
    value: "nama_asc",
    label: "Nama A-Z",
    field: "nama",
    direction: "asc",
  }),
  HARGA_TANGGAL: Object.freeze({
    value: "tanggal_desc",
    label: "Tanggal Terbaru",
    field: "tanggal",
    direction: "desc",
  }),
  HARGA_NILAI: Object.freeze({
    value: "harga_desc",
    label: "Harga Tertinggi",
    field: "harga",
    direction: "desc",
  }),
  PASAR_NAMA: Object.freeze({
    value: "pasar_asc",
    label: "Pasar A-Z",
    field: "pasar",
    direction: "asc",
  }),
  KOMODITAS_NAMA: Object.freeze({
    value: "komoditas_asc",
    label: "Komoditas A-Z",
    field: "komoditas",
    direction: "asc",
  }),
});

export const PAGINATION = Object.freeze({
  DEFAULT_PAGE: 1,
  DEFAULT_SIZE: 10,
  SIZE_OPTIONS: Object.freeze([10, 25, 50, 100]),
  MAX_VISIBLE_PAGES: 5,
});

export const DATE_FORMAT = Object.freeze({
  INPUT: "YYYY-MM-DD",
  DISPLAY: "DD-MM-YYYY",
  DISPLAY_LONG: "DD MMMM YYYY",
  MONTH_YEAR: "MMMM YYYY",
  LOCALE: "id-ID",
  TIMEZONE: "Asia/Jakarta",
});

export const CURRENCY_FORMAT = Object.freeze({
  CURRENCY: "IDR",
  LOCALE: "id-ID",
  MIN_FRACTION_DIGITS: 0,
  MAX_FRACTION_DIGITS: 0,
  PREFIX: "Rp",
  THOUSAND_SEPARATOR: ".",
});

export const IMPORT_COLUMNS = Object.freeze([
  Object.freeze({
    key: "pasar",
    header: "Pasar",
    required: true,
    validator: null,
    aliases: Object.freeze(["pasar", "nama pasar", "market"]),
  }),
  Object.freeze({
    key: "komoditas",
    header: "Komoditas",
    required: true,
    validator: null,
    aliases: Object.freeze(["komoditas", "nama komoditas", "commodity"]),
  }),
  Object.freeze({
    key: "tanggal",
    header: "Tanggal",
    required: true,
    validator: "date",
    aliases: Object.freeze(["tanggal", "date"]),
  }),
  Object.freeze({
    key: "harga",
    header: "Harga",
    required: true,
    validator: "number",
    aliases: Object.freeze(["harga", "price"]),
  }),
  Object.freeze({
    key: "satuan",
    header: "Satuan",
    required: true,
    validator: null,
    aliases: Object.freeze(["satuan", "unit"]),
  }),
  Object.freeze({
    key: "catatan",
    header: "Catatan",
    required: false,
    validator: null,
    aliases: Object.freeze(["catatan", "keterangan", "note"]),
  }),
]);

export const IMPORT_LIMITS = Object.freeze({
  MAX_ROWS: 5000,
  MAX_FILE_SIZE_MB: 10,
  ALLOWED_EXTENSIONS: Object.freeze([".xlsx", ".xls", ".csv"]),
  PREVIEW_ROWS: 20,
  BATCH_SIZE: 500,
});

export const REPORT_TYPES = Object.freeze([
  Object.freeze({
    id: "laporan-pasar",
    label: "Laporan Harga Berdasarkan Pasar",
    description: "Rekapitulasi harga komoditas pada pasar terpilih.",
    requiresKomoditas: false,
    requiresPasar: true,
    requiresPeriode: true,
  }),
  Object.freeze({
    id: "laporan-komoditas",
    label: "Laporan Harga Berdasarkan Komoditas",
    description: "Rekapitulasi harga satu komoditas di seluruh pasar.",
    requiresKomoditas: true,
    requiresPasar: false,
    requiresPeriode: true,
  }),
  Object.freeze({
    id: "laporan-kecamatan",
    label: "Laporan Harga Berdasarkan Kecamatan",
    description: "Rekapitulasi harga komoditas menurut kecamatan.",
    requiresKomoditas: false,
    requiresPasar: false,
    requiresPeriode: true,
  }),
  Object.freeze({
    id: "laporan-perubahan",
    label: "Laporan Perubahan Harga",
    description: "Perbandingan harga antarperiode pemantauan.",
    requiresKomoditas: true,
    requiresPasar: false,
    requiresPeriode: true,
  }),
  Object.freeze({
    id: "laporan-perbandingan",
    label: "Laporan Perbandingan Harga Antar-Pasar",
    description: "Perbandingan harga komoditas pada beberapa pasar.",
    requiresKomoditas: true,
    requiresPasar: true,
    requiresPeriode: true,
  }),
  Object.freeze({
    id: "laporan-periode",
    label: "Laporan Pemantauan Berdasarkan Periode",
    description: "Rekapitulasi pemantauan harga dalam rentang periode.",
    requiresKomoditas: false,
    requiresPasar: false,
    requiresPeriode: true,
  }),
]);

export const FILE_TYPES = Object.freeze({
  EXCEL: Object.freeze({
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    extension: ".xlsx",
  }),
  CSV: Object.freeze({
    mime: "text/csv",
    extension: ".csv",
  }),
  PDF: Object.freeze({
    mime: "application/pdf",
    extension: ".pdf",
  }),
});

export const VALIDATION_LIMITS = Object.freeze({
  NAMA_MIN: 3,
  NAMA_MAX: 100,
  ALAMAT_MIN: 5,
  ALAMAT_MAX: 255,
  CATATAN_MAX: 500,
  HARGA_MIN: 1,
  HARGA_MAX: 100000000,
  PASSWORD_MIN: 6,
  USERNAME_MIN: 3,
});

export const MESSAGES = Object.freeze({
  AUTH: Object.freeze({
    LOGIN_SUCCESS: "Login berhasil",
    LOGIN_FAILED: "Username atau password salah",
    LOGOUT: "Anda telah keluar dari aplikasi",
    SESSION_EXPIRED: "Sesi Anda telah berakhir",
  }),
  CRUD: Object.freeze({
    SAVE_SUCCESS: "Data berhasil disimpan",
    SAVE_FAILED: "Data gagal disimpan",
    UPDATE_SUCCESS: "Data berhasil diperbarui",
    DELETE_CONFIRM: "Yakin ingin menghapus data ini?",
    DELETE_SUCCESS: "Data berhasil dihapus",
    DELETE_FAILED: "Data gagal dihapus",
  }),
  VALIDATION: Object.freeze({
    REQUIRED: "Kolom ini wajib diisi",
    INVALID_DATE: "Format tanggal tidak valid",
    INVALID_NUMBER: "Nilai harus berupa angka",
    INVALID_RANGE: "Nilai di luar rentang yang diizinkan",
    DUPLICATE_HARGA: "Data harga untuk pasar, komoditas, dan tanggal ini sudah ada",
    DUPLICATE_DATA: "Data sudah terdaftar",
  }),
  IMPORT: Object.freeze({
    SUCCESS: "Import data berhasil",
    PARTIAL: "Import selesai dengan beberapa baris gagal",
    INVALID_FILE: "Format file tidak didukung",
    EMPTY_FILE: "File tidak berisi data",
    ROW_ERROR: "Terdapat baris yang gagal diproses",
  }),
  REPORT: Object.freeze({
    EXPORT_SUCCESS: "Laporan berhasil diekspor",
    EXPORT_FAILED: "Laporan gagal diekspor",
    NO_DATA: "Tidak ada data untuk ditampilkan",
  }),
  GENERAL: Object.freeze({
    EMPTY_STATE: "Belum ada data",
    ERROR: "Terjadi kesalahan",
    LOADING: "Memuat data",
    CONFIRM: "Konfirmasi",
    CANCEL: "Batal",
    SAVE: "Simpan",
    DELETE: "Hapus",
    EDIT: "Ubah",
  }),
});

export const DEFAULT_SETTINGS = Object.freeze({
  appName: "SIPANTAS",
  singkatan: "Sistem Informasi Pemantauan Harga Pangan Strategis",
  versi: "1.0.0",
  instansi: "Dinas Ketahanan Pangan",
  alamatInstansi: "Jl. Jenderal Sudirman No. 1, Medan, Sumatera Utara",
  theme: Object.freeze({
    primary: "#0f766e",
    secondary: "#f59e0b",
    accent: "#2563eb",
  }),
  formatTanggal: "dd-mm-yyyy",
  formatMataUang: "IDR",
});

export const ROLES = Object.freeze({
  ADMIN: Object.freeze({
    value: "admin",
    label: "Administrator",
  }),
});