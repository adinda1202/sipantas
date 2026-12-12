function submit(e) {
  if (!e.target.matches('[data-form="harga"]')) return;
  e.preventDefault();

  try {
    const v = formValues(e.target);
    v.harga = Number(v.harga);

    const r = editingId
      ? updateHarga(editingId, v)
      : createHarga(v);

    console.log("HASIL:", r);

    if (r.ok) {
      notify("Pencatatan harga berhasil disimpan.");
      editingId = null;
      window.location.hash = "#/harga/data";
      render();
    } else {
      notify(
        Object.values(r.errors || {})[0] ||
        r.error ||
        "Gagal menyimpan harga.",
        "danger"
      );
    }
  } catch (error) {
    console.error("ERROR SIMPAN HARGA:", error);
    notify(error.message || "Terjadi kesalahan saat menyimpan.", "danger");
  }
}
