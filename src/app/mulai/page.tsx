import Link from "next/link";
import { ChipSampah, Kartu, Perforasi } from "@/components/primitif";
import { TombolLink } from "@/components/tombol";
import { Merek } from "@/components/merek";
import { PilahGulir } from "@/components/landing/pilah-gulir";

export const metadata = {
  title: "Pilah Yuk — sampah rumahmu dijemput di jam yang kamu pilih",
};

/* Urutan sungguhan dari pesan sampai diangkut — karena itu bernomor. */
const LANGKAH = [
  {
    judul: "Pesan jemput",
    isi: "Pilih alamat, jenis sampah, dan jamnya. Sekali saja, atau jadikan jadwal rutin tiap minggu.",
  },
  {
    judul: "Petugas RW datang",
    isi: "Pesananmu diterima petugas channel RT/RW sesuai alamat. Pengingat masuk sebelum mereka tiba.",
  },
  {
    judul: "Pantau, lalu nilai",
    isi: "Statusnya berubah langsung di layar sampai sampah terangkut. Setelah itu, beri ulasan untuk petugasnya.",
  },
];

const PENGURUS = [
  "Umumkan jadwal angkut ke semua warga channel sekaligus.",
  "Setujui warga yang minta bergabung sesuai alamat rumahnya.",
  "Diskusi warga di satu tempat, tidak tenggelam di grup WhatsApp.",
];

/** Display face di lebar penuh: papan pengumuman, bukan brosur. */
const LEBAR = { fontStretch: "125%" } as const;
const JUDUL =
  "font-display text-[clamp(1.7rem,3.4vw,2.6rem)] font-extrabold leading-tight";

/**
 * Landing page untuk tamu. `src/proxy.ts` menampilkannya di `/` bagi yang
 * belum masuk; yang sudah masuk langsung melihat Beranda.
 */
export default function Mulai() {
  return (
    <div className="min-h-dvh">
      <Atas />
      <main>
        <PilahGulir />
        <CaraKerja />
        <UntukPengurus />
        <Ajakan />
      </main>
      <Kaki />
    </div>
  );
}

function Atas() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 lg:px-8">
        <Merek />
        <nav aria-label="Halaman" className="flex items-center gap-1">
          <a
            href="#cara"
            className="hidden rounded-kartu px-3 py-2 text-[14px] font-semibold text-ink-2 hover:text-ink md:block"
          >
            Cara kerja
          </a>
          <a
            href="#pengurus"
            className="hidden rounded-kartu px-3 py-2 text-[14px] font-semibold text-ink-2 hover:text-ink md:block"
          >
            Untuk pengurus
          </a>
          <TombolLink href="/masuk" varian="halus" className="min-h-11">
            Masuk
          </TombolLink>
          <TombolLink href="/daftar" className="min-h-11">
            Daftar
          </TombolLink>
        </nav>
      </div>
    </header>
  );
}

