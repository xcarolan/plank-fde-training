import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

/**
 * How to reach PostHog's REST API. Reading events needs a personal API key
 * (not the project key `track` captures with), and `host` is the app host
 * (https://us.posthog.com), not the capture host (https://us.i.posthog.com).
 */
export type PosthogApi = {
  host: string;
  projectId: string;
  apiKey: string;
  /** For tests; defaults to the global fetch. */
  fetch?: typeof fetch;
  /** For tests; defaults to the current time. */
  now?: () => Date;
};

export const MAX_EVENTS = 100;
const MAX_MINUTES = 7 * 24 * 60;

type RawEvent = {
  event: string;
  distinct_id: string;
  timestamp: string;
  properties?: Record<string, unknown>;
};

/** What the server returns for one event: PostHog's own $ properties removed. */
export type EventSummary = {
  event: string;
  visitor: string;
  timestamp: string;
  properties: Record<string, unknown>;
};

/** Drops PostHog's own properties ($browser, $ip, $current_url, ...). */
export function stripPosthogProperties(
  properties: Record<string, unknown> = {},
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(properties).filter(([key]) => !key.startsWith("$")),
  );
}

const summarize = (e: RawEvent): EventSummary => ({
  event: e.event,
  visitor: e.distinct_id,
  timestamp: e.timestamp,
  properties: stripPosthogProperties(e.properties),
});

const toJson = (value: unknown) => JSON.stringify(value);

const text = (value: string) => ({
  content: [{ type: "text" as const, text: value }],
});

const failure = (message: string) => ({ ...text(message), isError: true });

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const readOnly = { readOnlyHint: true, openWorldHint: true } as const;

/** An MCP server that answers questions about the events PostHog has captured. */
export function posthogServer(api: PosthogApi): McpServer {
  const doFetch = api.fetch ?? fetch;
  const now = api.now ?? (() => new Date());
  const base = `${api.host.replace(/\/+$/, "")}/api/projects/${encodeURIComponent(api.projectId)}`;

  async function get<T>(path: string, params: Record<string, string>) {
    const url = `${base}/${path}/?${new URLSearchParams(params)}`;
    const response = await doFetch(url, {
      headers: { Authorization: `Bearer ${api.apiKey}` },
    });
    if (!response.ok) {
      throw new Error(`PostHog answered ${response.status} for ${path}`);
    }
    return (await response.json()) as { results: T[] };
  }

  const eventsSince = (
    minutes: number,
    limit: number,
    filters: { event?: string; visitor?: string },
  ) => {
    const params: Record<string, string> = {
      after: new Date(now().getTime() - minutes * 60_000).toISOString(),
      limit: String(limit),
    };
    if (filters.event) params.event = filters.event;
    if (filters.visitor) params.distinct_id = filters.visitor;
    return get<RawEvent>("events", params);
  };

  const server = new McpServer({ name: "workbot-posthog", version: "1.0.0" });

  server.registerTool(
    "get-events",
    {
      title: "Get captured events",
      description: `Events PostHog captured in the last N minutes, newest first (at most ${MAX_EVENTS}), optionally for one event name and one visitor id. PostHog's own $ properties are left out.`,
      inputSchema: {
        event: z.string().min(1).optional(),
        visitor: z.string().min(1).optional(),
        minutes: z.number().int().min(1).max(MAX_MINUTES).default(60),
        limit: z.number().int().min(1).max(MAX_EVENTS).default(50),
      },
      annotations: readOnly,
    },
    async ({ event, visitor, minutes, limit }) => {
      try {
        const { results } = await eventsSince(minutes, limit, {
          event,
          visitor,
        });
        return text(
          toJson({ count: results.length, events: results.map(summarize) }),
        );
      } catch (error) {
        return failure(`Could not get events: ${message(error)}`);
      }
    },
  );

  server.registerTool(
    "get-event-definitions",
    {
      title: "List event names",
      description: "The names of the events PostHog has seen, sorted.",
      annotations: readOnly,
    },
    async () => {
      try {
        const { results } = await get<{ name: string }>("event_definitions", {
          limit: "500",
        });
        return text(toJson({ events: results.map((d) => d.name).sort() }));
      } catch (error) {
        return failure(`Could not get event definitions: ${message(error)}`);
      }
    },
  );

  server.registerTool(
    "check-event-fired",
    {
      title: "Was an event captured recently?",
      description:
        "Answers in one sentence whether an event was captured in the last N minutes, optionally for one visitor id.",
      inputSchema: {
        event: z.string().min(1),
        minutes: z.number().int().min(1).max(MAX_MINUTES).default(5),
        visitor: z.string().min(1).optional(),
      },
      annotations: readOnly,
    },
    async ({ event, minutes, visitor }) => {
      try {
        const { results } = await eventsSince(minutes, 1, { event, visitor });
        const who = visitor ? ` for visitor ${visitor}` : "";
        const window = `in the last ${minutes} minute${minutes === 1 ? "" : "s"}`;
        return text(
          results.length > 0
            ? `Yes, "${event}" was captured${who} ${window}; the latest was at ${results[0].timestamp}.`
            : `No, "${event}" was not captured${who} ${window}.`,
        );
      } catch (error) {
        return failure(`Could not check "${event}": ${message(error)}`);
      }
    },
  );

  return server;
}
