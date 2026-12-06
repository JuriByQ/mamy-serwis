import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isStaff } from "@/lib/auth/roles";
import { supabaseEnv } from "@/lib/supabase/env";

const LOGIN_PATH = "/logowanie";
// Strony dostępne bez konta z rolą: logowanie i samodzielna rejestracja.
const OPEN_PATHS = [LOGIN_PATH, "/rejestracja"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });

  // `getUser` pyta serwer Auth, więc odrzuca też unieważnione sesje.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (OPEN_PATHS.includes(request.nextUrl.pathname) || isStaff(user)) return response;

  const redirect = NextResponse.redirect(new URL(LOGIN_PATH, request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  // Ikony muszą być widoczne przed zalogowaniem; `$` nie otwiera adresów o podobnym początku.
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico$|icon\\.svg$|apple-icon\\.png$).*)"],
};
