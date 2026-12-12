import { getAllPasar } from "../services/pasarService.js";
import { getAllKomoditas } from "../services/komoditasService.js";
import { getAllHarga, enrichHargaList } from "../services/hargaService.js";
import { getDashboardStatistik, getDashboardRingkasanHarga } from "../services/monitoringService.js";
import { buildLineConfig, createChart, destroyChart } from "../services/chartService.js";
import { pageHeader, card, stat, table, rupiah, dateText, badge, esc } from "./_shared.js";

let rootNode = null;
function render(root) {
  const markets = getAllPasar();
  const commodities = getAllKomoditas();
  const raw = getAllHarga();
  const rows = enrichHargaList(raw).sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal))).slice(0, 8);
  const summaryResult = getDashboardStatistik();
  const summary = summaryResult && summaryResult.ok ? summaryResult.data : {};
  const changesResult = getDashboardRingkasanHarga();
  const changes = changesResult && changesResult.ok ? changesResult.data : {};
  const increase = changes.naik?.jumlah || 0;
  const decrease = changes.turun?.jumlah || 0;
  const recentRows = rows.map((item) => `<tr><td>${dateText(item.tanggal)}</td><td>${esc(item.pasarNama || "-")}</td><td>${esc(item.komoditasNama || "-")}</td><td class="table-num">${rupiah(item.harga)}</td><td>${esc(item.satuanSimbol || "-")}</td></tr>`);
  root.innerHTML = `<div class="page">${pageHeader("Dashboard", "Ringkasan pemantauan harga pangan strategis.", `<a class="btn btn--primary" href="#/harga/input">+ Input Harga</a>`)}
    <div class="stat-grid stat-grid--cols-4">${stat("Total Pasar", summary.totalPasar ?? markets.length, `${summary.pasarAktif ?? markets.filter(x=>x.status === "aktif").length} pasar aktif`)}${stat("Total Komoditas", summary.totalKomoditas ?? commodities.length, `${summary.komoditasAktif ?? commodities.filter(x=>x.status === "aktif").length} komoditas aktif`)}${stat("Pencatatan Harga", summary.totalPencatatan ?? raw.length, "Seluruh data tersimpan lokal")}${stat("Komoditas Berubah", summary.komoditasBerubah ?? increase + decrease, `${increase} naik · ${decrease} turun`)}</div>
    <div class="dashboard-grid"><div class="dashboard-grid__main">${card("Perkembangan Harga", `<p class="form-hint">Rata-rata harga dari satu komoditas pada beberapa pasar, dikelompokkan berdasarkan tanggal pencatatan.</p><div class="chart-container chart-container--lg"><canvas id="dashboard-chart" aria-label="Grafik perkembangan harga"></canvas></div>`)}</div><div class="dashboard-grid__aside">${card("Ringkasan Perubahan", `<div class="cluster cluster--between"><span>Harga naik</span>${badge(`${increase} data`)}</div><div class="cluster cluster--between"><span>Harga turun</span>${badge(`${decrease} data`)}</div><div class="cluster cluster--between"><span>Harga tetap</span>${badge(`${changes.tetap?.jumlah || 0} data`)}</div><p class="form-hint">Perubahan dihitung dari pencatatan sebelumnya pada pasar dan komoditas yang sama.</p>`)}</div></div>
    ${card("Pencatatan Terbaru", table(["Tanggal", "Pasar", "Komoditas", "Harga", "Satuan"], recentRows, "Belum ada pencatatan harga."), `<a class="btn btn--ghost btn--sm" href="#/harga/data">Lihat semua</a>`)}
    </div>`;
  const commodityCounts = new Map();
  raw.forEach((item) => commodityCounts.set(item.komoditasId, (commodityCounts.get(item.komoditasId) || 0) + 1));
  const chosen = commodities.slice().sort((a, b) => (commodityCounts.get(b.id) || 0) - (commodityCounts.get(a.id) || 0))[0];
  if (chosen) {
    const byDate = new Map();
    raw.filter((item) => item.komoditasId === chosen.id).forEach((item) => {
      const bucket = byDate.get(item.tanggal) || [];
      bucket.push(Number(item.harga) || 0);
      byDate.set(item.tanggal, bucket);
    });
    const labels = [...byDate.keys()].sort().slice(-14);
    const values = labels.map((date) => {
      const set = byDate.get(date) || [];
      return set.length ? Math.round(set.reduce((a, b) => a + b, 0) / set.length) : 0;
    });
    if (labels.length) {
      const config = buildLineConfig({ labels: labels.map(dateText), datasets: [{ label: `${chosen.nama} (${rows.find(x=>x.komoditasId===chosen.id)?.satuanSimbol || "satuan"})`, data: values }] }, { showLegend: true, formatter: (value) => rupiah(value) });
      if (config) createChart("dashboard-chart", config);
    } else {
      const canvas = root.querySelector("#dashboard-chart");
      if (canvas) canvas.parentElement.innerHTML = `<div class="chart-empty">Belum cukup data untuk grafik.</div>`;
    }
  } else {
    const canvas = root.querySelector("#dashboard-chart");
    if (canvas) canvas.parentElement.innerHTML = `<div class="chart-empty">Belum ada data komoditas.</div>`;
  }
}

export default {
  title: "Dashboard",
  subtitle: "Ringkasan informasi harga pangan strategis",
  meta: "Ringkasan",
  mount(root) { rootNode = root; render(root); },
  unmount() { destroyChart("dashboard-chart"); rootNode = null; },
};
