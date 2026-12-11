import { z } from "zod";
import { PAGE_VIEW_EVENTS, track } from "@/lib/analytics";

const bodySchema = z.object({ event: z.enum(PAGE_VIEW_EVENTS) });

// A page-view body is tiny; anything bigger isn't one.
const MAX_BODY = 256;

/**
 * Records a page view sent by the Track component. A Route Handler, not a
 * Server Action, because Next.js runs a client's Server Actions one at a
 * time, and a page view must never hold up the form it is measuring.
 */
export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return new Response(null, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const body = bodySchema.safeParse(json);
  if (!body.success) return new Response(null, { status: 400 });
  await track(body.data.event, {});
  return new Response(null, { status: 204 });
}
