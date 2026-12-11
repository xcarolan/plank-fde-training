import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
const settings = vi.hoisted(() => ({ posthogKey: "" }));
vi.mock("@/lib/config", () => ({ config: settings }));

// Render the inner async component directly (Suspense isn't needed here).
async function render(key: string) {
  settings.posthogKey = key;
  const { PageView } = await import("@/components/page-view");
  const suspense = PageView({ event: "intake_viewed" });
  const inner = suspense.props.children;
  return inner.type(inner.props);
}

beforeEach(() => vi.resetModules());

describe("PageView", () => {
  it("renders Track when PostHog is configured", async () => {
    const element = await render("phc_test");
    expect(element?.props).toEqual({ event: "intake_viewed" });
  });

  it("renders nothing when PostHog isn't configured", async () => {
    expect(await render("")).toBeNull();
  });
});
