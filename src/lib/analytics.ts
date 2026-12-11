import { cookies } from "next/headers";
import { after } from "next/server";
import { config } from "@/lib/config";
import type { WorkRequest } from "@/lib/requests";
import { isVisitorId, VISITOR_COOKIE } from "@/lib/visitor";

/**
 * The intake funnel, and the only properties each event may carry. None of
 * them is personal data: no titles, details, names, emails, URLs or IPs.
 */
export type EventProperties = {
  /** Someone opened the requests list. */
  requests_viewed: Record<string, never>;
  /** Someone opened the new-request form. */
  intake_viewed: Record<string, never>;
  /** A submission failed validation; `fields` names the fields, e.g. "team,title". */
  intake_failed: { fields: string };
  /** A request was saved. */
  request_created: {
    team: WorkRequest["team"];
    priority: WorkRequest["priority"];
  };
};

export type AnalyticsEvent = keyof EventProperties;

export const PAGE_VIEW_EVENTS = ["requests_viewed", "intake_viewed"] as const;
export type PageViewEvent = (typeof PAGE_VIEW_EVENTS)[number];

/** The body PostHog's capture endpoint expects for one event. */
export type CaptureBody = {
  api_key: string;
  event: AnalyticsEvent;
  distinct_id: string;
  timestamp: string;
  properties: Record<string, string | boolean>;
};

export function captureBody<E extends AnalyticsEvent>(
  event: E,
  visitorId: string,
  properties: EventProperties[E],
  now: Date = new Date(),
): CaptureBody {
  return {
    api_key: config.posthogKey,
    event,
    distinct_id: visitorId,
    timestamp: now.toISOString(),
    properties: {
      ...properties,
      // Anonymous events: no person profile, and no location looked up from
      // the sending IP (which is this server's anyway, not the visitor's).
      $process_person_profile: false,
      $geoip_disable: true,
      $lib: "workbot-server",
    },
  };
}

/** Posts one event to PostHog. Logs and gives up on failure; never throws. */
export async function sendToPostHog(body: CaptureBody): Promise<void> {
  try {
    const response = await fetch(`${config.posthogHost}/i/v0/e/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      console.error(`PostHog rejected ${body.event}: HTTP ${response.status}`);
    }
  } catch (error) {
    console.error(`PostHog capture of ${body.event} failed`, error);
  }
}

/**
 * Records a funnel event for the current visitor. The post to PostHog runs
 * in `after()`, so it never slows down or breaks the response. Does nothing
 * when PostHog isn't configured or the visitor has no id.
 */
export async function track<E extends AnalyticsEvent>(
  event: E,
  properties: EventProperties[E],
): Promise<void> {
  if (!config.posthogKey) return;
  const visitorId = (await cookies()).get(VISITOR_COOKIE)?.value;
  if (!isVisitorId(visitorId)) return;
  const body = captureBody(event, visitorId, properties);
  after(() => sendToPostHog(body));
}
