import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Kode verifikasi akun lewat WhatsApp (Fonnte), dipanggil oleh Supabase Auth.
 *
 * Supabase tetap yang membuat, menyimpan, dan memeriksa kodenya — alur daftar
 * dan lupa sandi di `akun.ts` tidak berubah. Lewat "Send SMS Hook", Supabase
 * tidak mengirim SMS sendiri melainkan memanggil endpoint kita dengan nomor
 * dan kodenya; kita yang meneruskannya ke WhatsApp.
 */

/** Kirim satu pesan ke nomor E.164 tanpa "+" (mis. 6281234567890). */
export type PengirimPesan = (nomor: string, pesan: string) => Promise<void>;

/** Lima menit, sama dengan toleransi bawaan Standard Webhooks. */
const TOLERANSI_DETIK = 5 * 60;

/**
 * Periksa tanda tangan Standard Webhooks dari Supabase Auth Hook.
 *
 * Tanpa ini, alamat hook adalah layanan kirim-WhatsApp gratis ke nomor mana
 * pun, atas nama dan biaya kita.
 *
 * `rahasia` = nilai dari dasbor Supabase, bentuknya `v1,whsec_<base64>`.
 * Tanda tangannya HMAC-SHA256 atas `{id}.{timestamp}.{badan mentah}`; header
 * `webhook-signature` bisa memuat beberapa (`v1,<sig> v1,<sig>`) saat rahasia
 * sedang diganti.
 */
export function tandaTanganSah(
  rahasia: string,
  kepala: {
    id?: string;
    timestamp?: string;
    signature?: string;
  },
  badan: string,
  sekarangDetik = Math.floor(Date.now() / 1000),
): boolean {
  const { id, timestamp, signature } = kepala;
  if (!id || !timestamp || !signature) return false;

  /* Kiriman lama yang direkam lalu diputar ulang ditolak. */
  const ts = Number(timestamp);
  if (!Number.isInteger(ts) || Math.abs(sekarangDetik - ts) > TOLERANSI_DETIK)
    return false;

  const kunci = Buffer.from(rahasia.replace(/^v1,whsec_/, ""), "base64");
  const harap = createHmac("sha256", kunci)
    .update(`${id}.${timestamp}.${badan}`)
    .digest();

  return signature.split(" ").some((bagian) => {
    const [versi, sig] = bagian.split(",");
    if (versi !== "v1" || !sig) return false;
    const diterima = Buffer.from(sig, "base64");
    return diterima.length === harap.length && timingSafeEqual(diterima, harap);
  });
}

/**
 * Isi pesan WhatsApp. Kodenya di depan supaya terbaca di notifikasi tanpa
 * membuka aplikasi, dan peringatannya menyebut modus penipuan yang paling
 * sering: orang yang mengaku petugas lalu meminta kodenya.
 */
export const pesanKode = (kode: string) =>
  `${kode} adalah kode verifikasi Pilah Yuk kamu.\n\nJangan berikan kode ini ke siapa pun, termasuk yang mengaku petugas atau pengurus RW.`;

/** Nomor dari Supabase ("+62812…" atau "62812…") → hanya angka. */
export const nomorWa = (phone: string) => phone.replace(/\D/g, "");

/**
 * Pengirim sungguhan lewat Fonnte (`POST https://api.fonnte.com/send`).
 *
 * `countryCode: "0"` mematikan penyaringan nomor Fonnte: nomornya sudah utuh
 * dengan kode negara, jadi tidak boleh diubah lagi.
 */
export function buatFonnte(token: string): PengirimPesan {
  return async (nomor, pesan) => {
    const isi = new FormData();
    isi.append("target", nomor);
    isi.append("message", pesan);
    isi.append("countryCode", "0");

    const res = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: { authorization: token },
      body: isi,
      signal: AbortSignal.timeout(10_000),
    });
    const j = (await res.json().catch(() => ({}))) as {
      status?: boolean | string;
      reason?: string;
    };
    /* Fonnte menjawab 200 juga untuk kegagalan; yang menentukan `status`. */
    if (!res.ok || (j.status !== true && j.status !== "success")) {
      throw new Error(`Fonnte menolak: ${j.reason ?? res.status}`);
    }
  };
}
