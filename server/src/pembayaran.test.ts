/**
 * Perakitan permintaan & pembacaan jawaban Xendit Payments API v3.
 *
 * Bentuk jawaban di bawah mengikuti contoh di dokumen Xendit
 * (docs.xendit.co/apidocs/create-payment-request): instruksi bayar ada di
 * `actions[]` dan dibedakan lewat `descriptor`, bukan lewat nama kolom.
 *
 * Jalankan: npm run test:bayar
 */
import assert from "node:assert/strict";
import {
  GalatBayar,
  artiNotifikasi,
  bacaJawaban,
  badanPermintaan,
  tokenCocok,
} from "./pembayaran";
import { lulus } from "./test/bantu";

const dasar = { code: "PY-INV-4712", amount: 45_000 } as const;
const KEMBALI = "https://pilah.test/langganan/status";
const umum = {
  reference_id: "PY-INV-4712",
  type: "PAY",
  country: "ID",
  currency: "IDR",
  request_amount: 45_000,
  capture_method: "AUTOMATIC",
};

/* --- badan permintaan --- */
assert.deepEqual(badanPermintaan({ ...dasar, method: "qris", channel: null }), {
  ...umum,
  channel_code: "QRIS",
});
lulus("qris: channel QRIS, reference_id = kode tagihan");

assert.deepEqual(
  badanPermintaan({ ...dasar, method: "va_bank", channel: "BCA" }),
  {
    ...umum,
    channel_code: "BCA_VIRTUAL_ACCOUNT",
    channel_properties: { display_name: "Pilah Yuk" },
  },
);
assert.equal(
  badanPermintaan({ ...dasar, method: "va_bank", channel: "Mandiri" })
    .channel_code,
  "MANDIRI_VIRTUAL_ACCOUNT",
);
lulus("va bank: BCA & Mandiri terpetakan ke kode kanal Xendit");

assert.deepEqual(
  badanPermintaan(
    { ...dasar, method: "ewallet", channel: "ShopeePay" },
    KEMBALI,
  ),
  {
    ...umum,
    channel_code: "SHOPEEPAY",
    channel_properties: {
      success_return_url: KEMBALI,
      failure_return_url: KEMBALI,
    },
  },
);
lulus("e-wallet: membawa alamat kembali ke aplikasi setelah disetujui");

/* Kanal yang tidak dilayani ditolak, TIDAK dialihkan diam-diam: warga yang
   menekan "OVO" lalu menerima nomor VA bank akan menganggap aplikasinya
   rusak. */
for (const [method, channel] of [
  ["ewallet", "GoPay"],
  ["ewallet", "OVO"],
  ["va_bank", "Jago"],
] as const) {
  assert.throws(
    () => badanPermintaan({ ...dasar, method, channel }),
    (e: unknown) => e instanceof GalatBayar && e.salahPilihan,
    `${channel} harus ditolak sebagai salah pilihan, bukan dialihkan`,
  );
}
lulus("GoPay, OVO, bank tak dikenal → ditolak sebagai salah pilihan");

/* --- jawaban --- */
assert.deepEqual(
  bacaJawaban({
    payment_request_id: "pr-90392f42-d98a-49ef-a7f3-abcezas123",
    status: "ACCEPTING_PAYMENTS",
    actions: [
      {
        type: "PRESENT_TO_CUSTOMER",
        descriptor: "VIRTUAL_ACCOUNT_NUMBER",
        value: "1251255",
      },
    ],
  }),
  {
    providerRef: "pr-90392f42-d98a-49ef-a7f3-abcezas123",
    qrString: null,
    vaNumber: "1251255",
    deeplink: null,
  },
);
lulus("jawaban VA: nomor terbaca dari actions[]");

assert.equal(
  bacaJawaban({
    payment_request_id: "pr-1",
    status: "REQUIRES_ACTION",
    actions: [
      {
        type: "PRESENT_TO_CUSTOMER",
        descriptor: "QR_STRING",
        value: "00020101021226",
      },
    ],
  }).qrString,
  "00020101021226",
);
lulus("jawaban QRIS: teks QR terbaca");

/* Web lebih dulu dari deeplink: laptop tidak bisa membuka deeplink. */
assert.equal(
  bacaJawaban({
    payment_request_id: "pr-2",
    status: "REQUIRES_ACTION",
    actions: [
      {
        type: "REDIRECT_CUSTOMER",
        descriptor: "DEEPLINK_URL",
        value: "dana://x",
      },
      { type: "REDIRECT_CUSTOMER", descriptor: "WEB_URL", value: "https://x" },
    ],
  }).deeplink,
  "https://x",
);
lulus("jawaban e-wallet: WEB_URL dipilih sebelum DEEPLINK_URL");

/* Permintaan yang langsung GAGAL tetap dijawab dengan badan lengkap. Hanya
   membaca aksinya akan membuat tagihan gagal terlihat siap dibayar. */
assert.throws(
  () =>
    bacaJawaban({
      payment_request_id: "pr-3",
      status: "FAILED",
      failure_code: "INSUFFICIENT_BALANCE",
      actions: [{ descriptor: "VIRTUAL_ACCOUNT_NUMBER", value: "1251255" }],
    }),
  (e: unknown) =>
    e instanceof GalatBayar && !e.salahPilihan && /[Ss]aldo/.test(e.pesan),
  "status FAILED harus jadi galat walau nomor VA-nya ada",
);
assert.throws(
  () => bacaJawaban({ status: "REQUIRES_ACTION" }),
  GalatBayar,
  "tanpa payment_request_id tagihan tidak bisa dibatalkan nanti",
);
lulus("FAILED & tanpa payment_request_id → galat, bukan tagihan siap bayar");

/* --- webhook --- */
assert.equal(tokenCocok("rahasia", "rahasia"), true);
assert.equal(tokenCocok("rahasi", "rahasia"), false, "beda panjang tetap aman");
assert.equal(tokenCocok("", "rahasia"), false);
lulus("token webhook: hanya yang persis sama yang cocok");

assert.deepEqual(artiNotifikasi("payment.capture", "SUCCEEDED"), {
  jadi: "paid",
});
assert.deepEqual(artiNotifikasi("payment.authorization", "AUTHORIZED"), {
  jadi: "pending",
});
assert.deepEqual(
  artiNotifikasi("payment.failure", "FAILED", "INSUFFICIENT_BALANCE"),
  { jadi: "failed", sebab: "Saldo tidak cukup." },
);
assert.equal(
  artiNotifikasi("payment.failure", "FAILED", "PAYMENT_REQUEST_EXPIRED").jadi,
  "expired",
);
lulus(
  "arti notifikasi: capture → lunas, authorization → menunggu, failure → gagal",
);

console.log("\nSemua pemeriksaan penyedia pembayaran lulus.");
