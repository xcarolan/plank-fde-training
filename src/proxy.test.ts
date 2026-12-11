import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "@/proxy";

describe("proxy", () => {
  it("gives a new visitor a UUID cookie", () => {
    const response = proxy(new NextRequest("http://localhost/requests"));
    expect(response.cookies.get("visitor")?.value).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it("leaves a returning visitor's cookie alone", () => {
    const response = proxy(
      new NextRequest("http://localhost/", {
        headers: { cookie: "visitor=abc" },
      }),
    );
    expect(response.cookies.get("visitor")).toBeUndefined();
  });

  it("skips /api, /_next and the favicon", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test("/requests/new")).toBe(true);
    expect(matcher.test("/api/health")).toBe(false);
    expect(matcher.test("/_next/static/a.js")).toBe(false);
    expect(matcher.test("/favicon.ico")).toBe(false);
  });
});
