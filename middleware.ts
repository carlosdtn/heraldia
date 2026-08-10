import { type NextRequest, NextResponse } from "next/server";

import { isLocale } from "@/lib/i18n/messages";

export function middleware(request: NextRequest) {
  const requestedLocale = request.nextUrl.searchParams.get("lang");
  const storedLocale = request.cookies.get("heraldia-locale")?.value;
  const locale = isLocale(requestedLocale)
    ? requestedLocale
    : isLocale(storedLocale)
      ? storedLocale
      : "en";
  const redirectUrl = request.nextUrl.clone();
  let shouldRedirect = false;

  if (!isLocale(requestedLocale)) {
    redirectUrl.searchParams.set("lang", locale);
    shouldRedirect = true;
  }

  if (request.nextUrl.pathname.startsWith("/surname/")) {
    const contentLocale = request.nextUrl.searchParams.get("content");
    if (!isLocale(contentLocale)) {
      redirectUrl.searchParams.set("content", locale);
      shouldRedirect = true;
    }
  }

  if (!shouldRedirect && storedLocale === locale) return NextResponse.next();

  const response = NextResponse.redirect(redirectUrl);
  response.cookies.set("heraldia-locale", locale, {
    httpOnly: true,
    maxAge: 31_536_000,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*|opengraph-image).*)"],
};
