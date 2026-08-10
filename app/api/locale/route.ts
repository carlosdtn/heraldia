import { NextResponse } from "next/server";
import { z } from "zod";

import { readJsonBody } from "@/lib/security/request-body";

const localeRequestSchema = z.object({ locale: z.enum(["en", "es"]) });

export async function POST(request: Request) {
  try {
    const { locale } = localeRequestSchema.parse(await readJsonBody(request));
    const response = NextResponse.json({ locale });
    response.cookies.set("heraldia-locale", locale, {
      httpOnly: true,
      maxAge: 31_536_000,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch {
    return NextResponse.json(
      { code: "INVALID_LOCALE", message: "Invalid locale." },
      { status: 400 },
    );
  }
}
