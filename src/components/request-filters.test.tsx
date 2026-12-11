import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RequestFilterLinks } from "@/components/request-filters";

const hrefs = (markup: string) =>
  [...markup.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map(
    ([, href, text]) => ({ href: href.replaceAll("&amp;", "&"), text }),
  );

const current = (markup: string) =>
  [...markup.matchAll(/<a [^>]*aria-current="page"[^>]*>([^<]*)<\/a>/g)].map(
    ([, text]) => text,
  );

describe("RequestFilterLinks", () => {
  it("offers All plus every team and status", () => {
    const texts = hrefs(
      renderToStaticMarkup(<RequestFilterLinks filters={{}} />),
    ).map((l) => l.text);
    expect(texts).toEqual([
      "All",
      "Operations",
      "Support",
      "Finance",
      "All",
      "Open",
      "In Progress",
      "Done",
    ]);
  });

  it("marks both All links as current with no filters", () => {
    const markup = renderToStaticMarkup(<RequestFilterLinks filters={{}} />);
    expect(current(markup)).toEqual(["All", "All"]);
  });

  it("keeps the other filter in each link and marks the current ones", () => {
    const markup = renderToStaticMarkup(
      <RequestFilterLinks filters={{ team: "Support", status: "Open" }} />,
    );
    expect(current(markup)).toEqual(["Support", "Open"]);
    const links = hrefs(markup);
    expect(links).toContainEqual({
      href: "/requests?status=Open",
      text: "All",
    });
    expect(links).toContainEqual({
      href: "/requests?team=Finance&status=Open",
      text: "Finance",
    });
    expect(links).toContainEqual({
      href: "/requests?team=Support&status=Done",
      text: "Done",
    });
    expect(links).toContainEqual({
      href: "/requests?team=Support",
      text: "All",
    });
  });
});
