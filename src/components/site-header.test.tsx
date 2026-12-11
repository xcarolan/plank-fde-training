import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { SiteHeader } from "@/components/site-header";

describe("SiteHeader", () => {
  let markup: string;

  beforeAll(() => {
    markup = renderToStaticMarkup(<SiteHeader />);
  });

  it("links the product name to home", () => {
    expect(markup).toMatch(/<a [^>]*href="\/"[^>]*>WorkBot<\/a>/);
  });

  it("links to the requests list", () => {
    expect(markup).toMatch(/<a [^>]*href="\/requests"[^>]*>Requests<\/a>/);
  });

  it("links to policies", () => {
    expect(markup).toMatch(/<a [^>]*href="\/policies"[^>]*>Policies<\/a>/);
  });

  it("links to admin", () => {
    expect(markup).toMatch(/<a [^>]*href="\/admin"[^>]*>Admin<\/a>/);
  });
});
