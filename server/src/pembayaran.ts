import { createHash, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";

/**
 * Penyedia pembayaran: Xendit Payments API v3 (`/v3/payment_requests`).
 *
 * Dipisah dari rute dengan alasan yang sama seperti `pengingat.ts` — perakitan
 * permintaan dan pembacaan jawaban bisa diperiksa tanpa memanggil siapa pun,
 * dan rute tidak perlu tahu bentuk JSON Xendit.
 *
 * Payment Request, bukan Invoice: layar bayar warga sudah punya pilihan metode
 * dan kanalnya sendiri, dan Invoice akan menggantinya dengan halaman checkout
 * milik Xendit.
 */

export type PermintaanBayar = {
  /** `code` tagihan kita, dipakai sebagai `reference_id` di Xendit. */
  code: string;
  amount: number;
  method: "qris" | "ewallet" | "va_bank";
  /** "DANA", "BCA", … null untuk QRIS. */
  channel: string | null;
};

export type HasilBayar = {
  /** `payment_request_id` Xendit — dipakai untuk membatalkan tagihan. */
  providerRef: string;
  /** Satu di antaranya terisi, sesuai metodenya. QR berupa data URL PNG. */
  qrUrl: string | null;
  vaNumber: string | null;
  deeplink: string | null;
};

/**
 * Penyedia pembayaran punya dua kerja, bukan satu: menagih, dan MEMATIKAN
 * tagihan yang ditinggalkan. Tanpa yang kedua, kode QRIS dari paket yang sudah
 * tidak dipilih warga tetap bisa dibayar — dan uangnya masuk untuk tagihan
 * yang tidak lagi berlaku.
 */
export type Gateway = {
  tagih: (p: PermintaanBayar) => Promise<HasilBayar>;
  /**
   * Matikan tagihan di sisi penyedia, lewat `providerRef`-nya. `false` = tidak
   * bisa dimatikan (sudah tuntas atau kedaluwarsa di sana), yang bukan
   * kegagalan — tapi pemanggil perlu tahu bedanya dengan "berhasil dimatikan".
   */
  batalkan: (providerRef: string) => Promise<boolean>;
};

/** Ditolak penyedia, atau kanalnya tidak dilayani. */
export class GalatBayar extends Error {
  constructor(
    readonly pesan: string,
    /** true = salah pilihan warga (422), false = penyedia bermasalah (502). */
    readonly salahPilihan = false,
  ) {
    super(pesan);
  }
}

/*
  Kanal yang BENAR-BENAR dilayani lewat Payment Request, bukan sekadar yang
  pernah tampil di layar.

  - GoPay tidak tersedia sebagai e-wallet langsung di Xendit; dibayar dengan
    memindai QRIS.
  - OVO butuh nomor HP akun OVO dan alur notifikasi di aplikasinya — belum
    ada tempatnya di layar bayar, jadi juga lewat QRIS.

  Yang tidak terdaftar DITOLAK, tidak dialihkan diam-diam ke metode lain:
  warga yang menekan "OVO" lalu menerima nomor VA bank akan menganggap
  aplikasinya rusak.
*/
const BANK: Record<string, string> = {
  bca: "BCA_VIRTUAL_ACCOUNT",
  bni: "BNI_VIRTUAL_ACCOUNT",
  bri: "BRI_VIRTUAL_ACCOUNT",
  mandiri: "MANDIRI_VIRTUAL_ACCOUNT",
  permata: "PERMATA_VIRTUAL_ACCOUNT",
  bsi: "BSI_VIRTUAL_ACCOUNT",
  cimb: "CIMB_VIRTUAL_ACCOUNT",
};
const EWALLET: Record<string, string> = {
  dana: "DANA",
  shopeepay: "SHOPEEPAY",
  linkaja: "LINKAJA",
};

/** Nama yang tampil di aplikasi bank saat warga membayar VA. */
const NAMA_TAMPIL = "Pilah Yuk";

/**
 * Badan `POST /v3/payment_requests`. Murni — tidak memanggil apa pun.
 *
 * `kembali` = halaman tujuan setelah warga menyetujui di aplikasi e-wallet.
 */
export function badanPermintaan(
  p: PermintaanBayar,
  kembali = "http://localhost:3000/langganan/status",
): Record<string, unknown> {
  const dasar = {
    reference_id: p.code,
    type: "PAY",
    country: "ID",
    currency: "IDR",
    /* Rupiah penuh — harga paket memang bilangan bulat. */
    request_amount: p.amount,
    capture_method: "AUTOMATIC",
  };
  const kanal = p.channel?.toLowerCase().replace(/\s+/g, "") ?? "";

  if (p.method === "qris") return { ...dasar, channel_code: "QRIS" };

  if (p.method === "ewallet") {
    const kode = EWALLET[kanal];
    if (!kode) {
      throw new GalatBayar(
        `${p.channel} belum bisa dibayar langsung. Pilih QRIS, lalu pindai dari aplikasi ${p.channel}.`,
        true,
      );
    }
    return {
      ...dasar,
      channel_code: kode,
      channel_properties: {
        success_return_url: kembali,
        failure_return_url: kembali,
      },
    };
  }

  const kode = BANK[kanal];
  if (!kode) {
    throw new GalatBayar(
      `Transfer ${p.channel} belum dilayani. Pilih BCA, BNI, BRI, atau Mandiri.`,
      true,
    );
  }
  return {
    ...dasar,
    channel_code: kode,
    channel_properties: { display_name: NAMA_TAMPIL },
  };
}

type Aksi = { type?: string; descriptor?: string; value?: string };

export type JawabanXendit = {
  payment_request_id?: string;
  status?: string;
  actions?: Aksi[];
  failure_code?: string;
  error_code?: string;
  message?: string;
};

/** Instruksi bayar mentah: QR masih berupa teks, belum gambar. */
export type Instruksi = Omit<HasilBayar, "qrUrl"> & { qrString: string | null };

/** Status Payment Request yang berarti "menunggu warga membayar". */
const MENUNGGU = new Set(["REQUIRES_ACTION", "ACCEPTING_PAYMENTS", "PENDING"]);

/**
 * Membaca jawaban Xendit jadi instruksi bayar.
 *
 * Yang diperiksa lebih dulu adalah statusnya, bukan ada-tidaknya nomor VA:
 * permintaan yang langsung FAILED tetap menjawab 20x dengan badan lengkap,
 * jadi hanya membaca aksinya akan membuat tagihan gagal terlihat siap dibayar.
 */
export function bacaJawaban(j: JawabanXendit): Instruksi {
  if (!j.status || !MENUNGGU.has(j.status)) {
    throw new GalatBayar(
      j.failure_code
        ? sebabGagal(j.failure_code)
        : `Pembayaran ditolak penyedia (${j.status ?? "tanpa status"}).`,
    );
  }
  if (!j.payment_request_id) {
    throw new GalatBayar("Penyedia tidak mengembalikan id tagihan.");
  }

  const aksi = (descriptor: string) =>
    j.actions?.find((a) => a.descriptor === descriptor)?.value ?? null;

  return {
    providerRef: j.payment_request_id,
    qrString: aksi("QR_STRING"),
    vaNumber: aksi("VIRTUAL_ACCOUNT_NUMBER"),
    /* Halaman web lebih dulu: ia terbuka di HP maupun laptop, sedangkan
       deeplink hanya berguna kalau aplikasinya terpasang di perangkat itu. */
    deeplink: aksi("WEB_URL") ?? aksi("DEEPLINK_URL"),
  };
}

/** Satu POST ke Xendit. Galat jaringan jadi `GalatBayar` yang aman dibaca warga. */
async function kirimXendit(
  url: string,
  kepala: Record<string, string>,
  badan?: unknown,
) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: kepala,
      body: badan === undefined ? undefined : JSON.stringify(badan),
      signal: AbortSignal.timeout(15_000),
    });
    return { res, j: (await res.json().catch(() => ({}))) as JawabanXendit };
  } catch (e) {
    /* Jaringan/timeout. Pesannya tidak diteruskan ke warga — isinya nama
       host dan jejak internal. */
    throw new GalatBayar(
      e instanceof Error && e.name === "TimeoutError"
        ? "Penyedia pembayaran tidak menjawab. Coba sebentar lagi."
        : "Gagal menghubungi penyedia pembayaran. Coba sebentar lagi.",
    );
  }
}

