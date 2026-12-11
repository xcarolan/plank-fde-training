import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { posthogServer } from "@/mcp/posthog";

const NOW = new Date("2026-12-11T12:00:00.000Z");

const viewed = {
  event: "request_viewed",
  distinct_id: "visitor-1",
  timestamp: "2026-12-11T11:58:00.000Z",
  properties: {
    requestId: "r1",
    team: "Support",
    $browser: "Chrome",
    $ip: "10.0.0.1",
    $current_url: "http://localhost:3100/requests/r1",
  },
};

let fetchMock: ReturnType<typeof vi.fn>;
let client: Client;

async function connect(respond: (url: URL) => unknown, status = 200) {
  fetchMock = vi.fn(
    async (url: string) =>
      new Response(JSON.stringify(respond(new URL(url))), { status }),
  );
  const server = posthogServer({
    host: "https://ph.test/",
    projectId: "42",
    apiKey: "phx_secret",
    fetch: fetchMock as unknown as typeof fetch,
    now: () => NOW,
  });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test", version: "1.0.0" });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = (await client.callTool({ name, arguments: args })) as {
    content: { text: string }[];
    isError?: boolean;
  };
  return { text: result.content[0].text, isError: result.isError };
}

const requested = () => new URL(fetchMock.mock.calls[0][0]);

afterEach(() => client.close());

describe("the PostHog MCP server", () => {
  beforeEach(() => connect(() => ({ results: [viewed] })));

  it("offers the three tools, all read-only", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "check-event-fired",
      "get-event-definitions",
      "get-events",
    ]);
    for (const tool of tools) expect(tool.annotations?.readOnlyHint).toBe(true);
  });

  it("get-events filters by name, visitor and time window", async () => {
    await call("get-events", {
      event: "request_viewed",
      visitor: "visitor-1",
      minutes: 30,
      limit: 10,
    });
    const url = requested();
    expect(url.origin + url.pathname).toBe(
      "https://ph.test/api/projects/42/events/",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      event: "request_viewed",
      distinct_id: "visitor-1",
      after: "2026-12-11T11:30:00.000Z",
      limit: "10",
    });
    expect(fetchMock.mock.calls[0][1]).toEqual({
      headers: { Authorization: "Bearer phx_secret" },
    });
  });

  it("get-events leaves out filters it wasn't given", async () => {
    await call("get-events");
    expect(Object.fromEntries(requested().searchParams)).toEqual({
      after: "2026-12-11T11:00:00.000Z",
      limit: "50",
    });
  });

  it("get-events returns events without PostHog's $ properties", async () => {
    const { text } = await call("get-events");
    expect(JSON.parse(text)).toEqual({
      count: 1,
      events: [
        {
          event: "request_viewed",
          visitor: "visitor-1",
          timestamp: "2026-12-11T11:58:00.000Z",
          properties: { requestId: "r1", team: "Support" },
        },
      ],
    });
  });

  it("check-event-fired says yes in one sentence", async () => {
    const { text } = await call("check-event-fired", {
      event: "request_viewed",
    });
    expect(text).toBe(
      'Yes, "request_viewed" was captured in the last 5 minutes; the latest was at 2026-12-11T11:58:00.000Z.',
    );
    expect(Object.fromEntries(requested().searchParams)).toEqual({
      event: "request_viewed",
      after: "2026-12-11T11:55:00.000Z",
      limit: "1",
    });
  });
});

describe("the PostHog MCP server with no events", () => {
  it("check-event-fired says no", async () => {
    await connect(() => ({ results: [] }));
    const { text } = await call("check-event-fired", {
      event: "request_submitted",
      minutes: 1,
      visitor: "visitor-9",
    });
    expect(text).toBe(
      'No, "request_submitted" was not captured for visitor visitor-9 in the last 1 minute.',
    );
  });

  it("get-event-definitions lists the names, sorted", async () => {
    await connect(() => ({
      results: [{ name: "request_viewed" }, { name: "page_viewed" }],
    }));
    const { text } = await call("get-event-definitions");
    expect(JSON.parse(text)).toEqual({
      events: ["page_viewed", "request_viewed"],
    });
    const url = requested();
    expect(url.pathname).toBe("/api/projects/42/event_definitions/");
    expect(url.searchParams.get("limit")).toBe("500");
  });

  it("reports a PostHog error instead of throwing", async () => {
    await connect(() => ({ detail: "nope" }), 401);
    const result = await call("get-events");
    expect(result.isError).toBe(true);
    expect(result.text).toContain("401");
  });
});
