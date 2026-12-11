"use server";

import { z } from "zod";
import { PAGE_VIEW_EVENTS, track } from "@/lib/analytics";

const pageViewSchema = z.enum(PAGE_VIEW_EVENTS);

/** Records a page view. Only the known page-view events are accepted. */
export async function trackPageView(event: unknown): Promise<void> {
  const parsed = pageViewSchema.safeParse(event);
  if (parsed.success) await track(parsed.data, {});
}
