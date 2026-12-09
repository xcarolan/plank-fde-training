import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SiteHeader } from "@/components/site-header";

describe("SiteHeader", () => {
  const markup = renderToStaticMarkup(<SiteHeader />);

  it("shows the product name", () => {
    expect(markup).toContain("WorkBot");
  });

  it("links to home and settings", () => {
    expect(markup).toContain('href="/"');
    expect(markup).toContain('href="/settings"');
  });
});
