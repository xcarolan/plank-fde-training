import { usePathname } from "next/navigation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminNav } from "@/components/admin-nav";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));

const items = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/settings", label: "Settings" },
];

function render(pathname: string) {
  vi.mocked(usePathname).mockReturnValue(pathname);
  return renderToStaticMarkup(<AdminNav items={items} />);
}

describe("AdminNav", () => {
  it("is a labelled navigation with a link per item", () => {
    const markup = render("/admin");
    expect(markup).toContain('<nav aria-label="Admin"');
    expect(markup).toMatch(/<a [^>]*href="\/admin"[^>]*>Overview<\/a>/);
    expect(markup).toMatch(
      /<a [^>]*href="\/admin\/settings"[^>]*>Settings<\/a>/,
    );
  });

  it("marks only the current page's link as current", () => {
    const markup = render("/admin");
    const current = markup.match(/<a [^>]*aria-current="page"[^>]*>/)?.[0];
    expect(current).toContain('href="/admin"');
    expect(markup.match(/aria-current/g)).toHaveLength(1);
  });

  it("marks Settings as current on the settings page", () => {
    const markup = render("/admin/settings");
    const current = markup.match(/<a [^>]*aria-current="page"[^>]*>/)?.[0];
    expect(current).toContain('href="/admin/settings"');
    expect(markup.match(/aria-current/g)).toHaveLength(1);
  });

  it("marks nothing as current on a page outside the nav", () => {
    expect(render("/admin/other")).not.toContain("aria-current");
  });
});
