import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import { routing } from "./i18n/routing";
import { refreshSession } from "./lib/supabase/proxy";

const handleI18n = createIntlMiddleware(routing);

// Pages that need a session (without the locale prefix). Checkout is open to
// everyone: it offers sign in or "continue as guest" first.
const PROTECTED = ["/account", "/orders"];

export async function proxy(request: NextRequest) {
  // www.example.com -> example.com, so sign-in cookies and links use one address.
  const host = request.headers.get("host") ?? "";
  if (host.startsWith("www.")) {
    const url = request.nextUrl.clone();
    url.host = host.slice(4);
    url.port = "";
    url.protocol = "https:";
    return NextResponse.redirect(url, 301);
  }

  const response = handleI18n(request);

  // Redirects from next-intl (e.g. adding a locale) need no session work.
  if (response.headers.get("location")) return response;

  const claims = await refreshSession(request, response);

  const path = request.nextUrl.pathname.replace(/^\/(en|ar)(?=\/|$)/, "") || "/";
  if (!claims && PROTECTED.some((p) => path === p || path.startsWith(`${p}/`))) {
    const prefix = request.nextUrl.pathname.startsWith("/en") ? "/en" : "";
    const url = new URL(`${prefix}/sign-in`, request.url);
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  // Everything except API/auth routes, Next internals and files with an extension.
  matcher: ["/((?!api|auth|_next|_vercel|.*\\..*).*)"],
};
