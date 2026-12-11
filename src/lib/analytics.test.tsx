import { beforeEach, describe, expect, it, vi } from "vitest";

const after = vi.fn();
vi.mock("next/server", () => ({ after }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "visitor-1" }) }),
}));

const loadTrack = async (posthogKey: string) => {
  vi.resetModules();
  vi.doMock("@/lib/config", () => ({
    config: { posthogKey, posthogHost: "https://ph.test" },
  }));
  return (await import("@/lib/analytics")).track;
};

beforeEach(() => after.mockClear());

describe("track", () => {
  it("does nothing without a POSTHOG_KEY", async () => {
    const track = await loadTrack("");
    await track("request_viewed", { requestId: "1" });
    expect(after).not.toHaveBeenCalled();
  });

  it("posts the event to PostHog after the response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response());
    vi.stubGlobal("fetch", fetchMock);
    const track = await loadTrack("phc_key");
    await track("request_viewed", { requestId: "1", team: "Support" });
    expect(fetchMock).not.toHaveBeenCalled();
    await after.mock.calls[0][0]();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://ph.test/capture/");
    expect(JSON.parse(init.body)).toEqual({
      api_key: "phc_key",
      event: "request_viewed",
      distinct_id: "visitor-1",
      properties: { requestId: "1", team: "Support" },
    });
  });
});
