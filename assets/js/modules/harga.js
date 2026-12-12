import { getAllHarga, enrichHargaList, getHargaById, createHarga, updateHarga, deleteHarga, getRiwayatHarga } from "../services/hargaService.js";
import { getAllPasar } from "../services/pasarService.js";
import { getAllKomoditas } from "../services/komoditasService.js";
import { getAllSatuan } from "../services/satuanService.js";
import { pageHeader, card, stat, table, textField, selectField, formValues, notify, badge, rupiah, dateText, esc } from "./shared.js";
let rootNode=null,editingId=null,keyword="";
function currentRoute(){return window.location.hash.includes("/harga/input")?"input":window.location.hash.includes("/harga/riwayat")?"riwayat":"data";}
function formMarkup(record,markets,commodities,units){return `<section class="card"><div class="card-header"><h3 class="card-title">${record?"Ubah Pencatatan Harga":"Form Input Harga"}</h3></div><div class="card-body"><form data-form="harga"><div class="form-row form-row--3">${selectField("Pasar","pasarId",markets.filter(x=>x.status==="aktif").map(x=>({value:x.id,label:x.nama})),record?.pasarId||"")}${selectField("Komoditas","komoditasId",commodities.filter(x=>x.status==="aktif").map(x=>({value:x.id,label:x.nama})),record?.komoditasId||"")}${textField("Tanggal","tanggal",record?.tanggal||new Date().toISOString().slice(0,10),{type:"date"})}${textField("Harga","harga",record?.harga??"",{type:"number",min:1,step:1})}${selectField("Satuan","satuanId",units.filter(x=>x.status==="aktif").map(x=>({value:x.id,label:`${x.nama} (${x.simbol})`})),record?.satuanId||"")}${textField("Catatan","catatan",record?.catatan||"",{required:false,placeholder:"Catatan tambahan (opsional)"})}</div><div class="form-actions"><button class="btn btn--primary" type="submit">Simpan Harga</button><button class="btn btn--ghost" type="button" data-action="cancel">Batal</button></div></form></div></section>`;}
function render(){if(!rootNode)return;const route=currentRoute(),markets=getAllPasar(),commodities=getAllKomoditas(),units=getAllSatuan(),raw=getAllHarga(),all=enrichHargaList(raw);const record=editingId?getHargaById(editingId):null;let content="";if(route==="input"){content= formMarkup(record,markets,commodities,units);}else if(route==="riwayat"){const rows=getRiwayatHarga({}).filter(x=>`${x.pasarNama} ${x.komoditasNama}`.toLowerCase().includes(keyword.toLowerCase())).map(x=>`<tr><td>${dateText(x.tanggal)}</td><td>${esc(x.pasarNama||"-")}</td><td>${esc(x.komoditasNama||"-")}</td><td>${rupiah(x.harga)}</td><td>${esc(x.satuanSimbol||"-")}</td><td>${esc(x.catatan||"-")}</td></tr>`);content=card("Riwayat Pencatatan Harga",`<div class="filter-bar"><div class="filter-item"><input class="input" type="search" data-search value="${esc(keyword)}" placeholder="Cari pasar atau komoditas..."></div></div>${table(["Tanggal","Pasar","Komoditas","Harga","Satuan","Catatan"],rows)}`);}else{const rows=all.filter(x=>`${x.pasarNama} ${x.komoditasNama}`.toLowerCase().includes(keyword.toLowerCase())).map(x=>`<tr><td>${dateText(x.tanggal)}</td><td>${esc(x.pasarNama||"-")}</td><td>${esc(x.komoditasNama||"-")}</td><td><strong>${rupiah(x.harga)}</strong></td><td>${esc(x.satuanSimbol||"-")}</td><td>${esc(x.catatan||"-")}</td><td><div class="table-actions"><button class="btn btn--ghost btn--sm" data-action="edit" data-id="${esc(x.id)}">Ubah</button><button class="btn btn--danger btn--sm" data-action="delete" data-id="${esc(x.id)}">Hapus</button></div></td></tr>`);content=card("Data Harga",`<div class="filter-bar"><div class="filter-item"><input class="input" type="search" data-search value="${esc(keyword)}" placeholder="Cari pasar atau komoditas..."></div></div>${table(["Tanggal","Pasar","Komoditas","Harga","Satuan","Catatan","Aksi"],rows)}`);}
const title=route==="input"?"Input Harga":route==="riwayat"?"Riwayat Harga":"Data Harga";rootNode.innerHTML=`<div class="page">${pageHeader(title,route==="input"?"Catat harga komoditas pada pasar dan tanggal tertentu.":route==="riwayat"?"Telusuri catatan harga yang sudah tersimpan.":"Lihat dan kelola seluruh pencatatan harga.",route==="input"?"":`<a class="btn btn--primary" href="#/harga/input">+ Input Harga</a>`)}${route==="input"?content:`<div class="stat-grid stat-grid--cols-4">${stat("Total Pencatatan",raw.length)}${stat("Pasar Tercatat",new Set(raw.map(x=>x.pasarId)).size)}${stat("Komoditas Tercatat",new Set(raw.map(x=>x.komoditasId)).size)}${stat("Tanggal Pencatatan",new Set(raw.map(x=>x.tanggal)).size)}</div>${content}`}</div>`;}
function click(e){const b=e.target.closest("[data-action]");if(!b)return;const a=b.dataset.action;if(a==="cancel"){editingId=null;window.location.hash="#/harga/data";render();}else if(a==="edit"){editingId=b.dataset.id;window.location.hash="#/harga/input";render();}else if(a==="delete"&&confirm("Hapus pencatatan harga ini?")){const r=deleteHarga(b.dataset.id);notify(r.ok?"Pencatatan dihapus.":r.error,r.ok?"success":"danger");render();}}
function change(e){if(e.target.name!=="komoditasId")return;const commodity=getAllKomoditas().find(x=>x.id===e.target.value);const unit=rootNode.querySelector('[name="satuanId"]');if(commodity&&unit)unit.value=commodity.satuanId||"";}
function submit(e) {
  if (!e.target.matches('[data-form="harga"]')) return;
  e.preventDefault();

  console.log("1. SUBMIT MASUK");

  const v = formValues(e.target);
  v.harga = Number(v.harga);

  console.log("2. DATA FORM:", v);

  const r = editingId ? updateHarga(editingId, v) : createHarga(v);

  console.log("DETAIL ERROR:", r.errors);
  console.log("ERROR UTAMA:", r.error);
  console.log("3. HASIL SERVICE:", r);

  if (r.ok) {
    notify("Pencatatan harga berhasil disimpan.");
    editingId = null;
    window.location.hash = "#/harga/data";
    render();
  } else {
    notify(
      Object.values(r.errors || {})[0] || r.error || "Gagal menyimpan harga.",
      "danger"
    );
  }
}
function input(e){if(e.target.matches("[data-search]")){keyword=e.target.value;const p=e.target.selectionStart;render();const el=rootNode.querySelector("[data-search]");el?.focus();el?.setSelectionRange(p,p);}}
export default{title:"Pengelolaan Harga",subtitle:"Input, data, dan riwayat harga",meta:"Harga Pangan",mount(root){rootNode=root;render();root.addEventListener("click",click);root.addEventListener("submit",submit);root.addEventListener("input",input);root.addEventListener("change",change);},unmount(){rootNode?.removeEventListener("click",click);rootNode?.removeEventListener("submit",submit);rootNode?.removeEventListener("input",input);rootNode?.removeEventListener("change",change);rootNode=null;editingId=null;}};
