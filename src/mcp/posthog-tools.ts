import { z } from "zod";
import type { HogQLResult, PostHogClient } from "@/mcp/posthog-client";

/**
 * Event names are pasted into HogQL as a string literal, so only characters
 * that can't end or escape the literal are allowed. That covers our funnel
 * events (`intake_viewed`) and PostHog's own (`$pageview`).
 */
export const eventName = z
  .string()
  .regex(/^[A-Za-z0-9_$.:-]{1,128}$/, "Use letters, digits and _ $ . : - only");

/** Turns HogQL's column list and row arrays into objects. */
export function rowsToObjects({ columns, results }: HogQLResult) {
  return results.map((row) =>
    Object.fromEntries(columns.map((column, i) => [column, row[i]])),
  );
}

/** Recent occurrences of one event, newest first. */
export async function getEvents(
  client: PostHogClient,
  { event, hours, limit }: { event: string; hours: number; limit: number },
) {
  const rows = rowsToObjects(
    await client.hogql(
      `SELECT event, timestamp, distinct_id, properties FROM events
       WHERE event = '${eventName.parse(event)}'
         AND timestamp > now() - INTERVAL ${hours} HOUR
       ORDER BY timestamp DESC
       LIMIT ${limit}`,
    ),
  );
  return rows.map((row) => ({
    ...row,
    properties: ownProperties(row.properties),
  }));
}

/**
 * Only the app's own properties. PostHog's `$`-prefixed ones can hold IPs,
 * URLs, referrers and user agents (personal data this project never reads
 * back), and there are dozens per event, which would crowd the caller's
 * context. HogQL can return properties as a JSON string.
 */
export function ownProperties(properties: unknown): Record<string, unknown> {
  const parsed =
    typeof properties === "string" ? safeJson(properties) : properties;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  return Object.fromEntries(
    Object.entries(parsed).filter(([key]) => !key.startsWith("$")),
  );
}

/** Whether an event arrived in the last `minutes`, how often, and when last. */
export async function checkEventFired(
  client: PostHogClient,
  { event, minutes }: { event: string; minutes: number },
) {
  const [row] = rowsToObjects(
    await client.hogql(
      `SELECT count() AS count, max(timestamp) AS last_seen FROM events
       WHERE event = '${eventName.parse(event)}'
         AND timestamp > now() - INTERVAL ${minutes} MINUTE`,
    ),
  );
  const count = Number(row?.count ?? 0);
  return {
    event,
    windowMinutes: minutes,
    fired: count > 0,
    count,
    lastSeen: count > 0 ? (row?.last_seen ?? null) : null,
  };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
