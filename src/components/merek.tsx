import Link from "next/link";
import { WASTE_COLOR } from "@/lib/mock";
import type { WasteKey } from "@/lib/types";

const URUT: WasteKey[] = ["organik", "plastik", "kertas", "campuran"];

/** Wordmark: empat titik warna tong di depan nama — kode pilah itu sendiri. */
export function Merek({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-kartu py-1"
      aria-label="Pilah Yuk, ke halaman utama"
    >
      <span aria-hidden className="grid grid-cols-2 gap-0.5">
        {URUT.map((k) => (
          <span
            key={k}
            className="size-2 rounded-full"
            style={{ background: WASTE_COLOR[k] }}
          />
        ))}
      </span>
      <span
        style={{ fontStretch: "125%" }}
        className="font-display text-[18px] font-extrabold tracking-[-0.01em]"
      >
        Pilah Yuk
      </span>
    </Link>
  );
}
