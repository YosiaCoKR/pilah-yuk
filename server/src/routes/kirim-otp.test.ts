/**
 * Hook kirim kode WhatsApp: pintu yang dipanggil Supabase Auth.
 *
 * Yang dijaga: tanda tangan palsu atau kiriman lama yang diputar ulang tidak
 * boleh membuat kita mengirim WhatsApp ke nomor mana pun; dan kegagalan Fonnte
 * harus sampai ke Supabase sebagai galat, bukan "sukses" yang menelan kodenya.
 *
 * Jalankan: npm run test:otp
 */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { lulus } from "../test/bantu";
import { ruteKirimOtp } from "./kirim-otp";

/* Bentuk rahasia persis seperti dari dasbor Supabase. */
const KUNCI = Buffer.from("kunci-rahasia-uji-32-byte-panjangnya!").toString(
  "base64",
);
const RAHASIA = `v1,whsec_${KUNCI}`;

const isi = JSON.stringify({
  user: { id: "u1", phone: "6281234567890" },
  sms: { otp: "561166" },
});

function tandai(
  badan: string,
  ts = Math.floor(Date.now() / 1000),
  id = "msg_1",
) {
  const sig = createHmac("sha256", Buffer.from(KUNCI, "base64"))
    .update(`${id}.${ts}.${badan}`)
    .digest("base64");
  return {
    "webhook-id": id,
    "webhook-timestamp": String(ts),
    "webhook-signature": `v1,${sig}`,
  };
}

function siapkan(kirim?: (n: string, p: string) => Promise<void>) {
  const terkirim: { nomor: string; pesan: string }[] = [];
  const app = ruteKirimOtp(
    RAHASIA,
    kirim ??
      (async (nomor, pesan) => {
        terkirim.push({ nomor, pesan });
      }),
  );
  const panggil = async (badan: string, kepala: Record<string, string>) => {
    const res = await app.handle(
      new Request("http://local/webhook/kirim-otp", {
        method: "POST",
        /* Supabase mengirim JSON; badannya tetap harus dibaca mentah. */
        headers: { "content-type": "application/json", ...kepala },
        body: badan,
      }),
    );
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  return { panggil, terkirim };
}

{
  const { panggil, terkirim } = siapkan();
  const r = await panggil(isi, tandai(isi));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, {});
  assert.equal(terkirim.length, 1);
  assert.equal(terkirim[0].nomor, "6281234567890");
  assert.match(terkirim[0].pesan, /^561166 adalah kode verifikasi/);
  assert.match(terkirim[0].pesan, /Jangan berikan kode ini/);
  lulus("tanda tangan sah → kode dikirim ke nomor itu, kode di awal pesan");
}

{
  const { panggil, terkirim } = siapkan();
  /* Badan diubah setelah ditandatangani: nomor korban diganti. */
  const palsu = isi.replace("6281234567890", "6289999999999");
  let r = await panggil(palsu, tandai(isi));
  assert.equal(r.status, 401);
  r = await panggil(isi, {});
  assert.equal(r.status, 401, "tanpa header tanda tangan");
  r = await panggil(isi, {
    ...tandai(isi),
    "webhook-signature": "v1,AAAA",
  });
  assert.equal(r.status, 401);
  assert.equal(terkirim.length, 0, "tidak ada WhatsApp untuk yang tidak sah");
  lulus(
    "badan diubah / tanpa tanda tangan / tanda tangan palsu → 401, nol kiriman",
  );
}

{
  const { panggil, terkirim } = siapkan();
  const sejamLalu = Math.floor(Date.now() / 1000) - 3600;
  const r = await panggil(isi, tandai(isi, sejamLalu));
  assert.equal(r.status, 401, "kiriman lama yang diputar ulang ditolak");
  assert.equal(terkirim.length, 0);
  lulus("timestamp lebih dari 5 menit → 401 (anti putar ulang)");
}

{
  /* Rahasia sedang diganti: header memuat dua tanda tangan. */
  const { panggil, terkirim } = siapkan();
  const k = tandai(isi);
  const r = await panggil(isi, {
    ...k,
    "webhook-signature": `v1,bukanyangini ${k["webhook-signature"]}`,
  });
  assert.equal(r.status, 200);
  assert.equal(terkirim.length, 1);
  lulus("beberapa tanda tangan di header → cukup satu yang cocok");
}

{
  const { panggil } = siapkan(async () => {
    throw new Error("device disconnected");
  });
  const r = await panggil(isi, tandai(isi));
  assert.equal(r.status, 502, "Supabase harus tahu kodenya tidak terkirim");
  assert.equal(r.body.error.http_code, 502);
  lulus("Fonnte gagal → 502 berformat galat hook Supabase");
}

{
  const { panggil } = siapkan();
  const tanpaKode = JSON.stringify({ user: { phone: "62812" }, sms: {} });
  const r = await panggil(tanpaKode, tandai(tanpaKode));
  assert.equal(r.status, 422);
  lulus("hook tanpa kode → 422");
}

{
  const app = ruteKirimOtp(undefined, undefined);
  const res = await app.handle(
    new Request("http://local/webhook/kirim-otp", {
      method: "POST",
      headers: { "content-type": "application/json", ...tandai(isi) },
      body: isi,
    }),
  );
  assert.equal(res.status, 503);
  lulus("tanpa rahasia / tanpa token Fonnte → 503 (gagal tertutup)");
}

console.log("\nSemua pemeriksaan hook kirim kode lulus.");
