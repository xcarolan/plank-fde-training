import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  apiHostProblem,
  createPostHogClient,
  type PostHogApiSettings,
} from "@/mcp/posthog-client";
import { createPostHogServer } from "@/mcp/posthog-server";

const SETTINGS: PostHogApiSettings = {
  host: "https://posthog.test/",
  apiKey: "phx_secret_key",
  projectId: "4242",
};

// A fake PostHog: records each request and answers from `reply`.
type Call = { url: string; method: string; auth: string | null; body: unknown };
let calls: Call[];
let reply: (call: Call) => Response;
const fakeFetch = vi.fn<typeof fetch>(async (input, init) => {
  const call: Call = {
    url: String(input),
    method: init?.method ?? "GET",
    auth: new Headers(init?.headers).get("authorization"),
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
  };
  calls.push(call);
  return reply(call);
});
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status });

beforeEach(() => {
  calls = [];
  reply = () => json({});
  fakeFetch.mockClear();
});

async function connect(client = createPostHogClient(SETTINGS, fakeFetch)) {
  const server = createPostHogServer(client);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const mcp = new Client({ name: "test", version: "1.0.0" });
  await Promise.all([server.connect(b), mcp.connect(a)]);
  return mcp;
}

type ToolResult = {
  content: { type: string; text: string }[];
  isError?: boolean;
};

async function call(mcp: Client, name: string, args: Record<string, unknown>) {
  const result = (await mcp.callTool({ name, arguments: args })) as ToolResult;
  const text = result.content.at(-1)!.text;
  return {
    isError: result.isError ?? false,
    text,
    data: result.isError ? undefined : JSON.parse(text),
    notice: result.content.length > 1 ? result.content[0].text : undefined,
  };
}

