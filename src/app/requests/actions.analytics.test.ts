import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitRequest } from "@/app/requests/actions";
import { trackPageView } from "@/app/track-actions";
import { query } from "@/lib/db";

// The funnel events these actions send, checked end to end down to the
// bytes posted to PostHog.
const ID = "3f0c8e0a-6c1b-4d6e-9a59-2b7f1d9c4e21";
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "visitor", value: ID }) }),
}));
const pending = vi.hoisted(() => [] as (() => Promise<unknown>)[]);
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  // Queue the task, as after() does; tests run it when "the response is done".
  after: (task: () => Promise<unknown>) => pending.push(task),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/lib/config", async (original) => {
  const { config } = await original<typeof import("@/lib/config")>();
  return { config: { ...config, posthogKey: "phc_test" } };
});
const fetchMock = vi.fn(
  async (_url: string, _init?: RequestInit) => new Response("{}"),
);
vi.stubGlobal("fetch", fetchMock);

async function posted() {
  await Promise.all(pending.splice(0).map((task) => task()));
  return fetchMock.mock.calls.map(([, init]) => init!.body as string);
}

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
}

const SECRET = "Refund for Jane Doe, card ending 4242";

beforeEach(async () => {
  fetchMock.mockClear();
  await query("TRUNCATE requests");
});

describe("funnel events from the intake actions", () => {
  it("sends request_created with team and priority, and nothing typed", async () => {
    await submitRequest(
      {},
      form({
        title: SECRET,
        details: SECRET,
        team: "Finance",
        priority: "High",
      }),
    ).catch(() => {}); // redirect() throws after saving
    const [body] = await posted();
    expect(JSON.parse(body)).toMatchObject({
      event: "request_created",
      properties: { team: "Finance", priority: "High" },
    });
    expect(body).not.toContain("Jane");
    expect(body).not.toContain("4242");
  });

  it("sends intake_failed with field names only", async () => {
    await submitRequest({}, form({ title: "", details: SECRET, team: "Nope" }));
    const [body] = await posted();
    expect(JSON.parse(body)).toMatchObject({
      event: "intake_failed",
      properties: { fields: "team,title" },
    });
    expect(body).not.toContain("Jane");
    expect(body).not.toContain("Nope");
  });

  it("sends the page views", async () => {
    await trackPageView("requests_viewed");
    await trackPageView("intake_viewed");
    const events = (await posted()).map((b) => JSON.parse(b).event);
    expect(events).toEqual(["requests_viewed", "intake_viewed"]);
  });

  it("ignores page-view events it doesn't know", async () => {
    await trackPageView("request_created");
    await trackPageView("anything");
    await trackPageView({ event: "intake_viewed" });
    expect(await posted()).toEqual([]);
  });
});
