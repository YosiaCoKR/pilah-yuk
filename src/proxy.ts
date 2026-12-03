import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { OPSI_COOKIE } from "./lib/supabase/server";

/**
 * Menyegarkan sesi Supabase di setiap request halaman: token yang hampir
 * kedaluwarsa ditukar baru, lalu cookie-nya ditulis ke request (untuk
 * Server Component) dan ke response (untuk browser).
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookieOptions: OPSI_COOKIE,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(daftar) {
          daftar.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          daftar.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  /* Panggilan inilah yang memicu penyegaran token — tanpa ini setAll di
     atas tidak pernah jalan. Jangan sisipkan kode di antaranya. */
  const {
    data: { user },
  } = await supabase.auth.getUser();

  /* Tamu di `/` melihat landing page (URL tetap `/`); yang sudah masuk
     melihat Beranda. Cookie hasil penyegaran ikut dibawa. */
  if (!user && request.nextUrl.pathname === "/") {
    const landing = NextResponse.rewrite(new URL("/mulai", request.url));
    response.cookies.getAll().forEach((c) => landing.cookies.set(c));
    return landing;
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
