"use client";

import { useEffect } from "react";
import type { PageViewEvent } from "@/lib/analytics";

/** Where page views are sent (see src/app/api/track/route.ts). */
export const TRACK_URL = "/api/track";

function send(event: PageViewEvent) {
  const body = JSON.stringify({ event });
  // A beacon is fire-and-forget and survives the page closing; fall back to
  // a keepalive fetch where beacons aren't available.
  const blob = new Blob([body], { type: "application/json" });
  if (navigator.sendBeacon?.(TRACK_URL, blob)) return;
  fetch(TRACK_URL, {
    method: "POST",
    body,
    headers: { "Content-Type": "application/json" },
    keepalive: true,
  }).catch(() => {});
}

/**
 * Records a page view each time the page is shown. It runs in the browser so
 * prefetches and build-time renders don't count as views. Renders nothing.
 * Use it through PageView, which leaves it out when analytics is off.
 *
 * Next.js keeps pages you leave mounted but hidden, and re-runs their effects
 * when you come back, so every effect run is a real view. The send is put off
 * by a tick and cancelled on cleanup, so React's development double-run of
 * effects (mount, unmount, mount) sends once, not twice.
 */
export function Track({ event }: { event: PageViewEvent }) {
  useEffect(() => {
    const timer = setTimeout(() => send(event), 0);
    return () => clearTimeout(timer);
  }, [event]);
  return null;
}
