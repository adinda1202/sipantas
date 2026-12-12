import { MESSAGES, CHANGE_STATUS } from "../data/constants.js";
import { getStatistikPasar } from "./pasarService.js";
import {
  getStatistikKomoditas,
  getKomoditasOptions,
} from "./komoditasService.js";
import { getStatistikSatuan } from "./satuanService.js";
import {
  getHargaTerbaru,
  getStatistikHarga,
  getPerubahanHarga,
  getRingkasanPerubahan,
  getKomoditasDenganPerubahan,
  getWaktuPembaruanTerakhir,
  getGrafikPerkembangan,
  getGrafikPerubahan,
} from "./hargaService.js";
import { sortBy, addDays } from "../utils/helpers.js";

const MSG_ERROR =
  (MESSAGES.GENERAL && MESSAGES.GENERAL.ERROR) || "Terjadi kesalahan";

const TOP_ITEMS_LIMIT = 5;
const MAX_LIMIT_TERBARU = 20;

function tanggalHariIni() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toDDMMYYYY(iso) {
  if (typeof iso !== "string") {
    return "";
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);

  if (!match) {
    return "";
  }

  return `${match[3]}-${match[2]}-${match[1]}`;
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function okResult(data) {
  return { ok: true, error: null, errors: {}, data };
}

function failResult(error) {
  return { ok: false, error: error || MSG_ERROR, errors: {}, data: null };
}

function isKnownMode(mode) {
  return (
    mode === MONITORING_PERIODE.HARIAN ||
    mode === MONITORING_PERIODE.MINGGUAN ||
    mode === MONITORING_PERIODE.BULANAN ||
    mode === MONITORING_PERIODE.KUSTOM
  );
}

function buildPeriodeValue(mode, tanggalStart, tanggalEnd) {
  return {
    mode,
    tanggalStart,
    tanggalEnd,
    label: getPeriodeLabel({ mode, tanggalStart, tanggalEnd }),
  };
}

export const MONITORING_DEFAULTS = Object.freeze({
  LIMIT_TERBARU: 5,
  LIMIT_BERMASALAH: 5,
  DEFAULT_RANGE_DAYS: 30,
});

export const MONITORING_PERIODE = Object.freeze({
  HARIAN: "harian",
  MINGGUAN: "mingguan",
  BULANAN: "bulanan",
  KUSTOM: "kustom",
});

export const MONITORING_WIDGET = Object.freeze([
  "statistik-pasar",
  "statistik-komoditas",
  "statistik-harga",
  "statistik-perubahan",
  "waktu-pembaruan",
  "ringkasan-naik",
  "ringkasan-turun",
  "ringkasan-tetap",
  "pencatatan-terbaru",
  "komoditas-bermasalah",
]);

export function getDefaultPeriode() {
  const end = tanggalHariIni();
  const start = addDays(end, -MONITORING_DEFAULTS.DEFAULT_RANGE_DAYS + 1);

  return {
    mode: MONITORING_PERIODE.BULANAN,
    tanggalStart: start,
    tanggalEnd: end,
  };
}

export function getPeriodeOptions() {
  return [
    { value: MONITORING_PERIODE.HARIAN, label: "Hari Ini" },
    { value: MONITORING_PERIODE.MINGGUAN, label: "7 Hari Terakhir" },
    { value: MONITORING_PERIODE.BULANAN, label: "30 Hari Terakhir" },
    { value: MONITORING_PERIODE.KUSTOM, label: "Rentang Kustom" },
  ];
}

export function normalizePeriode(periode) {
  const safe = periode && typeof periode === "object" ? periode : {};
  const mode = isKnownMode(safe.mode)
    ? safe.mode
    : MONITORING_PERIODE.BULANAN;

  const today = tanggalHariIni();

  if (mode === MONITORING_PERIODE.HARIAN) {
    return {
      mode,
      tanggalStart: today,
      tanggalEnd: today,
    };
  }

  if (mode === MONITORING_PERIODE.MINGGUAN) {
    return {
      mode,
      tanggalStart: addDays(today, -6),
      tanggalEnd: today,
    };
  }

  if (mode === MONITORING_PERIODE.BULANAN) {
    return {
      mode,
      tanggalStart: addDays(today, -MONITORING_DEFAULTS.DEFAULT_RANGE_DAYS + 1),
      tanggalEnd: today,
    };
  }

  const start =
    typeof safe.tanggalStart === "string" ? safe.tanggalStart.trim() : "";
  const end =
    typeof safe.tanggalEnd === "string" ? safe.tanggalEnd.trim() : "";

  if (start === "" || end === "") {
    return {
      mode: MONITORING_PERIODE.BULANAN,
      tanggalStart: addDays(today, -MONITORING_DEFAULTS.DEFAULT_RANGE_DAYS + 1),
      tanggalEnd: today,
    };
  }

  if (start > end) {
    return {
      mode: MONITORING_PERIODE.KUSTOM,
      tanggalStart: end,
      tanggalEnd: start,
    };
  }

  return {
    mode: MONITORING_PERIODE.KUSTOM,
    tanggalStart: start,
    tanggalEnd: end,
  };
}

export function getPeriodeLabel(periode) {
  const normalized = normalizePeriode(periode);

  if (normalized.mode === MONITORING_PERIODE.HARIAN) {
    return "Hari Ini";
  }

  if (normalized.mode === MONITORING_PERIODE.MINGGUAN) {
    return "7 Hari Terakhir";
  }

  if (normalized.mode === MONITORING_PERIODE.BULANAN) {
    return "30 Hari Terakhir";
  }

  return `${toDDMMYYYY(normalized.tanggalStart)} s/d ${toDDMMYYYY(normalized.tanggalEnd)}`;
}

export function getDashboardStatistik(periode) {
  try {
    const normalized = normalizePeriode(periode);

    const pasarStat = getStatistikPasar() || {};
    const komoditasStat = getStatistikKomoditas() || {};
    const satuanStat = getStatistikSatuan() || {};
    const hargaStat = getStatistikHarga() || {};

    const perubahan =
      getKomoditasDenganPerubahan({
        tanggalStart: normalized.tanggalStart,
        tanggalEnd: normalized.tanggalEnd,
      }) || {};

    const naikIds = asArray(perubahan.naik);
    const turunIds = asArray(perubahan.turun);
    const berubahSet = new Set();

    for (const id of naikIds) {
      if (typeof id === "string" && id !== "") {
        berubahSet.add(id);
      }
    }

    for (const id of turunIds) {
      if (typeof id === "string" && id !== "") {
        berubahSet.add(id);
      }
    }

    const waktuPembaruan = getWaktuPembaruanTerakhir();

    return okResult({
      totalPasar:
        typeof pasarStat.total === "number" ? pasarStat.total : 0,
      pasarAktif:
        typeof pasarStat.aktif === "number" ? pasarStat.aktif : 0,
      totalKomoditas:
        typeof komoditasStat.total === "number" ? komoditasStat.total : 0,
      komoditasAktif:
        typeof komoditasStat.aktif === "number" ? komoditasStat.aktif : 0,
      totalSatuan:
        typeof satuanStat.total === "number" ? satuanStat.total : 0,
      totalPencatatan:
        typeof hargaStat.total === "number" ? hargaStat.total : 0,
      komoditasBerubah: berubahSet.size,
      hargaTertinggi: hargaStat.hargaTertinggi || null,
      hargaTerendah: hargaStat.hargaTerendah || null,
      rataRata:
        typeof hargaStat.rataRata === "number" ? hargaStat.rataRata : 0,
      waktuPembaruan:
        typeof waktuPembaruan === "string" ? waktuPembaruan : "",
      periode: buildPeriodeValue(
        normalized.mode,
        normalized.tanggalStart,
        normalized.tanggalEnd,
      ),
    });
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getDashboardRingkasanHarga(periode) {
  try {
    const normalized = normalizePeriode(periode);

    const ringkasan =
      getRingkasanPerubahan({
        tanggalStart: normalized.tanggalStart,
        tanggalEnd: normalized.tanggalEnd,
      }) || {};

    const naik = asArray(ringkasan.naik);
    const turun = asArray(ringkasan.turun);
    const tetap = asArray(ringkasan.tetap);

    const topNaik = sortBy(naik, "persentase", "desc").slice(
      0,
      TOP_ITEMS_LIMIT,
    );
    const topTurun = sortBy(turun, "persentase", "asc").slice(
      0,
      TOP_ITEMS_LIMIT,
    );
    const topTetap = sortBy(tetap, "komoditasNama", "asc").slice(
      0,
      TOP_ITEMS_LIMIT,
    );

    const total =
      typeof ringkasan.total === "number"
        ? ringkasan.total
        : naik.length + turun.length + tetap.length;

    return okResult({
      naik: { jumlah: naik.length, items: topNaik },
      turun: { jumlah: turun.length, items: topTurun },
      tetap: { jumlah: tetap.length, items: topTetap },
      total,
      periode: buildPeriodeValue(
        normalized.mode,
        normalized.tanggalStart,
        normalized.tanggalEnd,
      ),
    });
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getDashboardPencatatanTerbaru(limit) {
  try {
    const safeLimit =
      Number.isInteger(limit) && limit > 0
        ? Math.min(limit, MAX_LIMIT_TERBARU)
        : MONITORING_DEFAULTS.LIMIT_TERBARU;

    const data = asArray(getHargaTerbaru(safeLimit));

    return okResult(data);
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getDashboardKomoditasBermasalah(periode, limit) {
  try {
    const normalized = normalizePeriode(periode);

    const safeLimit =
      Number.isInteger(limit) && limit > 0
        ? limit
        : MONITORING_DEFAULTS.LIMIT_BERMASALAH;

    const ringkasan =
      getRingkasanPerubahan({
        tanggalStart: normalized.tanggalStart,
        tanggalEnd: normalized.tanggalEnd,
      }) || {};

    const combined = [...asArray(ringkasan.naik), ...asArray(ringkasan.turun)];

    const sorted = combined.slice().sort((a, b) => {
      const aVal = Math.abs(
        a && typeof a.persentase === "number" ? a.persentase : 0,
      );
      const bVal = Math.abs(
        b && typeof b.persentase === "number" ? b.persentase : 0,
      );
      return bVal - aVal;
    });

    return okResult(sorted.slice(0, safeLimit));
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getDashboardPayload(periode) {
  try {
    const normalized = normalizePeriode(periode);

    const statistik = getDashboardStatistik(normalized);
    const ringkasanHarga = getDashboardRingkasanHarga(normalized);
    const pencatatanTerbaru = getDashboardPencatatanTerbaru();
    const komoditasBermasalah = getDashboardKomoditasBermasalah(normalized);

    const statData =
      statistik.ok && statistik.data ? statistik.data : {};

    const ringkasanData =
      ringkasanHarga.ok && ringkasanHarga.data
        ? ringkasanHarga.data
        : {
            naik: { jumlah: 0, items: [] },
            turun: { jumlah: 0, items: [] },
            tetap: { jumlah: 0, items: [] },
            total: 0,
          };

    const pencatatanData =
      pencatatanTerbaru.ok && Array.isArray(pencatatanTerbaru.data)
        ? pencatatanTerbaru.data
        : [];

    const bermasalahData =
      komoditasBermasalah.ok && Array.isArray(komoditasBermasalah.data)
        ? komoditasBermasalah.data
        : [];

    return okResult({
      periode: buildPeriodeValue(
        normalized.mode,
        normalized.tanggalStart,
        normalized.tanggalEnd,
      ),
      statistik: statData,
      ringkasanHarga: ringkasanData,
      pencatatanTerbaru: pencatatanData,
      komoditasBermasalah: bermasalahData,
      waktuPembaruan:
        typeof statData.waktuPembaruan === "string"
          ? statData.waktuPembaruan
          : "",
      widget: [...MONITORING_WIDGET],
    });
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getMonitoringPerubahan(periode) {
  try {
    const normalized = normalizePeriode(periode);

    const rows = asArray(
      getPerubahanHarga({
        tanggalStart: normalized.tanggalStart,
        tanggalEnd: normalized.tanggalEnd,
      }),
    );

    let naik = 0;
    let turun = 0;
    let tetap = 0;

    for (const row of rows) {
      if (!row || typeof row.status !== "string") {
        continue;
      }

      if (row.status === CHANGE_STATUS.NAIK.value) {
        naik += 1;
      } else if (row.status === CHANGE_STATUS.TURUN.value) {
        turun += 1;
      } else if (row.status === CHANGE_STATUS.TETAP.value) {
        tetap += 1;
      }
    }

    return okResult({
      periode: buildPeriodeValue(
        normalized.mode,
        normalized.tanggalStart,
        normalized.tanggalEnd,
      ),
      rows,
      total: rows.length,
      ringkasan: { naik, turun, tetap },
    });
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getMonitoringPerubahanRingkas(periode) {
  try {
    const result = getMonitoringPerubahan(periode);

    if (!result.ok) {
      return result;
    }

    const rows = asArray(result.data.rows);
    const naikSet = new Set();
    const turunSet = new Set();
    const tetapSet = new Set();

    for (const row of rows) {
      if (!row || typeof row.komoditasNama !== "string") {
        continue;
      }

      const name = row.komoditasNama.trim();

      if (name === "") {
        continue;
      }

      if (row.status === CHANGE_STATUS.NAIK.value) {
        naikSet.add(name);
      } else if (row.status === CHANGE_STATUS.TURUN.value) {
        turunSet.add(name);
      } else if (row.status === CHANGE_STATUS.TETAP.value) {
        tetapSet.add(name);
      }
    }

    const sortNames = (arr) =>
      arr.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

    return okResult({
      naik: {
        jumlah: result.data.ringkasan.naik,
        komoditas: sortNames([...naikSet]),
      },
      turun: {
        jumlah: result.data.ringkasan.turun,
        komoditas: sortNames([...turunSet]),
      },
      tetap: {
        jumlah: result.data.ringkasan.tetap,
        komoditas: sortNames([...tetapSet]),
      },
    });
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getMonitoringPerubahanDetail(periode) {
  try {
    const result = getMonitoringPerubahan(periode);

    if (!result.ok) {
      return result;
    }

    const rows = asArray(result.data.rows);

    const detailed = rows.map((row) => ({
      pasarId: typeof row.pasarId === "string" ? row.pasarId : "",
      pasarNama: typeof row.pasarNama === "string" ? row.pasarNama : "",
      komoditasId:
        typeof row.komoditasId === "string" ? row.komoditasId : "",
      komoditasNama:
        typeof row.komoditasNama === "string" ? row.komoditasNama : "",
      satuanId: typeof row.satuanId === "string" ? row.satuanId : "",
      satuanSimbol:
        typeof row.satuanSimbol === "string" ? row.satuanSimbol : "",
      tanggalSebelum:
        typeof row.tanggalSebelum === "string" ? row.tanggalSebelum : "",
      tanggalTerbaru:
        typeof row.tanggalTerbaru === "string" ? row.tanggalTerbaru : "",
      hargaSebelum:
        typeof row.hargaSebelum === "number" ? row.hargaSebelum : 0,
      hargaTerbaru:
        typeof row.hargaTerbaru === "number" ? row.hargaTerbaru : 0,
      selisih: typeof row.selisih === "number" ? row.selisih : 0,
      persentase:
        typeof row.persentase === "number" ? row.persentase : 0,
      status: typeof row.status === "string" ? row.status : "",
    }));

    return okResult(detailed);
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getMonitoringFilterOptions() {
  return {
    periode: getPeriodeOptions(),
    komoditas: asArray(getKomoditasOptions()),
    status: [
      { value: CHANGE_STATUS.NAIK.value, label: "Naik" },
      { value: CHANGE_STATUS.TURUN.value, label: "Turun" },
      { value: CHANGE_STATUS.TETAP.value, label: "Tetap" },
    ],
  };
}

export function getMonitoringGrafikPerkembangan(filters) {
  try {
    const safe = filters && typeof filters === "object" ? filters : {};
    const normalized = normalizePeriode(safe.periode);

    const grafik =
      getGrafikPerkembangan({
        komoditasId:
          typeof safe.komoditasId === "string" ? safe.komoditasId : "",
        pasarId: typeof safe.pasarId === "string" ? safe.pasarId : "",
        tanggalStart: normalized.tanggalStart,
        tanggalEnd: normalized.tanggalEnd,
      }) || {};

    return okResult({
      labels: asArray(grafik.labels),
      datasets: asArray(grafik.datasets),
    });
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getMonitoringGrafikPerubahan(periode) {
  try {
    const normalized = normalizePeriode(periode);

    const grafik =
      getGrafikPerubahan({
        tanggalStart: normalized.tanggalStart,
        tanggalEnd: normalized.tanggalEnd,
      }) || {};

    return okResult({
      labels: asArray(grafik.labels),
      datasets: asArray(grafik.datasets),
    });
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getMonitoringStatusSistem() {
  try {
    const hargaStat = getStatistikHarga() || {};
    const pasarStat = getStatistikPasar() || {};
    const komoditasStat = getStatistikKomoditas() || {};
    const satuanStat = getStatistikSatuan() || {};
    const waktuPembaruan = getWaktuPembaruanTerakhir();

    return okResult({
      waktuPembaruan:
        typeof waktuPembaruan === "string" ? waktuPembaruan : "",
      totalPencatatan:
        typeof hargaStat.total === "number" ? hargaStat.total : 0,
      totalPasar:
        typeof pasarStat.total === "number" ? pasarStat.total : 0,
      totalKomoditas:
        typeof komoditasStat.total === "number" ? komoditasStat.total : 0,
      totalSatuan:
        typeof satuanStat.total === "number" ? satuanStat.total : 0,
      modeData: "simulasi",
      sumberData: "localStorage",
    });
  } catch {
    return failResult(MSG_ERROR);
  }
}

export function getMonitoringIndicatorSummary(periode) {
  try {
    const normalized = normalizePeriode(periode);

    const komoditasStat = getStatistikKomoditas() || {};
    const pasarStat = getStatistikPasar() || {};

    const perubahan = getMonitoringPerubahan(normalized);
    const ringkas = getMonitoringPerubahanRingkas(normalized);

    const totalPencatatan =
      perubahan.ok && perubahan.data && typeof perubahan.data.total === "number"
        ? perubahan.data.total
        : 0;

    const ringkasData =
      ringkas.ok && ringkas.data
        ? ringkas.data
        : {
            naik: { jumlah: 0, komoditas: [] },
            turun: { jumlah: 0, komoditas: [] },
            tetap: { jumlah: 0, komoditas: [] },
          };

    return okResult({
      totalKomoditasDipantau:
        typeof komoditasStat.aktif === "number" ? komoditasStat.aktif : 0,
      totalPasarDipantau:
        typeof pasarStat.aktif === "number" ? pasarStat.aktif : 0,
      totalPencatatanDalamPeriode: totalPencatatan,
      komoditasNaik:
        ringkasData.naik && typeof ringkasData.naik.jumlah === "number"
          ? ringkasData.naik.jumlah
          : 0,
      komoditasTurun:
        ringkasData.turun && typeof ringkasData.turun.jumlah === "number"
          ? ringkasData.turun.jumlah
          : 0,
      komoditasTetap:
        ringkasData.tetap && typeof ringkasData.tetap.jumlah === "number"
          ? ringkasData.tetap.jumlah
          : 0,
    });
  } catch {
    return failResult(MSG_ERROR);
  }
}