"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { TombolLink } from "@/components/tombol";
import { WASTE_CATEGORIES, WASTE_COLOR } from "@/lib/mock";

/* three.js hanya dimuat di halaman ini, dan hanya di browser. */
const AdeganPilah = dynamic(
  () => import("./adegan-pilah").then((m) => m.AdeganPilah),
  { ssr: false },
);

/* Sama dengan MULAI_JENIS/TUTUP_MULAI di adegan-pilah. Disalin, bukan
   di-import, supaya three.js tidak ikut ke bundel awal halaman. */
const MULAI_JENIS = [0.16, 0.33, 0.5, 0.67];
const HERO_SAMPAI = 0.1;
const SELESAI = 0.88;

/** -1 = pembuka, 0..3 = jenis yang sudah terpilah, 4 = semua terpilah. */
function tahapDari(p: number) {
  if (p < HERO_SAMPAI) return -1;
  if (p >= SELESAI) return 4;
  let t = 0;
  MULAI_JENIS.forEach((m, i) => {
    if (p >= m + 0.06) t = i;
  });
  return t;
}

const LEBAR = { fontStretch: "125%" } as const;

/**
 * Pembuka + puncak halaman: satu layar yang ditahan selama beberapa tinggi
 * layar. Sampah campur di atas empat tong terbang ke tongnya masing-masing
 * mengikuti scroll, sementara teks di sebelahnya menyebut jenis yang sedang
 * dipilah.
 *
 * Gerak dikurangi: tidak ada yang ditahan — teks pembuka dan daftar jenis
 * mengalir biasa, adegannya langsung di keadaan akhir.
 */
export function PilahGulir() {
  const seksi = useRef<HTMLElement>(null);
  const progres = useRef(0);
  const [tahap, setTahap] = useState(-1);

  useEffect(() => {
    const el = seksi.current;
    if (!el) return;
    /* Gerak dikurangi: adegan langsung di akhir; teksnya sudah tampil
       semua lewat varian motion-reduce di CSS. */
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      progres.current = 1;
      return;
    }
    const hitung = () => {
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      progres.current = p;
      setTahap(tahapDari(p));
    };
    hitung();
    addEventListener("scroll", hitung, { passive: true });
    addEventListener("resize", hitung);
    return () => {
      removeEventListener("scroll", hitung);
      removeEventListener("resize", hitung);
    };
  }, []);

  const pembuka = tahap === -1;

  return (
    <section
      ref={seksi}
      aria-labelledby="judul-utama"
      className="relative h-[420vh] motion-reduce:h-auto"
    >
      <div className="sticky top-0 flex h-dvh flex-col overflow-hidden motion-reduce:static motion-reduce:h-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center">
        <div className="relative order-2 mx-auto w-full max-w-xl flex-1 px-4 lg:order-1 lg:ml-auto lg:mr-0 lg:max-w-[38rem] lg:flex-none lg:px-8 lg:pl-[max(2rem,calc((100vw-72rem)/2+2rem))]">
          <Pembuka tampil={pembuka} />
          <DaftarJenis tahap={tahap} tampil={!pembuka} />
        </div>
        <div className="relative order-1 h-[46dvh] shrink-0 lg:order-2 lg:h-dvh">
          <AdeganPilah progres={progres} />
        </div>
      </div>
    </section>
  );
}

/* Panel teks bertumpuk di tempat yang sama, bergantian tampil. */
const PANEL =
  "transition-[opacity,transform] duration-500 ease-out motion-safe:absolute motion-safe:inset-x-4 motion-safe:top-0 motion-safe:lg:inset-x-8 motion-safe:lg:top-1/2 motion-reduce:pb-12";
/* Posisi tiap keadaan hanya saat gerak boleh — kalau tidak, kelas lg:
   menang atas motion-reduce: dan panelnya tergeser keluar layar. */
const TAMPIL = "visible opacity-100 motion-safe:lg:-translate-y-1/2";

function Pembuka({ tampil }: { tampil: boolean }) {
  return (
    <div
      className={`${PANEL} ${tampil ? TAMPIL : "motion-safe:invisible motion-safe:-translate-y-4 motion-safe:opacity-0 motion-safe:lg:-translate-y-[60%]"}`}
    >
      <h1
        id="judul-utama"
        style={LEBAR}
        className="font-display text-[clamp(2.1rem,4.6vw,3.7rem)] font-extrabold leading-[0.98] tracking-[-0.02em]"
      >
        Sampah rumahmu dijemput, di jam yang kamu pilih.
      </h1>
      <p className="mt-4 max-w-[44ch] text-[16px] leading-relaxed text-ink-2 lg:mt-5 lg:text-[17px]">
        Pesan jemput dari HP, petugas RW datang ke depan rumah. Pilah di rumah,
        sisanya biar kami yang angkut.
      </p>
      <div className="mt-6 flex flex-wrap gap-2 lg:mt-8">
        <TombolLink href="/daftar" className="min-h-13 px-6 text-[16px]">
          Daftar pakai nomor HP
        </TombolLink>
        <TombolLink
          href="/masuk"
          varian="garis"
          className="min-h-13 px-6 text-[16px]"
        >
          Masuk
        </TombolLink>
      </div>
    </div>
  );
}

function DaftarJenis({ tahap, tampil }: { tahap: number; tampil: boolean }) {
  return (
    <div
      className={`${PANEL} ${tampil ? TAMPIL : "motion-safe:invisible motion-safe:translate-y-4 motion-safe:opacity-0 motion-safe:lg:-translate-y-[40%]"}`}
    >
      <h2
        style={LEBAR}
        className="font-display text-[clamp(1.6rem,3vw,2.4rem)] font-extrabold leading-tight"
      >
        Empat tong, satu kebiasaan
      </h2>
      <ul className="mt-4 space-y-2.5 lg:mt-6 lg:space-y-3">
        {WASTE_CATEGORIES.map((k, i) => {
          const masuk = tahap >= i;
          return (
            <li
              key={k.key}
              className={`flex gap-3 transition-opacity duration-500 motion-reduce:opacity-100 ${masuk ? "opacity-100" : "opacity-30"}`}
            >
              <span
                aria-hidden
                className="mt-1 h-auto w-1.5 shrink-0 origin-top rounded-full transition-transform duration-500"
                style={{
                  background: WASTE_COLOR[k.key],
                  transform: `scaleY(${masuk ? 1 : 0.3})`,
                }}
              />
              <span>
                <span className="block text-[17px] font-bold lg:text-[19px]">
                  {k.name}
                  <span className="font-semibold text-ink-2">
                    {", "}
                    {k.description.toLowerCase()}
                  </span>
                </span>
                <span className="block text-[14px] leading-snug text-ink-2">
                  {k.handlingTip}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p
        className={`mt-5 text-[15px] font-semibold transition-opacity duration-500 motion-reduce:opacity-100 lg:mt-7 ${tahap === 4 ? "opacity-100" : "opacity-0"}`}
      >
        Terpilah. Petugas tinggal mengangkut, yang terpilah bisa langsung didaur
        ulang.
      </p>
    </div>
  );
}
