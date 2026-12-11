import { afterEach, describe, expect, it, vi } from "vitest";

// config reads process.env when it is first imported, so each case sets the
// environment and imports a fresh copy.
async function load(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  return (await import("@/lib/config")).config;
}

afterEach(() => vi.unstubAllEnvs());

describe("posthogApiHost", () => {
  it.each([
    [undefined, "https://us.posthog.com"],
    ["https://us.i.posthog.com", "https://us.posthog.com"],
    ["https://eu.i.posthog.com", "https://eu.posthog.com"],
    ["https://posthog.example.com", "https://posthog.example.com"],
  ])("follows POSTHOG_HOST=%s to %s", async (host, expected) => {
    const config = await load({
      POSTHOG_HOST: host,
      POSTHOG_API_HOST: undefined,
    });
    expect(config.posthogApiHost).toBe(expected);
  });

  it("uses POSTHOG_API_HOST when it is set", async () => {
    const config = await load({
      POSTHOG_HOST: "https://eu.i.posthog.com",
      POSTHOG_API_HOST: "https://analytics.example.com",
    });
    expect(config.posthogApiHost).toBe("https://analytics.example.com");
  });
});
