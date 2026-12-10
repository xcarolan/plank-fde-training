import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SettingsPage from "@/app/admin/settings/page";
import { config } from "@/lib/config";

describe("SettingsPage", () => {
  const markup = renderToStaticMarkup(<SettingsPage />);

  it("shows the environment as a badge and the commit", () => {
    expect(markup).toMatch(
      new RegExp(`data-slot="badge"[^>]*>${config.environment}<`),
    );
    expect(markup).toContain(`>${config.commit}</code>`);
  });

  it("leaves the header and page frame to the admin layout", () => {
    expect(markup).not.toContain("<header");
    expect(markup).not.toContain("<main");
  });
});
