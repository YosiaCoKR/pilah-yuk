import type { ReactNode } from "react";
import { Merek } from "../merek";
import { WASTE_CATEGORIES, WASTE_COLOR } from "@/lib/mock";

/**
 * Rangka layar akun (masuk, daftar, lupa sandi).
 *
 * HP: isinya apa adanya. lg: panel merek di kiri, form di kanan dengan lebar
 * selebar layar HP — form satu kolom tidak boleh melar selebar monitor.
 */
export function RangkaAkun({ children }: { children: ReactNode }) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="hidden flex-col justify-between bg-ink p-10 text-paper lg:flex">
        <Merek />
        <div>
          <p
            style={{ fontStretch: "125%" }}
            className="max-w-[16ch] font-display text-[44px] font-extrabold leading-[1.02] tracking-[-0.02em]"
          >
            Sampah rumahmu dijemput, di jam yang kamu pilih.
          </p>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[14px] opacity-85">
            {WASTE_CATEGORIES.map((k) => (
              <li key={k.key} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-2.5 rounded-full"
                  style={{ background: WASTE_COLOR[k.key] }}
                />
                {k.name}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <div className="lg:mx-auto lg:w-full lg:max-w-md lg:self-center lg:py-10">
        {children}
      </div>
    </div>
  );
}
