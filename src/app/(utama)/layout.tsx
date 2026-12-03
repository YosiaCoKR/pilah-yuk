import { Suspense } from "react";
import { Memuat } from "@/components/memuat";
import { TabBawah, TabBawahRangka } from "@/components/tab-bawah";

/* HP: konten lalu tab bawah. lg: sidebar kiri (lihat TabBawah) + konten
   yang lebih lebar, cukup untuk dua kolom selebar layar HP di Beranda. */
export default function UtamaLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <div className="mx-auto w-full max-w-screen-sm flex-1 px-4 pb-8 pt-4 lg:max-w-3xl lg:px-8 lg:pb-12 lg:pt-8">
        <Suspense fallback={<Memuat />}>{children}</Suspense>
      </div>
      <Suspense fallback={<TabBawahRangka />}>
        <TabBawah />
      </Suspense>
    </div>
  );
}