/**
 * Gateway sungguhan.
 *
 * Kunci rahasia Xendit sendiri yang menentukan mode: `xnd_development_…`
 * menagih di mode Test, `xnd_production_…` menagih uang sungguhan. Tidak ada
 * saklar terpisah yang bisa lupa dipindah.
 */
export function buatXendit(secretKey: string, alamatApp: string): Gateway {
  const dasar = "https://api.xendit.co/v3/payment_requests";
  const kembali = `${alamatApp.replace(/\/$/, "")}/langganan/status`;
  /* Secret key + ":" (sandi kosong), persis seperti yang diminta dokumennya. */
  const kepala = {
    accept: "application/json",
    "content-type": "application/json",
    authorization: `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`,
    "api-version": "2024-11-11",
  };
  const kirim = (url: string, badan?: unknown) =>
    kirimXendit(url, kepala, badan);

  const tagih = async (p: PermintaanBayar): Promise<HasilBayar> => {
    const { res, j } = await kirim(dasar, badanPermintaan(p, kembali));
    if (!res.ok) {
      console.error("Xendit menolak tagihan:", j.error_code, j.message);
      throw new GalatBayar(
        j.error_code === "CHANNEL_NOT_ACTIVATED"
          ? "Metode ini belum aktif. Pilih metode lain atau QRIS."
          : "Penyedia pembayaran menolak tagihan ini. Coba metode lain.",
      );
    }
    const { qrString, ...sisa } = bacaJawaban(j);
    /* Xendit memberi teks QRIS, bukan gambar. Diubah di sini supaya layar
       bayar tetap cukup memasang satu <img>. */
    return {
      ...sisa,
      qrUrl: qrString
        ? await QRCode.toDataURL(qrString, { margin: 1, width: 320 })
        : null,
    };
  };

  /**
   * `POST /v3/payment_requests/{id}/cancel`.
   *
   * Tagihan yang ternyata sudah SUCCEEDED/EXPIRED di sana bukan galat: memang
   * tidak ada lagi yang perlu dimatikan. Jawaban lain yang tidak dikenal
   * dilempar, supaya rute menandai tagihannya untuk ditinjau pengurus.
   */
  const batalkan = async (providerRef: string) => {
    const { res, j } = await kirim(
      `${dasar}/${encodeURIComponent(providerRef)}/cancel`,
    );
    if (res.ok) return j.status === "CANCELED";
    if (res.status === 404) return false;
    throw new GalatBayar(j.message ?? "Gagal membatalkan tagihan di penyedia.");
  };

  return { tagih, batalkan };
}

