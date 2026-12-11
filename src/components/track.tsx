"use client";

import { useEffect } from "react";
import { trackPageView } from "@/app/track-actions";
import type { PageViewEvent } from "@/lib/analytics";

/**
 * Records a page view each time the page is shown. It runs in the browser so
 * prefetches and build-time renders don't count as views. Renders nothing.
 *
 * Next.js keeps pages you leave mounted but hidden, and re-runs their effects
 * when you come back, so every effect run is a real view. The send is put off
 * by a tick and cancelled on cleanup, so React's development double-run of
 * effects (mount, unmount, mount) sends once, not twice.
 */
export function Track({ event }: { event: PageViewEvent }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      trackPageView(event).catch(() => {});
    }, 0);
    return () => clearTimeout(timer);
  }, [event]);
  return null;
}
