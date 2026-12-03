"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Merek } from "./merek";
import { TombolLink } from "./tombol";
import {
  IkonBeranda,
  IkonChannel,
  IkonJadwal,
  IkonPanduan,
  IkonProfil,
} from "./ikon";

const TAB = [
  { href: "/", label: "Beranda", Ikon: IkonBeranda },
  { href: "/jadwal", label: "Jadwal", Ikon: IkonJadwal },
  { href: "/channel", label: "Channel", Ikon: IkonChannel },
  { href: "/panduan", label: "Panduan", Ikon: IkonPanduan },
  { href: "/profil", label: "Profil", Ikon: IkonProfil },
];

/**
 * Satu menu, dua bentuk: tab bawah di HP, sidebar kiri di layar lebar (lg).
 * Satu elemen <nav> saja supaya pembaca layar tidak menemukan dua menu.
 */
function Rangka({ path }: { path: string | null }) {
  return (
    <nav
      aria-label="Menu utama"
      className="sticky bottom-0 z-20 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:order-first lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:gap-6 lg:border-r lg:border-t-0 lg:px-3 lg:py-5"
    >
      <div className="hidden px-2 lg:block">
        <Merek />
      </div>
      <ul className="mx-auto flex max-w-screen-sm lg:mx-0 lg:max-w-none lg:flex-col lg:gap-0.5">
        {TAB.map(({ href, label, Ikon }) => {
          const aktif =
            path === null
              ? false
              : href === "/"
                ? path === "/"
                : path.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={aktif ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-kartu lg:px-3 lg:text-[15px] ${
                  aktif
                    ? "text-hijau lg:bg-hijau-tipis"
                    : "text-ink-3 lg:text-ink-2 lg:hover:bg-paper"
                }`}
              >
                <Ikon className="size-[22px] lg:size-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="hidden px-2 lg:block">
        <TombolLink href="/pesan" lebar>
          Pesan jemput
        </TombolLink>
      </div>
    </nav>
  );
}

/**
 * Menandai tab aktif butuh `usePathname`, dan pada route dinamis nilainya
 * baru ada saat runtime — itu memblokir prerender. Rangka tanpa penanda
 * dipakai sebagai fallback Suspense: bentuknya identik, jadi tidak ada yang
 * bergeser saat penandanya menyusul.
 */
export function TabBawahRangka() {
  return <Rangka path={null} />;
}

export function TabBawah() {
  return <Rangka path={usePathname()} />;
}