/* --- webhook ------------------------------------------------------------- */

/**
 * Banding token webhook (`x-callback-token`) dengan token dari dasbor Xendit.
 *
 * Ini SATU-SATUNYA yang membedakan notifikasi dari Xendit dengan satu baris
 * curl dari siapa pun. Tanpa pemeriksaan ini, alamat webhook-nya adalah tombol
 * "tandai langganan saya lunas" yang terbuka di internet.
 *
 * Keduanya di-hash dulu supaya panjangnya sama: `timingSafeEqual` menolak
 * panjang berbeda, dan membandingkan panjang lebih dulu membocorkan panjang
 * token lewat lama waktu.
 */
export function tokenCocok(diterima: string, rahasia: string): boolean {
  const h = (s: string) => createHash("sha256").update(s, "utf8").digest();
  return timingSafeEqual(h(diterima), h(rahasia));
}

export type ArtiNotifikasi =
  | { jadi: "paid" }
  | { jadi: "pending" }
  | { jadi: "failed" | "expired"; sebab: string };

const HABIS = "Waktu pembayaran habis.";

/** Kode kegagalan Xendit → kalimat yang bisa dibaca warga di riwayat. */
function sebabGagal(kode?: string): string {
  switch (kode) {
    case "INSUFFICIENT_BALANCE":
      return "Saldo tidak cukup.";
    case "USER_DECLINED_PAYMENT":
    case "USER_DID_NOT_AUTHORIZE_THE_PAYMENT":
      return "Pembayaran dibatalkan di aplikasi.";
    case "PAYMENT_REQUEST_EXPIRED":
    case "EXPIRED":
      return HABIS;
    default:
      return "Pembayaran tidak berhasil.";
  }
}

/**
 * Arti satu notifikasi `payment.*` bagi tagihan kita.
 *
 * Lunas HANYA dari `payment.capture` berstatus SUCCEEDED. `payment.authorization`
 * (dana ditahan, belum ditarik) dan event lain belum keputusan yang boleh
 * menggerakkan langganan.
 */
// craftsman-ignore PARAM001 -- tiga parameter; pemeriksa ikut menghitung tipe kembalian
export function artiNotifikasi(
  event: string,
  statusBayar: string,
  failureCode?: string,
): ArtiNotifikasi {
  if (event === "payment.capture" && statusBayar === "SUCCEEDED") {
    return { jadi: "paid" };
  }
  if (event === "payment.failure" || statusBayar === "FAILED") {
    const sebab = sebabGagal(failureCode);
    return { jadi: sebab === HABIS ? "expired" : "failed", sebab };
  }
  return { jadi: "pending" };
}
