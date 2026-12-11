import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { config, proxy } from "@/proxy";
import { isVisitorId, VISITOR_MAX_AGE } from "@/lib/visitor";

const ID = "3f0c8e0a-6c1b-4d6e-9a59-2b7f1d9c4e21";

function request(cookie?: string) {
  return new NextRequest("http://localhost/requests/new", {
    headers: cookie ? { cookie } : {},
  });
}

describe("proxy", () => {
  it("gives a new visitor a random id cookie", () => {
    const response = proxy(request());
    const cookie = response.cookies.get("visitor");
    expect(isVisitorId(cookie?.value)).toBe(true);
    expect(cookie).toMatchObject({
      path: "/",
      maxAge: VISITOR_MAX_AGE,
      httpOnly: true,
      sameSite: "lax",
    });
  });

  it("passes the new id on to the page, so the first load can use it", () => {
    const response = proxy(request());
    const id = response.cookies.get("visitor")!.value;
    expect(response.headers.get("x-middleware-request-cookie")).toContain(
      `visitor=${id}`,
    );
  });

  it("gives each new visitor a different id", () => {
    const a = proxy(request()).cookies.get("visitor")!.value;
    const b = proxy(request()).cookies.get("visitor")!.value;
    expect(a).not.toBe(b);
  });

  it("leaves a visitor who already has an id alone", () => {
    const response = proxy(request(`visitor=${ID}`));
    expect(response.cookies.get("visitor")).toBeUndefined();
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("replaces a visitor cookie it didn't issue", () => {
    const response = proxy(request("visitor=alice@example.com"));
    const value = response.cookies.get("visitor")?.value;
    expect(isVisitorId(value)).toBe(true);
  });
});

describe("proxy matcher", () => {
  it.each([
    ["/", true],
    ["/requests", true],
    ["/requests/new", true],
    ["/policies/travel", true],
    ["/api/requests", false],
    ["/api/health", false],
    ["/_next/static/chunks/main.js", false],
    ["/icon.svg", false],
  ])("%s → %s", (url, expected) => {
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url })).toBe(
      expected,
    );
  });
});
