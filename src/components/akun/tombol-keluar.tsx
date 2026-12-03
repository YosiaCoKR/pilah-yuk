"use client";

import { useState } from "react";
import { kirim } from "@/lib/kirim";
import { Tombol } from "../tombol";

/**
 * Keluar sungguhan: sesi dicabut di Supabase dan cookie-nya dihapus
 * (`/api/akun/keluar`, lihat src/lib/api.ts), baru pindah halaman.
 */
export function TombolKeluar() {
  const [sedang, setSedang] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function keluar() {
    setSedang(true);
    setGalat(null);
    const h = await kirim("POST", "/api/akun/keluar");
    if (!h.ok) {
      setSedang(false);
      return setGalat(h.pesan);
    }
    /* Muat ulang penuh, bukan router.push: cache router di browser masih
       menyimpan Beranda milik sesi lama. Tanpa sesi, `/` jadi landing page. */
    window.location.replace("/");
  }

  return (
    <div className="space-y-2">
      {galat && (
        <p role="alert" className="text-center text-[13px] text-alarm">
          {galat}
        </p>
      )}
      <Tombol
        type="button"
        varian="garis"
        lebar
        onClick={keluar}
        disabled={sedang}
      >
        {sedang ? "Keluar…" : "Keluar"}
      </Tombol>
    </div>
  );
}
