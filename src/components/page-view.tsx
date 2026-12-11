import { connection } from "next/server";
import { Suspense } from "react";
import { Track } from "@/components/track";
import type { PageViewEvent } from "@/lib/analytics";
import { config } from "@/lib/config";

async function PageViewWhenEnabled({ event }: { event: PageViewEvent }) {
  // Decide per request, not at build time, so setting POSTHOG_KEY on the
  // running server is enough even for prerendered pages.
  await connection();
  return config.posthogKey ? <Track event={event} /> : null;
}

/**
 * Records a page view for this page when analytics is on. Without
 * POSTHOG_KEY it renders nothing, so no request leaves the browser.
 */
export function PageView({ event }: { event: PageViewEvent }) {
  return (
    <Suspense fallback={null}>
      <PageViewWhenEnabled event={event} />
    </Suspense>
  );
}
