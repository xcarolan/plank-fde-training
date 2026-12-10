import { describe, expect, it } from "vitest";
import robots from "@/app/robots";

describe("robots", () => {
  it("keeps crawlers out of the API and admin", () => {
    const rules = robots().rules;
    expect(rules).toMatchObject({
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin"],
    });
  });
});
