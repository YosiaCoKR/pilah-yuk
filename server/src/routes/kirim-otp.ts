import { Elysia, status, t } from "elysia";
import {
  nomorWa,
  pesanKode,
  tandaTanganSah,
  type PengirimPesan,
} from "../kirim-otp";

type Hook = { user?: { phone?: string }; sms?: { otp?: string } };

/* Bentuk galat yang dibaca Supabase Auth dari HTTP hook. */
const galat = (kode: 401 | 422 | 502 | 503, pesan: string) =>
  status(kode, { error: { http_code: kode, message: pesan } });

/**
 * Supabase Auth "Send SMS Hook" → WhatsApp.
 *
 * Seperti webhook bayar: pintu publik tanpa `auth` warga. Yang
 * menggantikannya adalah tanda tangan Standard Webhooks, diperiksa atas badan
 * MENTAH — karena itu `parse: "text"`; JSON yang sudah diurai lalu dirangkai
 * ulang belum tentu sama byte-nya dengan yang ditandatangani.
 */
export const ruteKirimOtp = (rahasia?: string, kirim?: PengirimPesan) =>
  new Elysia({ prefix: "/webhook" }).post(
    "/kirim-otp",
    async ({ body, headers }) => {
      /* Gagal tertutup: tanpa rahasia tidak ada yang bisa diperiksa, tanpa
         pengirim tidak ada yang bisa dikirim. */
      if (!rahasia || !kirim) {
        return galat(503, "Pengiriman kode WhatsApp belum tersambung.");
      }
      const sah = tandaTanganSah(
        rahasia,
        {
          id: headers["webhook-id"],
          timestamp: headers["webhook-timestamp"],
          signature: headers["webhook-signature"],
        },
        body,
      );
      if (!sah) return galat(401, "Tanda tangan tidak sah.");

      let isi: Hook;
      try {
        isi = JSON.parse(body) as Hook;
      } catch {
        return galat(422, "Badan hook bukan JSON.");
      }
      const nomor = nomorWa(isi.user?.phone ?? "");
      const kode = isi.sms?.otp ?? "";
      if (!nomor || !/^\d{4,10}$/.test(kode)) {
        return galat(422, "Nomor atau kode tidak ada di hook.");
      }

      try {
        await kirim(nomor, pesanKode(kode));
      } catch (e) {
        /* Nomor tidak ikut dicatat — log bukan tempat menyimpan nomor warga. */
        console.error("Kode WhatsApp gagal dikirim:", (e as Error).message);
        return galat(502, "Kode belum bisa dikirim lewat WhatsApp.");
      }
      return {};
    },
    { parse: "text", body: t.String({ maxLength: 20_000 }) },
  );
