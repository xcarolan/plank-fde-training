import { beforeEach, describe, expect, it, vi } from "vitest";
import { captureBody, sendToPostHog, track } from "@/lib/analytics";

const ID = "3f0c8e0a-6c1b-4d6e-9a59-2b7f1d9c4e21";

// Fakes for the request APIs: a cookie jar, and after() that just runs.
const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      jar.has(name) ? { name, value: jar.get(name) } : undefined,
  }),
}));
const pending = vi.hoisted(() => [] as (() => Promise<unknown>)[]);
vi.mock("next/server", () => ({
  // Queue the task, as after() does; tests run it when "the response is done".
  after: (task: () => Promise<unknown>) => pending.push(task),
}));
const settings = vi.hoisted(() => ({
  posthogKey: "phc_test",
  posthogHost: "https://posthog.test",
}));
vi.mock("@/lib/config", () => ({ config: settings }));

const fetchMock = vi.fn(
  async (_url: string, _init?: RequestInit) =>
    new Response("{}", { status: 200 }),
);
vi.stubGlobal("fetch", fetchMock);

async function sent() {
  await Promise.all(pending.splice(0).map((task) => task()));
  return fetchMock.mock.calls.map(([url, init]) => ({
    url,
    body: JSON.parse(init!.body as string),
  }));
}

beforeEach(() => {
  jar.clear();
  jar.set("visitor", ID);
  fetchMock.mockClear();
  settings.posthogKey = "phc_test";
});

describe("captureBody", () => {
  it("builds an anonymous PostHog event", () => {
    const body = captureBody(
      "request_created",
      ID,
      { team: "Finance", priority: "High" },
      new Date("2026-12-10T12:00:00Z"),
    );
    expect(body).toEqual({
      api_key: "phc_test",
      event: "request_created",
      distinct_id: ID,
      timestamp: "2026-12-10T12:00:00.000Z",
      properties: {
        team: "Finance",
        priority: "High",
        $process_person_profile: false,
        $geoip_disable: true,
        $lib: "workbot-server",
      },
    });
  });
});

describe("track", () => {
  it("posts the event to PostHog's capture endpoint after the response", async () => {
    await track("intake_viewed", {});
    expect(fetchMock).not.toHaveBeenCalled(); // queued in after(), not yet run
    const [call] = await sent();
    expect(call.url).toBe("https://posthog.test/i/v0/e/");
    expect(call.body).toMatchObject({
      event: "intake_viewed",
      distinct_id: ID,
    });
  });

  it.each([
    ["requests_viewed", {}],
    ["intake_viewed", {}],
    ["intake_failed", { fields: "team,title" }],
    ["request_created", { team: "Support", priority: "Low" }],
  ] as const)("sends %s with only its own properties", async (event, props) => {
    await track(event, props as never);
    const [{ body }] = await sent();
    expect(Object.keys(body).sort()).toEqual([
      "api_key",
      "distinct_id",
      "event",
      "properties",
      "timestamp",
    ]);
    expect(Object.keys(body.properties).sort()).toEqual(
      [
        ...Object.keys(props),
        "$geoip_disable",
        "$lib",
        "$process_person_profile",
      ].sort(),
    );
  });

  it("does nothing when PostHog isn't configured", async () => {
    settings.posthogKey = "";
    await track("intake_viewed", {});
    expect(await sent()).toEqual([]);
  });

  it.each([
    ["no visitor cookie", undefined],
    ["a visitor cookie we didn't issue", "alice@example.com"],
  ])("does nothing with %s", async (_label, value) => {
    jar.clear();
    if (value) jar.set("visitor", value);
    await track("intake_viewed", {});
    expect(await sent()).toEqual([]);
  });
});

describe("sendToPostHog", () => {
  const body = captureBody("intake_viewed", ID, {});

  it("logs and carries on when PostHog is down", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    await expect(sendToPostHog(body)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it("logs a rejected event", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(new Response("bad", { status: 400 }));
    await sendToPostHog(body);
    expect(log).toHaveBeenCalledWith(
      "PostHog rejected intake_viewed: HTTP 400",
    );
    log.mockRestore();
  });
});
