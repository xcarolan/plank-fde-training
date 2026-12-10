import { describe, expect, it } from "vitest";
import nextConfig from "./next.config";

describe("next.config redirects", () => {
  it("sends the old settings address to the admin console for good", async () => {
    const redirects = await nextConfig.redirects?.();
    expect(redirects).toContainEqual({
      source: "/settings",
      destination: "/admin/settings",
      permanent: true,
    });
  });
});
