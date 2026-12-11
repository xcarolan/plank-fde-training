import { cookies } from "next/headers";
import { after } from "next/server";
import { Suspense } from "react";
import { config } from "@/lib/config";
import { VISITOR_COOKIE } from "@/lib/visitor";

type Properties = Record<string, string | number | boolean | undefined>;

/**
 * Sends an event to PostHog once the response is done, so it never slows the
 * page down. Does nothing without a POSTHOG_KEY. Name events in snake_case and
 * make properties name records (requestId, team).
 */
export async function track(event: string, properties: Properties = {}) {
  if (!config.posthogKey) return;

  // Request data can't be read inside after(), so read it first.
  const distinctId =
    (await cookies()).get(VISITOR_COOKIE)?.value ?? "anonymous";

  after(async () => {
    try {
      await fetch(`${config.posthogHost}/capture/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: config.posthogKey,
          event,
          distinct_id: distinctId,
          properties,
        }),
      });
    } catch (error) {
      // Analytics is best effort; a failed send must not affect anything else.
      console.error("analytics: could not send", event, error);
    }
  });
}

async function PageView({ page }: { page: string }) {
  await track("page_viewed", { page });
  return null;
}

/** Posts a page-view event. Render it anywhere in a page. */
export function Track({ page }: { page: string }) {
  // Reading the cookie makes this dynamic, so it waits behind its own boundary.
  return (
    <Suspense fallback={null}>
      <PageView page={page} />
    </Suspense>
  );
}