function CaraKerja() {
  return (
    <section
      id="cara"
      aria-labelledby="judul-cara"
      className="scroll-mt-4 border-t border-line bg-card"
    >
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-20 lg:px-8 lg:py-24">
        <div>
          <h2 id="judul-cara" style={LEBAR} className={JUDUL}>
            Dari pesan sampai diangkut
          </h2>
          <ol className="mt-10 space-y-10">
            {LANGKAH.map((l, i) => (
              <li key={l.judul} className="relative pt-5">
                {/* Garisnya tergambar mengikuti scroll (CSS, lihat globals). */}
                <span
                  aria-hidden
                  className="garis-gulir absolute inset-x-0 top-0 h-0.5 bg-ink"
                />
                <div className="flex gap-5">
                  <span className="angka w-8 shrink-0 text-[40px] font-extrabold leading-none text-hijau">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-[18px] font-bold">{l.judul}</p>
                    <p className="mt-1.5 max-w-[46ch] text-[15px] leading-relaxed text-ink-2">
                      {l.isi}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="lg:sticky lg:top-24 lg:self-start lg:pt-16">
          <TiketContoh />
        </div>
      </div>
    </section>
  );
}

function UntukPengurus() {
  return (
    <section
      id="pengurus"
      aria-labelledby="judul-pengurus"
      className="scroll-mt-4 border-t border-line"
    >
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-20">
        <div>
          <h2 id="judul-pengurus" style={LEBAR} className={JUDUL}>
            Untuk pengurus RT/RW
          </h2>
          <p className="mt-2 max-w-[46ch] text-[15px] leading-relaxed text-ink-2">
            Setiap RW punya channel sendiri. Pesanan warga masuk ke sana sesuai
            alamat, dan pengurus memegang jadwal serta anggotanya.
          </p>
          <TombolLink href="/daftar" varian="garis" className="mt-6">
            Daftar sebagai pengurus
          </TombolLink>
        </div>
        <ul className="divide-y divide-line self-start rounded-kartu border border-line bg-card">
          {PENGURUS.map((p) => (
            <li key={p} className="flex gap-3 p-4 text-[15px] leading-snug">
              <span
                aria-hidden
                className="mt-1.5 size-2 shrink-0 rounded-full bg-hijau"
              />
              {p}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Ajakan() {
  return (
    <section className="bg-ink text-paper">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 md:flex-row md:items-center lg:px-8">
        <div>
          <h2 style={LEBAR} className={JUDUL}>
            Mulai dari satu jemput.
          </h2>
          <p className="mt-1 text-[15px] opacity-80">
            Daftar cukup nama, nomor HP, dan kata sandi.
          </p>
        </div>
        <TombolLink href="/daftar" className="min-h-13 px-6 text-[16px]">
          Daftar sekarang
        </TombolLink>
      </div>
    </section>
  );
}

function Kaki() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-[13px] text-ink-2 lg:px-8">
      <p>Pilah Yuk, angkut sampah RT/RW.</p>
      <nav aria-label="Tautan bawah" className="flex gap-4">
        <Link href="/bantuan" className="hover:text-ink">
          Pusat bantuan
        </Link>
        <Link href="/masuk" className="hover:text-ink">
          Masuk
        </Link>
      </nav>
    </footer>
  );
}

/** Bentuk yang sama dengan KartuJemput di Beranda — yang nanti warga lihat. */
function TiketContoh() {
  return (
    <figure className="mx-auto w-full max-w-sm lg:w-96">
      <Kartu className="overflow-hidden">
        <div className="flex items-start justify-between gap-3 p-5 pb-4">
          <div>
            <p className="text-[13px] font-semibold text-ink-2">
              Jemput berikutnya
            </p>
            <p className="angka mt-1 text-[40px] font-extrabold leading-[1.05]">
              Kamis
            </p>
            <p className="angka text-[19px] font-bold leading-tight text-ink-2 sm:text-[22px]">
              14 Des, 07.00–09.00
            </p>
          </div>
          <span className="shrink-0 rounded-kartu bg-hijau-tipis px-2 py-1 text-[12px] font-semibold text-hijau">
            Dijadwalkan
          </span>
        </div>
        <div className="py-1">
          <Perforasi />
        </div>
        <div className="space-y-3 p-5 pt-4">
          <div>
            <p className="text-[15px] font-semibold">Rumah</p>
            <p className="text-[13px] leading-snug text-ink-2">
              Jl. Melati No. 12, RT 03/RW 07
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <ChipSampah jenis="organik" ukuran="sm" />
            <ChipSampah jenis="plastik" ukuran="sm" />
            <span className="inline-flex items-center rounded-kartu border border-line bg-paper px-2 py-0.5 text-[12px] font-medium text-ink-2">
              Jadwal rutin
            </span>
          </div>
        </div>
      </Kartu>
      <figcaption className="mt-3 text-center text-[13px] text-ink-3">
        Contoh tiket jemput di Beranda
      </figcaption>
    </figure>
  );
}
