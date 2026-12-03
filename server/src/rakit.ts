import { buatSupabaseAuth } from "./akun";
import { buatApp } from "./app";
import { buatDb } from "./db";
import { env } from "./env";
import { buatXendit } from "./pembayaran";
import { buatFonnte } from "./kirim-otp";

/**
 * App lengkap dari env — dipakai server Bun (`index.ts`) dan route handler
 * Next (`src/lib/api.ts`) supaya keduanya tidak bisa berbeda kabel.
 */
export function rakitApp() {
  /* Tanpa kunci, API tetap jalan tapi pembuatan tagihan menjawab 503.
     Dibiarkan undefined, BUKAN diganti penyedia tiruan: penyedia tiruan di
     produksi akan menandai tagihan lunas tanpa uang yang pernah masuk. */
  const gateway = process.env.XENDIT_SECRET_KEY
    ? buatXendit(process.env.XENDIT_SECRET_KEY, alamatApp())
    : undefined;
  if (!gateway) {
    console.warn(
      "XENDIT_SECRET_KEY belum diisi — pembuatan tagihan akan dijawab 503.",
    );
  }

  /* Sama seperti gateway: tanpa kredensial, pendaftaran dijawab 503 — bukan
     jatuh ke penyedia tiruan. */
  const akun =
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
      ? buatSupabaseAuth(
          process.env.SUPABASE_URL,
          process.env.SUPABASE_SERVICE_ROLE_KEY,
        )
      : undefined;
  if (!akun) {
    console.warn(
      "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diisi — pendaftaran akan dijawab 503.",
    );
  }

  return buatApp(
    buatDb(env.databaseUrl),
    gateway,
    process.env.XENDIT_WEBHOOK_TOKEN,
    akun,
    /* Tanpa keduanya hook menjawab 503 dan Supabase gagal mengirim kode —
       pendaftaran tertahan, bukan diam-diam lolos tanpa verifikasi. */
    {
      rahasia: process.env.SEND_SMS_HOOK_SECRET,
      kirim: process.env.FONNTE_TOKEN
        ? buatFonnte(process.env.FONNTE_TOKEN)
        : undefined,
    },
  );
}

/**
 * Alamat publik aplikasi — tujuan kembali setelah warga menyetujui bayar di
 * aplikasi e-wallet. `APP_URL` menang; di Vercel jatuh ke domain produksi
 * proyeknya (diisi Vercel otomatis), di lokal ke dev server Next.
 */
function alamatApp() {
  if (process.env.APP_URL) return process.env.APP_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL)
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
