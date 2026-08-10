import { type NextRequest, NextResponse } from "next/server";

import { isLocale } from "@/lib/i18n/messages";

export function middleware(request: NextRequest) {
  const requestedLocale = request.nextUrl.searchParams.get("lang");
  if (!isLocale(requestedLocale)) return NextResponse.next();

  const storedLocale = request.cookies.get("heraldia-locale")?.value;
  if (storedLocale === requestedLocale) return NextResponse.next();

  const response = NextResponse.redirect(request.nextUrl);
  response.cookies.set("heraldia-locale", requestedLocale, {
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