describe("createPostHogClient", () => {
  it("runs HogQL through the project's query API with the key as a Bearer token", async () => {
    reply = () => json({ columns: ["n"], results: [[3]] });
    const client = createPostHogClient(SETTINGS, fakeFetch);
    expect(await client.hogql("SELECT 3 AS n")).toEqual({
      columns: ["n"],
      results: [[3]],
    });
    expect(calls).toEqual([
      {
        url: "https://posthog.test/api/projects/4242/query/",
        method: "POST",
        auth: "Bearer phx_secret_key",
        body: { query: { kind: "HogQLQuery", query: "SELECT 3 AS n" } },
      },
    ]);
  });

  it("lists event definitions with search and limit", async () => {
    reply = () =>
      json({
        results: [
          {
            name: "intake_viewed",
            last_seen_at: "2026-12-10T12:00:00Z",
            id: 1,
          },
        ],
      });
    const client = createPostHogClient(SETTINGS, fakeFetch);
    expect(
      await client.eventDefinitions({ search: "intake", limit: 5 }),
    ).toEqual([
      { name: "intake_viewed", last_seen_at: "2026-12-10T12:00:00Z" },
    ]);
    expect(calls[0].url).toBe(
      "https://posthog.test/api/projects/4242/event_definitions/?limit=5&search=intake",
    );
    expect(calls[0].method).toBe("GET");
  });

  it.each([
    [401, /HTTP 401\. Check the personal API key/],
    [403, /HTTP 403\. Check the personal API key/],
    [404, /HTTP 404\. Check the project id/],
    [500, /HTTP 500\.$/],
  ])("explains HTTP %i without leaking the key", async (status, message) => {
    reply = () => json({ detail: "phx_secret_key is invalid" }, status);
    const client = createPostHogClient(SETTINGS, fakeFetch);
    const error = await client.hogql("SELECT 1").catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(message);
    expect((error as Error).message).not.toContain("phx_secret_key");
  });

  it("names the host in the hint, in case the region is wrong", async () => {
    reply = () => json({}, 401);
    const client = createPostHogClient(SETTINGS, fakeFetch);
    await expect(client.hogql("SELECT 1")).rejects.toThrow(
      "PostHog (posthog.test) answered HTTP 401. Check the personal API key and its read scopes, and that posthog.test is your project's region.",
    );
  });

  it.each([
    ["http://us.posthog.com", /must use https/],
    ["ftp://posthog.test", /must use https/],
    ["us.posthog.com", /is not a URL/],
  ])("refuses to send the key to %s", (host, message) => {
    expect(() => createPostHogClient({ ...SETTINGS, host }, fakeFetch)).toThrow(
      message,
    );
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it.each([
    "https://eu.posthog.com",
    "http://localhost:8000",
    "http://127.0.0.1:3998",
    "http://[::1]:8000",
  ])("accepts %s", (host) => {
    expect(apiHostProblem(host)).toBeNull();
  });

  it("explains a network failure", async () => {
    fakeFetch.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const client = createPostHogClient(SETTINGS, fakeFetch);
    await expect(client.hogql("SELECT 1")).rejects.toThrow(
      "Could not reach PostHog: ECONNREFUSED",
    );
  });
});

describe("the PostHog MCP server", () => {
  it("offers the three tools, all read-only", async () => {
    const mcp = await connect();
    const { tools } = await mcp.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "check-event-fired",
      "get-event-definitions",
      "get-events",
    ]);
    for (const tool of tools) expect(tool.annotations?.readOnlyHint).toBe(true);
  });

  it("passes on why PostHog is unavailable", async () => {
    const server = createPostHogServer(
      null,
      "POSTHOG_API_HOST must use https://",
    );
    const [a, b] = InMemoryTransport.createLinkedPair();
    const mcp = new Client({ name: "test", version: "1.0.0" });
    await Promise.all([server.connect(b), mcp.connect(a)]);
    const result = await call(mcp, "get-events", { event: "intake_viewed" });
    expect(result.isError).toBe(true);
    expect(result.text).toBe("POSTHOG_API_HOST must use https://");
  });

  it("says what to set when PostHog isn't configured, without calling it", async () => {
    const mcp = await connect(null as never);
    const result = await call(mcp, "check-event-fired", {
      event: "intake_viewed",
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/POSTHOG_PERSONAL_API_KEY.*POSTHOG_PROJECT_ID/);
    expect(fakeFetch).not.toHaveBeenCalled();
  });
});

describe("get-events", () => {
  it("returns recent events as objects, newest first", async () => {
    reply = () =>
      json({
        columns: ["event", "timestamp", "distinct_id", "properties"],
        results: [
          [
            "request_created",
            "2026-12-10T12:00:01Z",
            "visitor-1",
            '{"team":"Finance","priority":"High"}',
          ],
        ],
      });
    const mcp = await connect();
    const result = await call(mcp, "get-events", {
      event: "request_created",
      hours: 2,
      limit: 5,
    });
    expect(result.notice).toMatch(/untrusted data/);
    expect(result.data).toEqual([
      {
        event: "request_created",
        timestamp: "2026-12-10T12:00:01Z",
        distinct_id: "visitor-1",
        properties: { team: "Finance", priority: "High" },
      },
    ]);
    const { query } = (calls[0].body as { query: { query: string } }).query;
    expect(query).toContain("WHERE event = 'request_created'");
    expect(query).toContain("INTERVAL 2 HOUR");
    expect(query).toContain("LIMIT 5");
  });

  it("leaves out PostHog's own $-properties, which can hold IPs and URLs", async () => {
    reply = () =>
      json({
        columns: ["event", "timestamp", "distinct_id", "properties"],
        results: [
          [
            "$pageview",
            "2026-12-10T12:00:01Z",
            "visitor-1",
            {
              $ip: "203.0.113.7",
              $current_url: "https://workbot.test/requests?team=Finance",
              $referrer: "https://mail.example.com/",
              $raw_user_agent: "Mozilla/5.0",
              team: "Finance",
            },
          ],
          ["$pageview", "2026-12-10T12:00:00Z", "visitor-2", "not json"],
        ],
      });
    const mcp = await connect();
    const result = await call(mcp, "get-events", { event: "$pageview" });
    expect(
      result.data.map((e: { properties: unknown }) => e.properties),
    ).toEqual([{ team: "Finance" }, {}]);
    expect(result.text).not.toMatch(
      /203\.0\.113|workbot\.test|mail\.example|Mozilla/,
    );
  });

  it("uses defaults of 24 hours and 20 events", async () => {
    reply = () => json({ columns: [], results: [] });
    const mcp = await connect();
    await call(mcp, "get-events", { event: "$pageview" });
    const { query } = (calls[0].body as { query: { query: string } }).query;
    expect(query).toContain("INTERVAL 24 HOUR");
    expect(query).toContain("LIMIT 20");
  });

  it.each([
    ["a quote", "x' OR 1=1 --"],
    ["a space", "intake viewed"],
    ["a backslash", "intake\\"],
    ["an empty name", ""],
  ])(
    "refuses an event name with %s before calling PostHog",
    async (_l, event) => {
      const mcp = await connect();
      const result = await call(mcp, "get-events", { event });
      expect(result.isError).toBe(true);
      expect(fakeFetch).not.toHaveBeenCalled();
    },
  );

  it("refuses an out-of-range limit", async () => {
    const mcp = await connect();
    const result = await call(mcp, "get-events", {
      event: "intake_viewed",
      limit: 1000,
    });
    expect(result.isError).toBe(true);
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("reports a PostHog error as a tool error", async () => {
    reply = () => json({}, 401);
    const mcp = await connect();
    const result = await call(mcp, "get-events", { event: "intake_viewed" });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/HTTP 401/);
    expect(result.text).not.toContain("phx_secret_key");
  });
});

describe("get-event-definitions", () => {
  it("lists event names and when each was last seen", async () => {
    reply = () =>
      json({
        results: [
          { name: "intake_viewed", last_seen_at: "2026-12-10T12:00:00Z" },
          { name: "request_created", last_seen_at: null },
        ],
      });
    const mcp = await connect();
    const result = await call(mcp, "get-event-definitions", { search: "e" });
    expect(result.data).toEqual([
      { name: "intake_viewed", last_seen_at: "2026-12-10T12:00:00Z" },
      { name: "request_created", last_seen_at: null },
    ]);
    expect(calls[0].url).toContain("limit=100&search=e");
  });
});

describe("check-event-fired", () => {
  it("reports an event that fired, with its count and last time", async () => {
    reply = () =>
      json({
        columns: ["count", "last_seen"],
        results: [[3, "2026-12-10T12:00:05Z"]],
      });
    const mcp = await connect();
    const result = await call(mcp, "check-event-fired", {
      event: "intake_failed",
      minutes: 15,
    });
    expect(result.data).toEqual({
      event: "intake_failed",
      windowMinutes: 15,
      fired: true,
      count: 3,
      lastSeen: "2026-12-10T12:00:05Z",
    });
    const { query } = (calls[0].body as { query: { query: string } }).query;
    expect(query).toContain("WHERE event = 'intake_failed'");
    expect(query).toContain("INTERVAL 15 MINUTE");
  });

  it("reports an event that didn't fire", async () => {
    // ClickHouse's max() of no rows is a zero date, not null.
    reply = () =>
      json({
        columns: ["count", "last_seen"],
        results: [[0, "1970-01-01T00:00:00Z"]],
      });
    const mcp = await connect();
    const result = await call(mcp, "check-event-fired", {
      event: "request_created",
    });
    expect(result.data).toEqual({
      event: "request_created",
      windowMinutes: 60,
      fired: false,
      count: 0,
      lastSeen: null,
    });
  });
});
