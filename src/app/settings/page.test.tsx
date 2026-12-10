import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SettingsPage from "@/app/settings/page";

describe("SettingsPage", () => {
  it("has the site header, so Admin is one click away", () => {
    const markup = renderToStaticMarkup(<SettingsPage />);
    expect(markup).toMatch(/<a [^>]*href="\/admin"[^>]*>Admin<\/a>/);
  });
});
