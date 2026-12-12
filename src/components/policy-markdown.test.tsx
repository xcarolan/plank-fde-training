import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatPolicyDate, PolicyMarkdown } from "@/components/policy-markdown";

describe("PolicyMarkdown", () => {
  const markup = renderToStaticMarkup(
    <PolicyMarkdown>
      {[
        "## Booking",
        "",
        "See the [travel policy](/policies/travel) and [the law](https://example.com) and [elsewhere](//example.org/x).",
        "",
        "- one",
        "- **two**",
        "",
        "<script>alert(1)</script>",
      ].join("\n")}
    </PolicyMarkdown>,
  );

  it("renders headings, lists and emphasis as styled elements", () => {
    expect(markup).toMatch(/<h2 class="[^"]*font-semibold[^"]*">Booking<\/h2>/);
    expect(markup).toMatch(/<ul class="[^"]*list-disc[^"]*">\s*<li>one<\/li>/);
    expect(markup).toContain('<strong class="font-semibold">two</strong>');
  });

  it("renders links", () => {
    expect(markup).toMatch(
      /<a [^>]*href="\/policies\/travel"[^>]*>travel policy<\/a>/,
    );
    expect(markup).toMatch(
      /<a [^>]*href="https:\/\/example.com"[^>]*>the law<\/a>/,
    );
  });

  it("treats //host links as other sites, not app links", () => {
    expect(markup).toMatch(
      /<a href="\/\/example.org\/x" class="[^"]*">elsewhere<\/a>/,
    );
  });

  it("does not render raw HTML", () => {
    expect(markup).not.toContain("<script>");
  });
});

describe("formatPolicyDate", () => {
  it("formats the date in UTC", () => {
    expect(formatPolicyDate(new Date("2026-11-02T00:00:00Z"))).toBe(
      "2 November 2026",
    );
  });
});
