import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { middleware } from "@/middleware";

describe("language URL state", () => {
  test("sets a missing locale cookie without redirecting to the same URL", () => {
    const response = middleware(
      new NextRequest("https://heraldia.example/tester-access?lang=es"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.cookies.get("heraldia-locale")?.value).toBe("es");
  });

  test("pins surname content to the initial interface language", () => {
    const response = middleware(
      new NextRequest("https://heraldia.example/surname/salazar?lang=es"),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://heraldia.example/surname/salazar?lang=es&content=es",
    );
  });

  test("allows the interface language to change without changing content", () => {
    const response = middleware(
      new NextRequest(
        "https://heraldia.example/surname/salazar?lang=en&content=es",
        { headers: { cookie: "heraldia-locale=en" } },
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
